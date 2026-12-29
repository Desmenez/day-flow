import { miniAppId } from './entries';

it('gives a mini app an ID that never changes', () => {
  // If this fails, everything that users kept would be lost to them.
  expect(miniAppId('<p>Shake</p>')).toBe('u0wn2ss0mm');
  expect(miniAppId('<p>Shake!</p>')).not.toBe(miniAppId('<p>Shake</p>'));
});
