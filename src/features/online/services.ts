/**
 * Gets the data of online parts. Only the words in the plan's line are sent, never the plan, and
 * without cookies. Everything needs no account. The rules of each website are in decision 81.
 * No React or phone code here.
 */

/** `busy` is a website that doesn't answer properly, so the internet itself works. */
export type OnlineProblem = 'offline' | 'busy' | 'notFound';
export class OnlineError extends Error {
  constructor(readonly problem: OnlineProblem) {
    super(problem);
  }
}

/** The websites ask apps to say who they are. */
export const USER_AGENT = 'Dayflow/1.0 (Android planner app)';

type Answer = { ok: boolean; status: number; json: () => Promise<unknown> };
export type Fetch = (
  url: string,
  init: { headers: Record<string, string>; credentials: 'omit'; signal: AbortSignal },
) => Promise<Answer>;

const TIMEOUT_MS = 15_000;

async function ask(
  fetch: Fetch,
  address: string,
  query: Record<string, string | number>,
): Promise<unknown> {
  const values = Object.entries(query).map(
    ([name, value]) => `${name}=${encodeURIComponent(value)}`,
  );
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const answer = await fetch(`${address}?${values.join('&')}`, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      credentials: 'omit',
      signal: stop.signal,
    });
    if (!answer.ok) {
      // Such as a currency that doesn't exist.
      const isUnknown = [400, 404, 422].includes(answer.status);
      throw new OnlineError(isUnknown ? 'notFound' : 'busy');
    }
    return await answer.json();
  } catch (error) {
    if (error instanceof OnlineError) throw error;
    if (error instanceof SyntaxError) throw new OnlineError('busy');
    throw new OnlineError('offline');
  } finally {
    clearTimeout(timer);
  }
}

// The answers come from outside, so every value is checked before it is used.
type Values = Record<string, unknown>;
const asValues = (value: unknown): Values =>
  typeof value === 'object' && value !== null ? (value as Values) : {};
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asText = (value: unknown): string => (typeof value === 'string' ? value : '');
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const asNumber = (value: unknown): number | undefined => (isNumber(value) ? value : undefined);

export type Sky = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
export type DayWeather = {
  /** At the place, such as "2026-12-30". */
  date: string;
  sky: Sky;
  /** In °C. */
  high: number;
  low: number;
  /** Percent. */
  rain?: number;
};
export type Weather = { place: string; days: DayWeather[] };

/** From the codes of the World Meteorological Organization. */
function skyOf(code: number): Sky {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly';
  if (code <= 44) return 'cloudy';
  if (code <= 48) return 'fog';
  if (code <= 57) return 'drizzle';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 95 ? 'storm' : 'rain';
}

const joinNames = (names: unknown[]) => [...new Set(names.map(asText).filter(Boolean))].join(', ');

export async function loadWeather(fetch: Fetch, words: string, language: string): Promise<Weather> {
  // It knows cities, not every temple. So "Wat Phra Singh, Chiang Mai" is also tried by its city.
  const parts = words.split(',').map((part) => part.trim());
  const names = [...new Set([words, ...parts.slice(1), parts[0] ?? ''])]
    .filter(Boolean)
    .slice(0, 4);
  for (const name of names) {
    const found = await ask(fetch, 'https://geocoding-api.open-meteo.com/v1/search', {
      name,
      count: 1,
      language,
    });
    const place = asValues(asList(asValues(found).results)[0]);
    const { latitude, longitude } = place;
    if (!isNumber(latitude) || !isNumber(longitude)) continue;
    const forecast = await ask(fetch, 'https://api.open-meteo.com/v1/forecast', {
      latitude,
      longitude,
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: 16,
    });
    const daily = asValues(asValues(forecast).daily);
    const at = (column: string, index: number) => asNumber(asList(daily[column])[index]);
    const days = asList(daily.time).flatMap((date, index): DayWeather[] => {
      const code = at('weather_code', index);
      const high = at('temperature_2m_max', index);
      const low = at('temperature_2m_min', index);
      if (!/^\d{4}-\d\d-\d\d$/.test(asText(date))) return [];
      if (code === undefined || high === undefined || low === undefined) return [];
      const rain = at('precipitation_probability_max', index);
      return [{ date: asText(date), sky: skyOf(code), high, low, rain }];
    });
    if (days.length === 0) throw new OnlineError('busy');
    return { place: joinNames([place.name, place.country]), days };
  }
  throw new OnlineError('notFound');
}

