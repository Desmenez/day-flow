import { resolveLanguage, translate } from './translate';

it('picks the first supported language, falling back to English', () => {
  expect(resolveLanguage(['ja', 'th', 'en'])).toBe('th');
  expect(resolveLanguage([null, 'ja'])).toBe('en');
  expect(resolveLanguage([])).toBe('en');
});

it('translates by key', () => {
  expect(translate('en', 'tabs.today')).toBe('Today');
  expect(translate('th', 'tabs.today')).toBe('วันนี้');
});
