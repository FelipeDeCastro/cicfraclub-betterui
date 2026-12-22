import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'website/dist/', 'node_modules/', '.agent/', 'coverage/'] },
  js.configs.recommended,
  {
    files: ['extension/**/*.js'],
    languageOptions: { globals: { ...globals.browser, chrome: 'readonly' } },
  },
  {
    files: ['scripts/**/*.mjs', 'store/src/**/*.mjs', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['website/build.mjs', 'website/src/**/*.js'],
    ignores: ['website/src/site.js', 'website/src/analytics.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['website/src/site.js', 'website/src/analytics.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Tests run in jsdom: browser and Node globals.
    files: ['test/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
];
