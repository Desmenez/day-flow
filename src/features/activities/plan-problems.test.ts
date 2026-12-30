import type { PlanChoice } from './plan';
import { withSuggestedReminder } from './plan-problems';

// 18:00 in Bangkok.
const choice: PlanChoice = {
  plan: { start: '2026-12-29T18:00', end: '2026-12-29T18:30', timeZone: 'Asia/Bangkok' },
  reminder: 10,
  repeat: null,
  suggestsReminder: true,
};
const at = (time: string) => new Date(`2026-12-29T${time}:00+07:00`);

describe('the suggested reminder', () => {
  it('is 10 minutes before', () => {
    expect(withSuggestedReminder(choice, at('17:00'))).toBe(choice);
  });

  it('is the start, if 10 minutes before has passed', () => {
    expect(withSuggestedReminder(choice, at('17:55')).reminder).toBe(0);
  });

  it('is 10 minutes before again for a later time', () => {
    expect(withSuggestedReminder({ ...choice, reminder: 0 }, at('17:00')).reminder).toBe(10);
  });

  it('never changes one that the user chose', () => {
    const own = { ...choice, suggestsReminder: undefined };
    expect(withSuggestedReminder(own, at('17:55'))).toBe(own);
    const none = { ...own, reminder: null };
    expect(withSuggestedReminder(none, at('17:00'))).toBe(none);
  });
});
