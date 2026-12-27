import tseslint from 'typescript-eslint';
import { codeRules, testRules } from '../eslint.rules.mjs';

export default tseslint.config(
  { ignores: ['dist'] },
  tseslint.configs.recommended,
  { rules: codeRules },
  { files: ['src/__tests__/**'], rules: testRules }
);
