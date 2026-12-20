// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  parseArgs, queryMetrics, toDaily, formatDaily, summarizeBy, formatBy, splitAverages, formatSplit, run,
} from '../scripts/store-stats.mjs';

const BASE = 'https://chromewebstore.googleapis.com/v2';
const ITEM = 'publishers/pub-1/items/abcdefghijklmnopabcdefghijklmnop';

/** @param {string} date YYYY-MM-DD @param {string[]} dims @param {Record<string, number>} values */
const row = (date, dims, values) => {
  const [year, month, day] = date.split('-').map(Number);
  return {
    date: { year, month, day }, dimensionValues: dims,
    metricValues: Object.entries(values).map(([metric, value]) => ({ metric, value: String(value), uniqueUserCount: String(value) })),
  };
};

/** A fake store that answers each call from a queue and records the requests. */
function fakeStore(/** @type {Array<{ status?: number, body: unknown }>} */ responses) {
  /** @type {{ url: URL, headers: Record<string, string>, method: string }[]} */
  const calls = [];
  const queue = [...responses];
  /** @type {typeof fetch} */
  const fetchImpl = async (input, init = {}) => {
    calls.push({ url: new URL(String(input)), headers: /** @type {Record<string, string>} */ (init.headers ?? {}), method: init.method ?? 'GET' });
    const next = queue.shift() ?? { status: 500, body: { error: { message: 'unexpected call' } } };
    return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
  };
  return { fetch: fetchImpl, calls };
}

describe('parseArgs', () => {
  const now = () => new Date('2026-12-20T12:00:00Z').getTime();

  it('defaults to the last 28 full days, ending yesterday', () => {
    const args = parseArgs([], now);
    expect(args).toMatchObject({ from: '2026-11-22', to: '2026-12-19', by: null, split: null, json: false });
    expect(args.metrics).toEqual(['users', 'uninstalls', 'impressions', 'page-views']);
  });

  it('reads the flags', () => {
    const args = parseArgs(['--from', '2026-11-01', '--to', '2026-12-01', '--metrics', 'users,installs', '--split', '2026-11-29', '--json'], now);
    expect(args).toMatchObject({ from: '2026-11-01', to: '2026-12-01', split: '2026-11-29', json: true });
    expect(args.metrics).toEqual(['users', 'installs']);
  });

  it('counts users only when broken down, since most metrics reject dimensions', () => {
    expect(parseArgs(['--by', 'app-version'], now)).toMatchObject({ by: 'app-version', metrics: ['users'] });
    expect(parseArgs(['--by', 'country', '--metrics', 'uninstalls'], now).metrics).toEqual(['uninstalls']);
  });

  it('rejects bad dates, unknown metrics and unknown flags', () => {
    expect(() => parseArgs(['--from', '1 Nov'], now)).toThrow(/YYYY-MM-DD/);
    expect(() => parseArgs(['--metrics', 'users,likes'], now)).toThrow(/Unknown metric "likes"/);
    expect(() => parseArgs(['--bogus'], now)).toThrow(/Unknown option --bogus/);
    expect(() => parseArgs(['--from', '2026-12-02', '--to', '2026-12-01'], now)).toThrow(/after/);
  });
});

