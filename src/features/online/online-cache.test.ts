import { createOnlineCache } from './online-cache';
import { OnlineError } from './services';

it('asks again only after a problem or when the answer is old', async () => {
  let now = 0;
  const cache = createOnlineCache(() => now);
  const load = jest.fn<Promise<string>, []>().mockRejectedValueOnce(new OnlineError('offline'));
  load.mockResolvedValue('sunny');
  const ask = () => cache.load('weather', load, 1000);
  await ask();
  expect(cache.get('weather')).toEqual({ problem: 'offline' });
  await ask();
  expect(cache.get('weather')).toEqual({ data: 'sunny' });
  await ask();
  expect(load).toHaveBeenCalledTimes(2);
  now = 1000;
  await ask();
  expect(load).toHaveBeenCalledTimes(3);
});

it('asks once for a part that is shown twice', async () => {
  const cache = createOnlineCache();
  const load = jest.fn(async () => 'map');
  await Promise.all([cache.load('map', load, 1000), cache.load('map', load, 1000)]);
  expect(load).toHaveBeenCalledTimes(1);
  cache.fail('map', 'busy');
  expect(cache.get('map')).toEqual({ problem: 'busy' });
});
