import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'legacy', 'node_modules'] },
  ...tseslint.configs.recommended,
  {
    // Benchmarks drive the untyped legacy build alongside the typed one.
    files: ['bench/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' }
  }
);
