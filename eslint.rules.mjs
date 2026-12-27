/** Rules for both folders. They enforce the parts of AGENTS.md that a tool can check. */
export const codeRules = {
  complexity: ['error', 12],
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'max-depth': ['error', 3],
  'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
  'max-params': ['error', 3],
  'no-else-return': 'error',
  'no-nested-ternary': 'error',
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
  '@typescript-eslint/naming-convention': [
    'error',
    {
      selector: ['variable', 'function', 'parameter'],
      format: null,
      custom: { regex: '^(data|result|helper|obj|temp|tmp|processItems)$', match: false },
    },
    // Libraries choose these names, such as `const { data } = await supabase...`
    { selector: ['variable', 'parameter'], modifiers: ['destructured'], format: null },
  ],
};

/** A test file is one long list of cases, so its length says nothing. */
export const testRules = {
  'max-lines': 'off',
  'max-lines-per-function': 'off',
};
