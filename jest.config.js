/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
