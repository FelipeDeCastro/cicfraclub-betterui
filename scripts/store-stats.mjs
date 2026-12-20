#!/usr/bin/env node
// @ts-check
// Reads the extension's Chrome Web Store numbers (users, uninstalls, impressions, page views) from the
// Chrome Web Store API v2 `queryMetrics`, with your own read-only Google login. Local dev tool: it is not
// part of the shipped extension, never uses the release credentials (CWS_* secrets and variables) and never
// writes to the store. One-time setup: README, "Reading store stats".
//
//   STORE_PUBLISHER_ID=<publisher id> node scripts/store-stats.mjs [--from 2026-11-01] [--to 2026-12-19]
//     [--metrics users,uninstalls] [--by app-version] [--split 2026-11-29] [--json]
//
// Things learned the hard way:
// - `installs` looks like a running total of the item (flat at ~26 for weeks), not new installs, and it does
//   not agree with `users`. Treat `users` (daily active users) as the number to follow.
// - Only one dimension per query, and most metrics reject dimensions: `page-views` and `impressions` accept
//   only the utm-* ones, so `--by` counts `users` unless you pick other metrics.
// - The newest day is usually missing; the default range ends yesterday.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://chromewebstore.googleapis.com/v2';
/** The store item's ID is public (it is in the listing's address). */
const EXTENSION_ID = 'odmhdbeejmcijacbhgpnjcgomdiclcmb';
const METRICS = ['installs', 'installs-7d', 'uninstalls', 'users', 'users-7d', 'impressions', 'page-views'];
const DEFAULT_METRICS = ['users', 'uninstalls', 'impressions', 'page-views'];
/** Metrics that are levels (a count of people on a day): averaged over a range. The rest are summed. */
const LEVELS = new Set(['users', 'users-7d', 'installs', 'installs-7d']);
const DAY = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @typedef {{ date: { year: number, month: number, day: number }, dimensionValues: string[],
 *   metricValues: { metric: string, value: string, uniqueUserCount?: string }[] }} MetricRow
 * @typedef {{ date: string, values: Record<string, number> }} Day
 * @typedef {{
 *   from: string, to: string, metrics: string[], by: string | null, split: string | null, json: boolean,
 *   publisher: string | null, extension: string | null, help: boolean,
 * }} Args
 */

/** @param {number} ms @returns {string} YYYY-MM-DD in UTC */
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * @param {string[]} argv
 * @param {() => number} [now]
 * @returns {Args}
 */
export function parseArgs(argv, now = Date.now) {
  const to = isoDay(now() - DAY);
  /** @type {Args} */
  const args = {
    from: isoDay(Date.parse(to) - 27 * DAY), to, metrics: DEFAULT_METRICS, by: null, split: null, json: false,
    publisher: null, extension: null, help: false,
  };
  let metricsGiven = false;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--json') { args.json = true; continue; }
    if (flag === '--help' || flag === '-h') { args.help = true; continue; }
    const needsValue = ['--from', '--to', '--metrics', '--by', '--split', '--publisher', '--extension'];
    if (!needsValue.includes(flag)) throw new Error(`Unknown option ${flag}. Try --help.`);
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new Error(`${flag} needs a value.`);
    if (flag === '--metrics') {
      args.metrics = value.split(',').map((m) => m.trim()).filter(Boolean);
      for (const m of args.metrics) if (!METRICS.includes(m)) throw new Error(`Unknown metric "${m}". Choose from ${METRICS.join(', ')}.`);
      metricsGiven = true;
    } else if (flag === '--by') args.by = value;
    else if (flag === '--publisher') args.publisher = value;
    else if (flag === '--extension') args.extension = value;
    else {
      if (!DATE.test(value)) throw new Error(`${flag} must be a date as YYYY-MM-DD, not "${value}".`);
      if (flag === '--from') args.from = value; else if (flag === '--to') args.to = value; else args.split = value;
    }
  }
  if (args.by && !metricsGiven) args.metrics = ['users'];
  if (args.from > args.to) throw new Error(`--from ${args.from} is after --to ${args.to}.`);
  return args;
}

/** @param {string} text The store HTML-escapes quotes in its messages. */
const unescapeHtml = (text) => text.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/**
 * Every row for the range, following the store's pages.
 * @param {{ token: string, publisherId: string, extensionId: string, from: string, to: string, metrics: string[],
 *   by: string | null, fetch?: typeof fetch }} q
 * @returns {Promise<MetricRow[]>}
 */