/** `rate` is how much one of `from` is in `to`. */
export type Rate = { rate: number; date: string };

export async function loadRate(fetch: Fetch, from: string, to: string): Promise<Rate> {
  const answer = await ask(fetch, 'https://api.frankfurter.dev/v2/rates', {
    base: from,
    quotes: to,
  });
  const { rate, date } = asValues(asList(answer)[0]);
  if (!isNumber(rate) || rate <= 0) throw new OnlineError('notFound');
  return { rate, date: asText(date) };
}

export type Photo = {
  uri: string;
  width: number;
  height: number;
  /** Who made it and under which licence, which has to be shown. */
  credit: string;
  /** Its page on the website. */
  page: string;
};

const TRIES = 4;
const MAX_PHOTOS = 8;
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

export async function loadPhotos(
  fetch: Fetch,
  words: string,
  wait: (ms: number) => Promise<void>,
): Promise<Photo[]> {
  for (let tried = 1; ; tried += 1) {
    const answer = asValues(
      await ask(fetch, 'https://commons.wikimedia.org/w/api.php', {
        action: 'query',
        format: 'json',
        formatversion: 2,
        generator: 'search',
        // Signs would be commands for the search.
        gsrsearch: `${words.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} filetype:bitmap`,
        gsrnamespace: 6,
        gsrlimit: MAX_PHOTOS + 4,
        prop: 'imageinfo',
        iiprop: 'url|size|extmetadata',
        iiurlwidth: 640,
        iiextmetadatafilter: 'Artist|LicenseShortName',
      }),
    );
    if (answer.error) {
      // Its search is often too busy for a moment.
      if (tried === TRIES) throw new OnlineError('busy');
      await wait(tried * 1500);
      continue;
    }
    const pages = asList(asValues(answer.query).pages).map(asValues);
    const photos = pages
      .sort((a, b) => (asNumber(a.index) ?? 0) - (asNumber(b.index) ?? 0))
      .flatMap((found): Photo[] => {
        const info = asValues(asList(found.imageinfo)[0]);
        const [uri, page] = [asText(info.thumburl), asText(info.descriptionurl)];
        const [width, height] = [asNumber(info.thumbwidth), asNumber(info.thumbheight)];
        const isSafe = [uri, page].every((url) => /^https:\/\/[a-z]+\.wikimedia\.org\//.test(url));
        if (!isSafe || !width || !height) return [];
        const details = asValues(info.extmetadata);
        const read = (name: string) => plain(asText(asValues(details[name]).value));
        const credit = [read('Artist').slice(0, 80), read('LicenseShortName').slice(0, 30)];
        return [{ uri, width, height, page, credit: credit.filter(Boolean).join(' · ') }];
      })
      .slice(0, MAX_PHOTOS);
    if (photos.length === 0) throw new OnlineError('notFound');
    return photos;
  }
}

export type Place = { latitude: number; longitude: number; name: string; area: string };

export async function loadPlace(fetch: Fetch, words: string): Promise<Place> {
  const answer = await ask(fetch, 'https://photon.komoot.io/api/', { q: words, limit: 1 });
  const found = asValues(asList(asValues(answer).features)[0]);
  const [longitude, latitude] = asList(asValues(found.geometry).coordinates);
  if (!isNumber(latitude) || !isNumber(longitude)) throw new OnlineError('notFound');
  // The map has nothing beyond this.
  if (Math.abs(latitude) > 85 || Math.abs(longitude) > 180) throw new OnlineError('notFound');
  const { name, street, district, city, state, country } = asValues(found.properties);
  return {
    latitude,
    longitude,
    name: joinNames([name || street]) || words,
    area: joinNames([district, city, state, country]),
  };
}
