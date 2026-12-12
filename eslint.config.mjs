// Fælles ESLint-config for hele monorepoet. Hver app og pakke kører `eslint .`,
// som finder denne fil. Formatering klares af Prettier, ikke ESLint.
import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/env.d.ts',
      '**/next-env.d.ts',
      'packages/db/drizzle/**',
      'apps/mobile/ios/**',
      'apps/mobile/android/**',
      'apps/mobile/.expo/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      // `{ felt: _, ...rest }` er måden at udelade et felt fra et objekt.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    files: [
      'apps/admin/**/*.{ts,tsx}',
      'apps/app/**/*.{ts,tsx}',
      'apps/mobile/**/*.{ts,tsx}',
      'apps/web/**/*.{ts,tsx}',
      'packages/api-client/**/*.{ts,tsx}',
    ],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
      // Kun til Pages Router. web bruger App Router og har ingen pages/.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
  {
    // Expo, Metro, Babel og Tailwind læser config som CommonJS.
    files: ['apps/mobile/*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  prettier,
);
