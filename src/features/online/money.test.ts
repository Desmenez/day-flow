import { convert, formatMoney } from './money';

it('calculates with what the user typed', () => {
  expect(convert('1,500', 2)).toBe(3000);
  expect(convert('๑๐.๕', 2)).toBe(21);
  expect(convert('.5', 2)).toBe(1);
  for (const text of ['', '.', '1.2.3', 'abc', '-5']) expect(convert(text, 2)).toBeUndefined();
});

it('writes amounts', () => {
  expect([3404.7, 100, 0, 0.0013104].map(formatMoney)).toEqual(['3,404.7', '100', '0', '0.00131']);
});
