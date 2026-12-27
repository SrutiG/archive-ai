import tseslint from 'typescript-eslint';
import { codeRules, testRules } from '../eslint.rules.mjs';

export default tseslint.config(
  { ignores: ['dist'] },
  tseslint.configs.recommended,
  { rules: codeRules },
  { files: ['src/__tests__/**'], rules: testRules },
  // The server logs through shared/log.ts. Scripts are run by hand, so they print to the terminal.
  {
    files: ['src/**'],
    ignores: ['src/shared/log.ts', 'src/scripts/**', 'src/__tests__/**'],
    rules: { 'no-console': 'error' },
  }
);