export async function queryMetrics({ token, publisherId, extensionId, from, to, metrics, by, fetch: fetchImpl = globalThis.fetch }) {
  const url = `${API}/publishers/${encodeURIComponent(publisherId)}/items/${encodeURIComponent(extensionId)}:queryMetrics`;
  /** @type {MetricRow[]} */
  const rows = [];
  /** @type {string | undefined} */
  let pageToken;
  do {
    const params = new URLSearchParams();
    for (const [key, day] of /** @type {const} */ ([['firstDate', from], ['lastDate', to]])) {
      const [year, month, dayOfMonth] = day.split('-').map(Number);
      params.set(`timeSpec.${key}.year`, String(year));
      params.set(`timeSpec.${key}.month`, String(month));
      params.set(`timeSpec.${key}.day`, String(dayOfMonth));
    }
    for (const metric of metrics) params.append('metrics', metric);
    if (by) params.append('dimensions', by);
    if (pageToken) params.set('pageToken', pageToken);

    const response = await fetchImpl(`${url}?${params}`, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
    const text = await response.text();
    /** @type {any} */
    let body;
    try { body = text ? JSON.parse(text) : {}; } catch { body = { error: { message: text } }; }
    if (!response.ok) {
      throw new Error(`Chrome Web Store refused the metrics query: ${unescapeHtml(String(body?.error?.message ?? `HTTP ${response.status}`))}`);
    }
    rows.push(...(body.metricRows ?? []));
    pageToken = body.nextPageToken || undefined;
  } while (pageToken);
  return rows;
}

/** @param {MetricRow['date']} d */
const dayKey = (d) => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;

/** @param {number} n */
const fmt = (n) => String(Math.round(n * 10) / 10);

/**
 * @param {string[][]} table
 * @returns {string} columns left-aligned, two spaces apart, no trailing spaces
 */
function align(table) {
  const widths = table[0].map((_, c) => Math.max(...table.map((line) => line[c].length)));
  return table.map((line) => line.map((cell, c) => cell.padEnd(widths[c])).join('  ').trimEnd()).join('\n');
}

/**
 * One entry per day, oldest first, for a query without a dimension. A metric a day lacks counts as 0.
 * @param {MetricRow[]} rows @param {string[]} metrics @returns {Day[]}
 */
export function toDaily(rows, metrics) {
  /** @type {Map<string, Record<string, number>>} */
  const days = new Map();
  for (const row of rows) {
    const key = dayKey(row.date);
    const values = days.get(key) ?? Object.fromEntries(metrics.map((m) => [m, 0]));
    for (const { metric, value } of row.metricValues) if (metric in values) values[metric] = Number(value);
    days.set(key, values);
  }
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, values]) => ({ date, values }));
}

/** @param {Day[]} daily @param {string[]} metrics */
export function formatDaily(daily, metrics) {
  if (!daily.length) return 'No data for that range.';
  const average = (/** @type {string} */ m) => daily.reduce((sum, d) => sum + d.values[m], 0) / daily.length;
  return align([
    ['date', ...metrics],
    ...daily.map((d) => [d.date, ...metrics.map((m) => String(d.values[m]))]),
    ['average', ...metrics.map((m) => fmt(average(m)))],
  ]);
}

/**
 * One entry per dimension value: levels (users, installs) averaged over the days, counts summed. Biggest first.
 * @param {MetricRow[]} rows @param {string[]} metrics
 * @returns {{ value: string, values: Record<string, number> }[]}
 */
export function summarizeBy(rows, metrics) {
  /** @type {Map<string, Record<string, { sum: number, n: number }>>} */
  const groups = new Map();
  for (const row of rows) {
    const key = row.dimensionValues.join(' / ');
    const group = groups.get(key) ?? Object.fromEntries(metrics.map((m) => [m, { sum: 0, n: 0 }]));
    for (const { metric, value } of row.metricValues) if (metric in group) { group[metric].sum += Number(value); group[metric].n++; }
    groups.set(key, group);
  }
  return [...groups]
    .map(([value, group]) => ({
      value,
      values: Object.fromEntries(metrics.map((m) => [m, LEVELS.has(m) && group[m].n ? group[m].sum / group[m].n : group[m].sum])),
    }))
    .sort((a, b) => b.values[metrics[0]] - a.values[metrics[0]]);
}

/** @param {ReturnType<typeof summarizeBy>} summary @param {string[]} metrics @param {string} by */
export function formatBy(summary, metrics, by) {
  if (!summary.length) return 'No data for that range.';
  return `${align([[by, ...metrics], ...summary.map((s) => [s.value, ...metrics.map((m) => fmt(s.values[m]))])])}\n`
    + 'users and installs: daily average over the range; other metrics: total over the range.';
}

/**
 * Daily average of each metric before a date and from it on.
 * @param {Day[]} daily @param {string[]} metrics @param {string} date
 */
