import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';

const LARGE_FUNCTION_FILES = [
  'apps/studio/app/features/editor/editor.tsx',
  'apps/studio/app/features/editor/canvas.tsx',
  'apps/studio/app/features/editor/inspector.tsx',
  'apps/studio/app/features/editor/move/use-item-move.tsx',
  'apps/studio/app/features/editor/free/free-canvas.tsx',
  'apps/studio/app/features/editor/appearance/appearance-panel.tsx',
  'apps/studio/app/features/editor/appearance/animation-panel.tsx',
  'apps/studio/app/features/editor/appearance/background-panel.tsx',
  'apps/studio/app/features/editor/apps/apps-panel.tsx',
  'apps/studio/app/lib/sections.ts',
];

export default defineConfig(
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/.wrangler/**',
      '**/.react-router/**',
      '**/.turbo/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  sonarjs.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['apps/**/*.{ts,tsx}', 'packages/blocks/**/*.{ts,tsx}', 'packages/ui/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['apps/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/only-throw-error': ['error', { allow: ['Response'] }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: [
      '**/*.test.{ts,tsx}',
      '**/test/**',
      'e2e/**',
      '**/*-kit.{ts,tsx}',
      '**/*fixture*.{ts,tsx}',
    ],
    rules: {
      'max-lines-per-function': ['error', { max: 210, skipBlankLines: true }],
    },
  },
  {
    files: LARGE_FUNCTION_FILES,
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { globals: { module: 'writable' } },
  },
);
