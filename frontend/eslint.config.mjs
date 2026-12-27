import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import { codeRules, testRules } from '../eslint.rules.mjs';

export default tseslint.config(
  { ignores: ['dist'] },
  tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: { ...codeRules, 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    files: ['src/**'],
    ignores: ['src/utils/errorReports.ts', 'src/__tests__/**'],
    rules: { 'no-console': ['error', { allow: ['warn'] }] },
  },
  { files: ['src/__tests__/**', 'e2e/**'], rules: testRules }
);
