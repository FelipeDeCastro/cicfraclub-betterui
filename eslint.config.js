import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'node_modules/', '.agent/', 'coverage/'] },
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
    // Tests run in jsdom: browser and Node globals.
    files: ['test/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
];
