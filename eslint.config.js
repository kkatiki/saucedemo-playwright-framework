import playwright from 'eslint-plugin-playwright';

export default [
  {
    ...playwright.configs['flat/recommended'],
    files: ['tests/**', 'src/**'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // Optional: customize specific rules if needed
    },
  },
];