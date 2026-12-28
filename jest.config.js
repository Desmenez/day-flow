const preset = require('jest-expo/android/jest-preset');

// The Markdown and YAML parsers load as ES modules, which Jest must compile.
const esmPackages = [
  'micromark',
  'mdast-util',
  'unist-util',
  'decode-named-character-reference',
  'character-entities',
  'ccount',
  'devlop',
  'escape-string-regexp',
  'fault',
  'longest-streak',
  'markdown-table',
  'yaml',
  'zwitch',
].join('|');

const [mainPattern, ...otherPatterns] = preset.transformIgnorePatterns;

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transformIgnorePatterns: [mainPattern.replace('(?!(', `(?!(${esmPackages}|`), ...otherPatterns],
};