export function splitAverages(daily, metrics, date) {
  const mean = (/** @type {Day[]} */ days) => ({
    days: days.length,
    ...Object.fromEntries(metrics.map((m) => [m, days.length ? days.reduce((sum, d) => sum + d.values[m], 0) / days.length : 0])),
  });
  return { before: mean(daily.filter((d) => d.date < date)), after: mean(daily.filter((d) => d.date >= date)) };
}

/** @param {ReturnType<typeof splitAverages>} split @param {string[]} metrics @param {string} date */
export function formatSplit(split, metrics, date) {
  const label = (/** @type {string} */ word, /** @type {number} */ days) => `${word} ${date} (${days} ${days === 1 ? 'day' : 'days'})`;
  const change = (/** @type {number} */ before, /** @type {number} */ after) => {
    if (!before) return 'n/a';
    const pct = Math.round(((after - before) / before) * 100);
    return `${pct > 0 ? '+' : ''}${pct}%`;
  };
  return `Daily average\n${align([
    ['', label('before', split.before.days), label('from', split.after.days), 'change'],
    ...metrics.map((m) => {
      const b = /** @type {Record<string, number>} */ (split.before)[m];
      const a = /** @type {Record<string, number>} */ (split.after)[m];
      return [m, fmt(b), fmt(a), change(b, a)];
    }),
  ])}`;
}

const USAGE = `Usage: STORE_PUBLISHER_ID=<id> node scripts/store-stats.mjs [options]
  --from YYYY-MM-DD   first day (default: 28 days ending yesterday)
  --to YYYY-MM-DD     last day (default: yesterday)
  --metrics a,b       ${METRICS.join(', ')} (default: ${DEFAULT_METRICS.join(', ')})
  --by <dimension>    one of app-version, country, language, os, install-source, install-type, enabled, utm-*
                      (counts users unless --metrics is given; most metrics reject dimensions)
  --split YYYY-MM-DD  compare the daily average before that date with the average from it on
  --json              print the store's rows as they are
  --publisher <id>    publisher ID (instead of STORE_PUBLISHER_ID); --extension <id> for another item
Setup: README, "Reading store stats".`;

const SETUP_HINT = 'Sign in once with your own read-only login (README, "Reading store stats"): '
  + 'gcloud auth application-default login --client-id-file=<client_secret.json> '
  + '--scopes=https://www.googleapis.com/auth/chromewebstore.readonly,https://www.googleapis.com/auth/cloud-platform';

/** @returns {string} an access token from the signed-in `gcloud` */
function gcloudToken() {
  return execFileSync('gcloud', ['auth', 'application-default', 'print-access-token'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

/**
 * @param {{ argv: string[], env: Record<string, string | undefined>, fetch?: typeof fetch, getToken?: () => string,
 *   log?: (line: string) => void, now?: () => number }} options
 * @returns {Promise<number>} exit code
 */
export async function run({ argv, env, fetch: fetchImpl, getToken = gcloudToken, log = console.log, now = Date.now }) {
  /** @type {Args} */
  let args;
  try { args = parseArgs(argv, now); } catch (error) { log(`Error: ${/** @type {Error} */ (error).message}`); return 1; }
  if (args.help) { log(USAGE); return 0; }

  const publisherId = args.publisher ?? env.STORE_PUBLISHER_ID;
  if (!publisherId) {
    log('Error: set STORE_PUBLISHER_ID (or pass --publisher). It is the ID right after /devconsole/ in the developer dashboard address.');
    return 1;
  }
  /** @type {string} */
  let token;
  try { token = getToken(); } catch { log(`Error: no Google login found. ${SETUP_HINT}`); return 1; }
  if (!token) { log(`Error: no Google login found. ${SETUP_HINT}`); return 1; }

  const extensionId = args.extension ?? EXTENSION_ID;
  try {
    const rows = await queryMetrics({ token, publisherId, extensionId, ...args, fetch: fetchImpl });
    if (args.json) { log(JSON.stringify(rows, null, 2)); return 0; }
    log(`Chrome Web Store ${extensionId}, ${args.from} to ${args.to}${args.by ? `, by ${args.by}` : ''}`);
    if (args.by) log(formatBy(summarizeBy(rows, args.metrics), args.metrics, args.by));
    else {
      const daily = toDaily(rows, args.metrics);
      log(formatDaily(daily, args.metrics));
      if (args.split) log(`\n${formatSplit(splitAverages(daily, args.metrics, args.split), args.metrics, args.split)}`);
    }
    if (args.metrics.some((m) => m.startsWith('installs'))) {
      log('Note: installs looks like a running total, not new installs, and does not match users (see the script header).');
    }
    return 0;
  } catch (error) {
    log(`Error: ${/** @type {Error} */ (error).message}`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await run({ argv: process.argv.slice(2), env: process.env });
}
