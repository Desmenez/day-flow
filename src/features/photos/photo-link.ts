/** Why a link gave no picture. */
export type LinkProblem = 'notPicture' | 'tooLarge' | 'failed';
/** `status` is there if the website answered, and `retryAfter` if it said when to ask again. */
export type Download =
  { data: Uint8Array } | { problem: LinkProblem; status?: number; retryAfter?: number };

const MAX_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

/** The parts of a web answer used here. Expo's `fetch` and the tests both have them. */
type Answer = {
  ok: boolean;
  status: number;
  headers: { get: (name: string) => string | null };
  body: ReadableStream<Uint8Array> | null;
};
export type Fetch = (
  url: string,
  init: { headers: Record<string, string>; credentials: 'omit'; signal: AbortSignal },
) => Promise<Answer>;

/** The first web address in a text, always with https. Nothing if there is none. */
export function readPhotoLink(text: string): string | undefined {
  const [address] = /https?:\/\/[^\s<>"]+/i.exec(text) ?? [];
  if (!address) return undefined;
  try {
    const url = new URL(address);
    // A result of Google's image search has the address of the picture in it.
    const isSearch = /(^|\.)google\.[a-z.]+$/.test(url.hostname) && url.pathname === '/imgres';
    const inside = isSearch ? url.searchParams.get('imgurl') : null;
    return (inside && /^https?:/i.test(inside) ? inside : address).replace(/^http:/i, 'https:');
  } catch {
    return undefined;
  }
}

/** Downloads a picture. `signal` stops it, for example when the user goes back. */
export async function downloadPhoto(
  link: string,
  fetch: Fetch,
  signal: AbortSignal,
  timeoutMs = TIMEOUT_MS,
): Promise<Download> {
  const stop = new AbortController();
  const onStop = () => stop.abort();
  signal.addEventListener('abort', onStop);
  const timer = setTimeout(onStop, timeoutMs);
  try {
    const answer = await fetch(link, {
      headers: {
        Accept: 'image/webp,image/jpeg,image/png,image/*;q=0.8',
        // Some websites, such as Wikipedia, refuse apps that don't give a name.
        'User-Agent': 'Dayflow/1.0',
      },
      // The website learns nothing about the plan, and can't recognise the user from before.
      credentials: 'omit',
      signal: stop.signal,
    });
    const { status } = answer;
    if (!answer.ok || !answer.body) {
      const seconds = Number(answer.headers.get('retry-after'));
      return { problem: 'failed', status, retryAfter: seconds > 0 ? seconds : undefined };
    }
    // Some websites give no type, or a general one. Drawing it then shows whether it's a picture.
    const type = answer.headers.get('content-type') ?? '';
    if (/^(text|video|audio)\//i.test(type) || /json|xhtml|pdf/i.test(type)) {
      stop.abort();
      return { problem: 'notPicture', status };
    }

    const parts: Uint8Array[] = [];
    let size = 0;
    const reader = answer.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.length;
      if (size > MAX_BYTES) {
        stop.abort();
        return { problem: 'tooLarge', status };
      }
      parts.push(part.value);
    }
    const data = new Uint8Array(size);
    let at = 0;
    for (const part of parts) {
      data.set(part, at);
      at += part.length;
    }
    return size > 0 ? { data } : { problem: 'failed', status };
  } catch {
    // No internet, no such website, or it took too long.
    return { problem: 'failed' };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onStop);
  }
}
