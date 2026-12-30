import { languageOfText } from './content-language';
import { firstLineOf } from './first-line';

it('finds the first words', () => {
  expect(firstLineOf('---\na: 1\n---\n\n**Buy** milk\nand eggs')).toBe('Buy milk');
  expect(firstLineOf('![](photo:0123456789abcdef)\n\nBuy milk')).toBe('Buy milk');
  expect(firstLineOf('')).toBe('');
});

it('tells the language of a plan', () => {
  expect(languageOfText('ใส่ Oats 50 กรัม')).toBe('th');
  expect(languageOfText('Add 50 g')).toBe('en');
  expect(languageOfText('50')).toBeUndefined();
});
