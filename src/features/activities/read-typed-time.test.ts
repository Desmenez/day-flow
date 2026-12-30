import { readTypedTime } from './read-typed-time';

it('reads a time without its colon', () => {
  expect(readTypedTime('2137')).toEqual({ text: '21:37', time: '21:37', isWrong: false });
  expect(readTypedTime('21:37').time).toBe('21:37');
  expect(readTypedTime('930')).toMatchObject({ text: '9:30', time: '09:30' });
  expect(readTypedTime('0005').time).toBe('00:05');
});

it('takes hours alone', () => {
  expect(readTypedTime('9').time).toBe('09:00');
  expect(readTypedTime('21')).toMatchObject({ text: '21', time: '21:00' });
});

it("waits for more, and says so once it can't be a time", () => {
  expect(readTypedTime('')).toEqual({ text: '', time: undefined, isWrong: false });
  // On the way to 19:59.
  expect(readTypedTime('195')).toMatchObject({ time: undefined, isWrong: false });
  expect(readTypedTime('2575')).toMatchObject({ time: undefined, isWrong: true });
  expect(readTypedTime('21374').time).toBe('21:37');
});
