import eslint from '@eslint/js';
import tseslintPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import securityPlugin from 'eslint-plugin-security';

const BASE_RESTRICTED_SYNTAX = [
  {
    selector: 'MemberExpression[property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]',
    message:
      '$queryRawUnsafe and $executeRawUnsafe are strictly forbidden for security reasons. Use parameterized queries only.',
  },
  {
    selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
    message:
      'dangerouslySetInnerHTML is strictly banned across the codebase to prevent XSS vulnerabilities.',
  },
];

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.next/**',
      '**/coverage/**',
      '**/*.d.ts',
      '**/next-env.d.ts',
      '**/*.js',
      '**/*.cjs',
      '**/*.mjs',
    ],
  },
  eslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: [
          './tsconfig.base.json',
          './packages/*/tsconfig.json',
          './backend/tsconfig.json',
          './frontend/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@typescript-eslint': tseslintPlugin,
      security: securityPlugin,
    },
    rules: {
      ...tseslintPlugin.configs['recommended'].rules,
      ...securityPlugin.configs['recommended-legacy'].rules,
      'no-undef': 'off', // TypeScript checks global variables and types natively
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-extraneous-class': 'off', // Necessary for NestJS @Module() classes
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'no-restricted-syntax': ['error', ...BASE_RESTRICTED_SYNTAX],
      'security/detect-object-injection': 'off', // False positives with strict TypeScript index signatures
    },
  },
  {
    // Test mocks and fixtures require flexible typing for deep Prisma/Nest mock graphs
    files: ['**/*.spec.ts', '**/*.spec.tsx', '**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    // Architectural Boundary: PrismaClient must NEVER be imported or used outside backend/src/core/database
    files: ['backend/src/**/*.ts'],
    ignores: ['backend/src/core/database/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@prisma/client',
              importNames: ['PrismaClient'],
              message:
                'Direct use of PrismaClient outside core/database is strictly forbidden. All database queries must run through TenantDbService to enforce PostgreSQL Row-Level Security.',
            },
          ],
        },
      ],
    },
  },
  {
    // Frontend Architectural Boundary: (dashboard) cannot import from (portal) or (platform)
    files: ['frontend/src/app/\\(dashboard\\)/**/*.{ts,tsx}', '**/app/(dashboard)/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...BASE_RESTRICTED_SYNTAX,
        {
          selector: 'ImportDeclaration[source.value=/.*\\((portal|platform)\\).*/]',
          message: 'Boundary violation: (dashboard) cannot import from (portal) or (platform).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/\\(portal\\)/**', '**/\\(platform\\)/**', '*\\(portal\\)*', '*\\(platform\\)*'],
              message: 'Boundary violation: (dashboard) cannot import from (portal) or (platform).',
            },
          ],
        },
      ],
    },
  },
  {
    // Frontend Architectural Boundary: (portal) cannot import from (dashboard) or (platform)
    files: ['frontend/src/app/\\(portal\\)/**/*.{ts,tsx}', '**/app/(portal)/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...BASE_RESTRICTED_SYNTAX,
        {
          selector: 'ImportDeclaration[source.value=/.*\\((dashboard|platform)\\).*/]',
          message: 'Boundary violation: (portal) cannot import from (dashboard) or (platform).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/\\(dashboard\\)/**', '**/\\(platform\\)/**', '*\\(dashboard\\)*', '*\\(platform\\)*'],
              message: 'Boundary violation: (portal) cannot import from (dashboard) or (platform).',
            },
          ],
        },
      ],
    },
  },
  {
    // Frontend Architectural Boundary: (platform) cannot import from (dashboard) or (portal)
    files: ['frontend/src/app/\\(platform\\)/**/*.{ts,tsx}', '**/app/(platform)/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...BASE_RESTRICTED_SYNTAX,
        {
          selector: 'ImportDeclaration[source.value=/.*\\((dashboard|portal)\\).*/]',
          message: 'Boundary violation: (platform) cannot import from (dashboard) or (portal).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/\\(dashboard\\)/**', '**/\\(portal\\)/**', '*\\(dashboard\\)*', '*\\(portal\\)*'],
              message: 'Boundary violation: (platform) cannot import from (dashboard) or (portal).',
            },
          ],
        },
      ],
    },
  },
  {
    // Frontend Architectural Boundary: (marketing) cannot import from (dashboard), (portal), (platform), or (public)
    files: ['frontend/src/app/\\(marketing\\)/**/*.{ts,tsx}', '**/app/(marketing)/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...BASE_RESTRICTED_SYNTAX,
        {
          selector: 'ImportDeclaration[source.value=/.*\\((dashboard|portal|platform|public)\\).*/]',
          message:
            'Boundary violation: (marketing) cannot import from (dashboard), (portal), (platform), or (public).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/\\(dashboard\\)/**',
                '**/\\(portal\\)/**',
                '**/\\(platform\\)/**',
                '**/\\(public\\)/**',
                '*\\(dashboard\\)*',
                '*\\(portal\\)*',
                '*\\(platform\\)*',
                '*\\(public\\)*',
              ],
              message:
                'Boundary violation: (marketing) cannot import from (dashboard), (portal), (platform), or (public).',
            },
          ],
        },
      ],
    },
  },
  prettierRecommended,
];
