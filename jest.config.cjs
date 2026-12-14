/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': '<rootDir>/tests/jest-esbuild-transform.cjs',
  },
  transformIgnorePatterns: ['/node_modules/(?!jose)/'],
  testMatch: ['**/tests/**/*.test.ts'],
};
