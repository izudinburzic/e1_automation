// Static analysis for the test suite. Besides TypeScript and Playwright best practices, it enforces the
// project rules in CLAUDE.md that a tool can check; each project rule names its CLAUDE.md section.
import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import prettier from 'eslint-config-prettier';
import playwright from 'eslint-plugin-playwright';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const PAGE_INTERACTIONS =
  'locator|getByRole|getByLabel|getByPlaceholder|getByText|getByAltText|getByTitle|getByTestId|click|dblclick|fill|type|press|check|uncheck|selectOption|hover|waitForTimeout';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'playwright-report/',
      'reports/',
      'test-results/',
      'blob-report/',
      'logs/',
      '.cache/',
      'playwright/.auth/',
      'allure-report/',
      'allure-results/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  comments.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: { allowDefaultProject: ['eslint.config.mjs'] }, tsconfigRootDir: import.meta.dirname },
      globals: { ...globals.node },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // §4 TypeScript: type imports, explicit return types, no non-null assertions
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true, allowTypedFunctionExpressions: true }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true, allowBoolean: true }],
      // §14: an eslint-disable comment must name its rule and give a reason; never for a whole file
      '@eslint-community/eslint-comments/require-description': ['error', { ignore: ['eslint-enable'] }],
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/disable-enable-pair': 'error',
      // §8: the logger is the only output channel in src/ and tests/
      'no-console': 'error',
      // §11: env.ts is the only module that reads process.env
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'env', message: 'Read settings through `env` from src/utils/env.ts (CLAUDE.md §11).' },
      ],
    },
  },
  {
    files: ['**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // Playwright fixtures must destructure their first argument, even when they use no other fixture
    files: ['src/fixtures/**/*.ts'],
    rules: { 'no-empty-pattern': 'off' },
  },
  {
    files: ['src/utils/env.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
  {
    files: ['scripts/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['src/pages/**/*.ts'],
    rules: {
      // §1: page objects expose state; specs assert. §1: no API calls or env access in page objects
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@playwright/test', importNames: ['expect', 'test'], message: 'Page objects contain no assertions (CLAUDE.md §1).' },
          ],
          patterns: [
            { group: ['**/api/*', '**/utils/env'], message: 'Page objects never call APIs or read the environment (CLAUDE.md §1).' },
            { group: ['**/fixtures/*'], message: 'Page objects do not depend on fixtures (CLAUDE.md §1).' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/data/**/*.ts', 'tests/**/*.ts'],
    rules: {
      // §3: randomness only from the seeded faker; uniqueness from uniqueKey
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded faker fixture (CLAUDE.md §3).' },
        { object: 'Date', property: 'now', message: 'Use uniqueKey or a helper in src/utils (CLAUDE.md §3).' },
        { object: 'process', property: 'env', message: 'Read settings through `env` from src/utils/env.ts (CLAUDE.md §11).' },
      ],
    },
  },
  {
    files: ['tests/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // §1: specs never touch the page directly; all UI interaction goes through page objects
      'no-restricted-syntax': [
        'error',
        {
          selector: `CallExpression[callee.object.name='page'][callee.property.name=/^(${PAGE_INTERACTIONS})$/]`,
          message: 'Specs interact with the UI only through page objects (CLAUDE.md §1).',
        },
        {
          selector: "CallExpression[callee.property.name='waitForTimeout']",
          message: 'Fixed sleeps are forbidden; wait for a condition (CLAUDE.md §4).',
        },
        {
          selector: "CallExpression[callee.property.name='setTimeout'][callee.object.name='test']",
          message: 'Timeouts are set in playwright.config.ts; use test.slow() with a reason (CLAUDE.md §4).',
        },
      ],
      // §4: specs import test and expect from src/fixtures
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@playwright/test', message: 'Import test and expect from src/fixtures (CLAUDE.md §4).', allowTypeImports: true },
          ],
        },
      ],
      // §4: test.only never committed; skip/fixme need a reason
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': ['error', { allowConditional: true }],
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      'playwright/no-useless-await': 'error',
      'playwright/no-conditional-in-test': 'error',
      'playwright/no-conditional-expect': 'error',
      'playwright/missing-playwright-await': 'error',
      // Assertions run inside test.step and helper loops; the recommended limit of top-level expect calls does not apply
      'playwright/expect-expect': ['error', { assertFunctionNames: ['expect', 'expect.soft', 'expect.poll'] }],
    },
  },
  prettier,
);
