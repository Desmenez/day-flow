import type { AskedPicture } from './asked-pictures';
import { createPictureMaker, type MakeResult, type WaitingPicture } from './picture-maker';

const DAY = 24 * 60 * 60_000;
const picture = (id: string): AskedPicture => ({ id, words: id, size: 'task' });

function setUp(results: MakeResult[] = []) {
  let saved: WaitingPicture[] = [];
  let time = 0;
  const state = { used: new Set<string>(), has: new Set<string>(), isActive: true };
  const asked: string[] = [];
  const waits: number[] = [];
  const create = () =>
    createPictureMaker({
      load: () => saved,
      save: (next) => (saved = next),
      has: (id) => state.has.has(id),
      listUsed: () => state.used,
      make: ({ id }) => {
        asked.push(id);
        const result = results.shift() ?? 'made';
        if (result === 'made') state.has.add(id);
        return Promise.resolve(result);
      },
      isActive: () => state.isActive,
      wait: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
      now: () => time,
    });
  return { maker: create(), create, state, asked, waits, pass: (ms: number) => (time += ms) };
}

it('makes nothing before the plan is saved, and then one after the other', async () => {
  const { maker, state, asked, waits } = setUp();
  maker.ask([picture('a'), picture('b')]);
  await maker.start();
  expect(asked).toEqual([]);
  expect(maker.stateOf('a')).toBe('waiting');
  state.used = new Set(['a', 'b']);
  await Promise.all([maker.start(), maker.start()]);
  expect(asked).toEqual(['a', 'b']);
  expect(waits).toEqual([45_000]);
  expect(maker.stateOf('a')).toBeUndefined();
});

it('waits as long as the service says', async () => {
  const { maker, state, asked, waits } = setUp([{ later: 40 }, { later: 90_000 }]);
  state.used.add('a');
  maker.ask([picture('a')]);
  await maker.start();
  expect(asked).toEqual(['a', 'a', 'a']);
  expect(waits).toEqual([41_000, 300_000]);
});

it('gives up on one after three tries, and goes on with the others', async () => {
  const { maker, state, asked } = setUp(['failed', 'failed', 'failed']);
  state.used = new Set(['a', 'b']);
  maker.ask([picture('a'), picture('b')]);
  await maker.start();
  expect(asked).toEqual(['a', 'a', 'a', 'b']);
  expect(maker.stateOf('a')).toBe('failed');
  // Pasting the answer again gives it another chance.
  maker.ask([picture('a')]);
  expect(maker.stateOf('a')).toBe('waiting');
});

it('stops without internet or when Dayflow is closed, and goes on after a restart', async () => {
  const { maker, create, state, asked } = setUp(['offline']);
  state.used.add('a');
  maker.ask([picture('a')]);
  await maker.start();
  state.isActive = false;
  await maker.start();
  expect(asked).toEqual(['a']);
  state.isActive = true;
  const restarted = create();
  expect(restarted.stateOf('a')).toBe('waiting');
  await restarted.start();
  expect(asked).toEqual(['a', 'a']);
});

it('forgets what no plan has after a day, and does not make one twice', async () => {
  const { maker, state, asked, pass } = setUp();
  state.has.add('b');
  maker.ask([picture('a'), picture('b')]);
  expect(maker.stateOf('b')).toBeUndefined();
  pass(DAY);
  await maker.start();
  expect(maker.stateOf('a')).toBeUndefined();
  expect(asked).toEqual([]);
});
