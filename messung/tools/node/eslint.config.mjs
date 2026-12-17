// Fester Regelsatz für Vorher- UND Nachher-Messung. Nicht ändern, sonst sind die Werte nicht vergleichbar.
// Empfohlene Regeln von ESLint und typescript-eslint (ohne Typinformationen, damit keine tsconfig nötig ist).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { window: 'readonly', document: 'readonly' } },
    rules: { 'no-undef': 'off' },
  },
);
