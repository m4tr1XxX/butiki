/* PLUGINS */
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const LIMIT = { NESTING: 3, PARAMETERS: 4, FILE: 200, FUNCTION: 50 };
const YES_NO = ['is_', 'has_', 'can_', 'should_'];
const HOLDERS = ['variable', 'parameter', 'property'];

/** The team's naming table. Some names belong to the browser or to a package: those stay as they are. */
const NAMING = [
    { selector: 'default', format: ['snake_case'], leadingUnderscore: 'allow' },
    { selector: ['function', 'method'], format: ['camelCase'] },
    { selector: 'typeLike', format: ['PascalCase'] },
    { selector: 'variable', modifiers: ['const', 'global'], format: ['UPPER_CASE'] },
    { selector: 'variable', modifiers: ['destructured'], format: ['snake_case', 'UPPER_CASE'] },
    { selector: ['import', 'objectLiteralProperty', 'objectLiteralMethod'], format: null },
];
/** These need TypeScript to know what a name holds. */
const NAMING_BY_TYPE = [
    { selector: HOLDERS, types: ['boolean'], format: ['snake_case'], prefix: YES_NO },
    { selector: HOLDERS, types: ['function'], format: ['camelCase'] },
];
/** Without types, a name that holds a function can't be told from another one. */
const NAMING_IN_SCRIPTS = [
    { selector: ['variable', 'parameter'], format: ['snake_case', 'camelCase'] },
];

export default defineConfig([
    globalIgnores(['dist/**', 'test-results/**', '.superpowers/**']),
    tseslint.configs.recommended,
    prettier,
    {
        rules: {
            curly: ['error', 'all'],
            'capitalized-comments': ['error', 'always'],
            'max-depth': ['error', LIMIT.NESTING],
            'max-params': ['error', LIMIT.PARAMETERS],
            'no-nested-ternary': 'error',
            'no-console': ['error', { allow: ['error'] }],
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        },
    },
    {
        // Not the tests: there a plain number is clearer than its name, and a file holds many cases.
        files: ['src/**/*.ts', 'demo/**/*.ts', 'art/**/*.mjs', 'build.mjs'],
        rules: {
            '@typescript-eslint/no-magic-numbers': ['error', { ignore: [-1, 0, 1, 2] }],
            'max-lines': ['error', LIMIT.FILE],
            'max-lines-per-function': ['error', LIMIT.FUNCTION],
        },
    },
    {
        files: ['src/**/*.ts', 'demo/**/*.ts', 'test/**/*.ts'],
        languageOptions: { parserOptions: { projectService: true } },
        rules: {
            '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/naming-convention': ['error', ...NAMING, ...NAMING_BY_TYPE],
        },
    },
    {
        files: ['**/*.mjs'],
        rules: {
            // They run in a terminal, and say there what they made.
            'no-console': 'off',
            '@typescript-eslint/naming-convention': ['error', ...NAMING_IN_SCRIPTS, ...NAMING],
        },
    },
]);