describe('queryMetrics', () => {
  const query = { token: 'tok', publisherId: 'pub-1', extensionId: 'abcdefghijklmnopabcdefghijklmnop', from: '2026-11-01', to: '2026-12-19', metrics: ['users', 'uninstalls'], by: null };

  it('sends a read-only GET with the date range, every metric and the bearer token', async () => {
    const store = fakeStore([{ body: { metricRows: [row('2026-12-19', ['total'], { users: 54, uninstalls: 0 })] } }]);
    const rows = await queryMetrics({ ...query, fetch: store.fetch });
    expect(rows).toHaveLength(1);
    const [call] = store.calls;
    expect(call.method).toBe('GET');
    expect(call.url.origin + call.url.pathname).toBe(`${BASE.replace('/v2', '')}/v2/${ITEM}:queryMetrics`);
    expect(call.headers.Authorization).toBe('Bearer tok');
    const p = call.url.searchParams;
    expect([p.get('timeSpec.firstDate.year'), p.get('timeSpec.firstDate.month'), p.get('timeSpec.firstDate.day')]).toEqual(['2026', '11', '1']);
    expect([p.get('timeSpec.lastDate.year'), p.get('timeSpec.lastDate.month'), p.get('timeSpec.lastDate.day')]).toEqual(['2026', '12', '19']);
    expect(p.getAll('metrics')).toEqual(['users', 'uninstalls']);
    expect(p.has('dimensions')).toBe(false);
  });

  it('asks for one dimension when broken down', async () => {
    const store = fakeStore([{ body: { metricRows: [] } }]);
    await queryMetrics({ ...query, by: 'app-version', fetch: store.fetch });
    expect(store.calls[0].url.searchParams.getAll('dimensions')).toEqual(['app-version']);
  });

  it('follows nextPageToken until the last page', async () => {
    const store = fakeStore([
      { body: { metricRows: [row('2026-12-18', ['total'], { users: 60 })], nextPageToken: 'p2' } },
      { body: { metricRows: [row('2026-12-19', ['total'], { users: 54 })] } },
    ]);
    const rows = await queryMetrics({ ...query, fetch: store.fetch });
    expect(rows).toHaveLength(2);
    expect(store.calls[1].url.searchParams.get('pageToken')).toBe('p2');
  });

  it("raises the store's own message when it refuses", async () => {
    const store = fakeStore([{ status: 400, body: { error: { message: "Invalid format for 'dimensions'" } } }]);
    await expect(queryMetrics({ ...query, fetch: store.fetch })).rejects.toThrow(/refused.*Invalid format for 'dimensions'/);
  });
});

describe('daily table', () => {
  const rows = [
    row('2026-12-19', ['total'], { users: 54, uninstalls: 0 }),
    row('2026-12-18', ['total'], { users: 60, uninstalls: 1 }),
  ];

  it('orders days oldest first and fills metrics a day lacks with zero', () => {
    const daily = toDaily([...rows, row('2026-12-17', ['total'], { users: 65 })], ['users', 'uninstalls']);
    expect(daily.map((d) => d.date)).toEqual(['2026-12-17', '2026-12-18', '2026-12-19']);
    expect(daily[0].values).toEqual({ users: 65, uninstalls: 0 });
  });

  it('prints a header, one line per day and a daily average', () => {
    const text = formatDaily(toDaily(rows, ['users', 'uninstalls']), ['users', 'uninstalls']);
    const lines = text.split('\n');
    expect(lines[0]).toMatch(/^date\s+users\s+uninstalls$/);
    expect(lines[1]).toMatch(/^2026-12-18\s+60\s+1$/);
    expect(lines[2]).toMatch(/^2026-12-19\s+54\s+0$/);
    expect(lines.at(-1)).toMatch(/^average\s+57\s+0\.5$/);
  });

  it('says so when there is nothing to show', () => {
    expect(formatDaily([], ['users'])).toBe('No data for that range.');
  });
});

describe('breakdown', () => {
  const rows = [
    row('2026-12-18', ['2.2.2.0'], { users: 50 }), row('2026-12-19', ['2.2.2.0'], { users: 52 }),
    row('2026-12-18', ['1.0.10.0'], { users: 2 }), row('2026-12-19', ['1.0.10.0'], { users: 2 }),
  ];

  it('averages users per value and sums counts, biggest first', () => {
    const summary = summarizeBy(rows, ['users']);
    expect(summary.map((s) => s.value)).toEqual(['2.2.2.0', '1.0.10.0']);
    expect(summary[0].values.users).toBe(51);
    const counts = summarizeBy([row('2026-12-18', ['BR'], { uninstalls: 1 }), row('2026-12-19', ['BR'], { uninstalls: 2 })], ['uninstalls']);
    expect(counts[0].values.uninstalls).toBe(3);
  });

  it('prints one line per value under the dimension name', () => {
    const lines = formatBy(summarizeBy(rows, ['users']), ['users'], 'app-version').split('\n');
    expect(lines[0]).toMatch(/^app-version\s+users$/);
    expect(lines[1]).toMatch(/^2\.2\.2\.0\s+51$/);
  });
});

