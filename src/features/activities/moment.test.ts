import { momentOf } from './moment';

it('shows that an activity has started', () => {
  expect(momentOf('planned', 'in_progress')).toBe('started');
});

it('shows that an activity is completed, also without a start', () => {
  expect(momentOf('in_progress', 'completed')).toBe('completed');
  expect(momentOf('planned', 'completed')).toBe('completed');
});

it('stays quiet when an activity is reopened, skipped or not changed', () => {
  expect(momentOf('completed', 'in_progress')).toBeUndefined();
  expect(momentOf('skipped', 'in_progress')).toBeUndefined();
  expect(momentOf('in_progress', 'skipped')).toBeUndefined();
  expect(momentOf('completed', 'completed')).toBeUndefined();
});
