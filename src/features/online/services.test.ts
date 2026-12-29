import { mapTiles } from './map-tiles';
import { createOnlineCache } from './online-cache';
import {
  loadPhotos,
  loadPlace,
  loadRate,
  loadWeather,
  OnlineError,
  USER_AGENT,
  type Fetch,
} from './services';

/** Answers in order, and remembers what was asked. */
function website(...answers: unknown[]) {
  const asked: { url: URL; headers: Record<string, string> }[] = [];
  const fetch: Fetch = (address, { headers, credentials }) => {
    expect(credentials).toBe('omit');
    asked.push({ url: new URL(address), headers });
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof Error) return Promise.reject(answer);
    const status = typeof answer === 'number' ? answer : 200;
    return Promise.resolve({
      ok: status === 200,
      status,
      json: () => Promise.resolve(answer),
    });
  };
  return { fetch, asked };
}
const noWait = () => Promise.resolve();
const problemOf = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => (error instanceof OnlineError ? error.problem : error),
  );

const CITY = {
  results: [{ name: 'Chiang Mai', country: 'Thailand', latitude: 18.8, longitude: 99 }],
};
const FORECAST = {
  daily: {
    time: ['2026-12-29', '2026-12-30', '2026-12-31'],
    weather_code: [3, 61, null],
    temperature_2m_max: [26.8, 27.6, 28],
    temperature_2m_min: [16.3, 17.6, 19],
    precipitation_probability_max: [0, null, 0],
  },
};

describe('weather', () => {
  it('finds the city and reads the days that are complete', async () => {
    const { fetch, asked } = website(CITY, FORECAST);
    expect(await loadWeather(fetch, 'Chiang Mai', 'en')).toEqual({
      place: 'Chiang Mai, Thailand',
      days: [
        { date: '2026-12-29', sky: 'cloudy', high: 26.8, low: 16.3, rain: 0 },
        { date: '2026-12-30', sky: 'rain', high: 27.6, low: 17.6, rain: undefined },
      ],
    });
    expect(asked[0]?.url.searchParams.get('name')).toBe('Chiang Mai');
    expect(asked[0]?.headers['User-Agent']).toBe(USER_AGENT);
  });

  it('uses the city of a place that it does not know', async () => {
    const { fetch, asked } = website({}, CITY, FORECAST);
    await loadWeather(fetch, 'Wat Phra Singh, Chiang Mai', 'th');
    expect(asked.slice(0, 2).map(({ url }) => url.searchParams.get('name'))).toEqual([
      'Wat Phra Singh, Chiang Mai',
      'Chiang Mai',
    ]);
  });
});

it('says why there is nothing', async () => {
  const tries: [unknown, string][] = [
    [new TypeError('Network request failed'), 'offline'],
    [503, 'busy'],
    [429, 'busy'],
    [{ features: [] }, 'notFound'],
    [{ features: [{ geometry: { coordinates: ['1', '2'] } }] }, 'notFound'],
    ['nonsense', 'notFound'],
  ];
  for (const [answer, problem] of tries) {
    expect(await problemOf(loadPlace(website(answer).fetch, 'x'))).toBe(problem);
  }
  expect(await problemOf(loadRate(website(422).fetch, 'XXQ', 'THB'))).toBe('notFound');
});

it('reads a rate and a place', async () => {
  const rate = website([{ date: '2026-12-29', base: 'USD', quote: 'THB', rate: 34.047 }]);
  expect(await loadRate(rate.fetch, 'USD', 'THB')).toEqual({ rate: 34.047, date: '2026-12-29' });
  const place = website({
    features: [
      {
        geometry: { coordinates: [98.98, 18.78] },
        properties: { name: 'วัดพระสิงห์', city: 'เชียงใหม่', state: 'เชียงใหม่', country: 'ประเทศไทย' },
      },
    ],
  });
  expect(await loadPlace(place.fetch, 'Wat Phra Singh')).toEqual({
    latitude: 18.78,
    longitude: 98.98,
    name: 'วัดพระสิงห์',
    area: 'เชียงใหม่, ประเทศไทย',
  });
});

describe('photos', () => {
  const photo = (index: number, thumburl: string) => ({
    index,
    imageinfo: [
      {
        thumburl,
        thumbwidth: 640,
        thumbheight: 480,
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
        extmetadata: {
          Artist: { value: '<a href="//x">Somchai &amp; Co</a>' },
          LicenseShortName: { value: 'CC BY-SA 4.0' },
        },
      },
    ],
  });
  const [first, second] = ['a', 'b'].map((name) => `https://thumb.wikimedia.org/${name}.jpg`);

  it('shows who made them, and leaves out other websites', async () => {
    const pages = [
      photo(3, second ?? ''),
      photo(1, first ?? ''),
      photo(2, 'https://example.com/a'),
    ];
    const { fetch, asked } = website({ query: { pages } });
    const photos = await loadPhotos(fetch, 'Wat -incategory:"X"', noWait);
    expect(photos.map(({ uri }) => uri)).toEqual([first, second]);
    expect(photos[0]?.credit).toBe('Somchai & Co · CC BY-SA 4.0');
    expect(asked[0]?.url.searchParams.get('gsrsearch')).toBe('Wat incategory X filetype:bitmap');
  });

  it('tries again while the search is busy, but not forever', async () => {
    const busy = { error: { code: 'cirrussearch-too-busy-error' } };
    const { fetch } = website(busy, busy, { query: { pages: [photo(1, first ?? '')] } });
    expect(await loadPhotos(fetch, 'Wat', noWait)).toHaveLength(1);
    const { fetch: always, asked } = website(busy);
    expect(await problemOf(loadPhotos(always, 'Wat', noWait))).toBe('busy');
    expect(asked).toHaveLength(4);
  });
});

it('covers the view with the map around the place', () => {
  const place = { latitude: 18.7882068, longitude: 98.9813773 };
  const view = { width: 350, height: 220 };
  const tiles = mapTiles(place, 15, view);
  expect(tiles.map(({ uri }) => uri)).toContain(
    'https://tile.openstreetmap.org/15/25393/14642.png',
  );
  expect(Math.min(...tiles.map(({ left }) => left))).toBeLessThanOrEqual(0);
  expect(Math.max(...tiles.map(({ left }) => left + 256))).toBeGreaterThanOrEqual(view.width);
  expect(Math.max(...tiles.map(({ top }) => top + 256))).toBeGreaterThanOrEqual(view.height);
  expect(tiles.length).toBeLessThanOrEqual(6);
  const dateLine = mapTiles({ latitude: 0, longitude: 180 }, 3, view);
  expect(dateLine.every(({ uri }) => /\/3\/[0-7]\/[0-7]\.png$/.test(uri))).toBe(true);
});

describe('the cache', () => {
  it('asks once, and again when the answer is old or was a problem', async () => {
    let time = 0;
    let isOnline = false;
    let count = 0;
    const cache = createOnlineCache(() => time);
    const load = () => {
      count += 1;
      return isOnline ? Promise.resolve(count) : Promise.reject(new OnlineError('offline'));
    };
    const get = async () => {
      await Promise.all([cache.load('a', load, 100), cache.load('a', load, 100)]);
      return cache.get<number>('a');
    };
    expect(await get()).toEqual({ problem: 'offline' });
    isOnline = true;
    expect(await get()).toEqual({ data: 2 });
    expect(await get()).toEqual({ data: 2 });
    time = 100;
    expect(await get()).toEqual({ data: 3 });
  });
});