describe('split', () => {
  const rows = [
    row('2026-11-27', ['total'], { users: 60, impressions: 1 }), row('2026-11-28', ['total'], { users: 62, impressions: 1 }),
    row('2026-11-29', ['total'], { users: 50, impressions: 5 }), row('2026-11-30', ['total'], { users: 70, impressions: 7 }),
  ];

  it('compares the daily average before the date with the average from it on', () => {
    const split = splitAverages(toDaily(rows, ['users', 'impressions']), ['users', 'impressions'], '2026-11-29');
    expect(split.before).toEqual({ days: 2, users: 61, impressions: 1 });
    expect(split.after).toEqual({ days: 2, users: 60, impressions: 6 });
  });

  it('prints both periods side by side with the change', () => {
    const split = splitAverages(toDaily(rows, ['users', 'impressions']), ['users', 'impressions'], '2026-11-29');
    const text = formatSplit(split, ['users', 'impressions'], '2026-11-29');
    expect(text).toMatch(/before 2026-11-29 \(2 days\)/);
    expect(text).toMatch(/impressions\s+1\s+6\s+\+500%/);
    expect(text).toMatch(/users\s+61\s+60\s+-2%/);
  });
});

describe('run', () => {
  const env = { STORE_PUBLISHER_ID: 'pub-1' };
  const now = () => new Date('2026-12-20T12:00:00Z').getTime();
  /** @param {string[]} out */
  const logger = (out) => (/** @type {string} */ line) => { out.push(line); };

  it('prints the daily table and exits 0', async () => {
    const out = /** @type {string[]} */ ([]);
    const store = fakeStore([{ body: { metricRows: [row('2026-12-19', ['total'], { users: 54 })] } }]);
    const code = await run({ argv: ['--metrics', 'users'], env, fetch: store.fetch, getToken: () => 'tok', log: logger(out), now });
    expect(code).toBe(0);
    expect(out.join('\n')).toMatch(/2026-12-19\s+54/);
    expect(store.calls[0].url.pathname).toContain('/publishers/pub-1/items/odmhdbeejmcijacbhgpnjcgomdiclcmb:queryMetrics');
  });

  it('prints the raw rows with --json', async () => {
    const out = /** @type {string[]} */ ([]);
    const rows = [row('2026-12-19', ['total'], { users: 54 })];
    const store = fakeStore([{ body: { metricRows: rows } }]);
    await run({ argv: ['--json', '--metrics', 'users'], env, fetch: store.fetch, getToken: () => 'tok', log: logger(out), now });
    expect(JSON.parse(out.join('\n'))).toEqual(rows);
  });

  it('asks for the publisher ID when it is not set, without calling the store', async () => {
    const out = /** @type {string[]} */ ([]);
    const store = fakeStore([]);
    const code = await run({ argv: [], env: {}, fetch: store.fetch, getToken: () => 'tok', log: logger(out), now });
    expect(code).toBe(1);
    expect(out.join('\n')).toMatch(/STORE_PUBLISHER_ID/);
    expect(store.calls).toHaveLength(0);
  });

  it('points at the one-time login when there is no token', async () => {
    const out = /** @type {string[]} */ ([]);
    const code = await run({
      argv: [], env, fetch: fakeStore([]).fetch, log: logger(out), now,
      getToken: () => { throw new Error('no credentials'); },
    });
    expect(code).toBe(1);
    expect(out.join('\n')).toMatch(/gcloud auth application-default login/);
    expect(out.join('\n')).toMatch(/README/);
  });

  it('reports a refusal from the store and exits 1', async () => {
    const out = /** @type {string[]} */ ([]);
    const store = fakeStore([{ status: 403, body: { error: { message: 'caller lacks access' } } }]);
    const code = await run({ argv: [], env, fetch: store.fetch, getToken: () => 'tok', log: logger(out), now });
    expect(code).toBe(1);
    expect(out.join('\n')).toMatch(/caller lacks access/);
  });
});
