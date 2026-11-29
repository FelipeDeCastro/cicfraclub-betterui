// chrome.i18n.getMessage stand-in reading the extension's own messages.json files.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** @param {'pt_BR' | 'en'} locale */
export function loadMessages(locale) {
  return JSON.parse(readFileSync(join(import.meta.dirname, '..', 'extension', '_locales', locale, 'messages.json'), 'utf8'));
}

/** @param {'pt_BR' | 'en'} locale @returns {(key: string, subs?: string | string[]) => string} */
export function makeT(locale) {
  const messages = loadMessages(locale);
  return (key, subs) => {
    const entry = messages[key];
    if (!entry) return '';
    const values = subs == null ? [] : Array.isArray(subs) ? subs : [subs];
    return entry.message.replace(/\$([A-Z_]+)\$/g, (/** @type {string} */ _, /** @type {string} */ name) => {
      const content = entry.placeholders?.[name.toLowerCase()]?.content ?? entry.placeholders?.[name]?.content ?? '';
      return content.replace(/\$(\d)/g, (/** @type {string} */ __, /** @type {string} */ i) => values[Number(i) - 1] ?? '');
    });
  };
}
