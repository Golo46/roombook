// B-004 (#43), KI-unterstützt: Claude. Derselbe Regelsatz wie in der Messung (messung/tools/node/eslint.config.mjs),
// damit die CI Verstöße meldet, bevor die Messung sie zählt.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'python_modules/**', '.wrangler/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { window: 'readonly', document: 'readonly' } },
    rules: { 'no-undef': 'off' },
  },
);
