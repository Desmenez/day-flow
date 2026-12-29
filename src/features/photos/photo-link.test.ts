import { downloadPhoto, readPhotoLink, type Fetch } from './photo-link';

describe('readPhotoLink', () => {
  it.each([
    ['https://example.com/a.jpg', 'https://example.com/a.jpg'],
    ['  https://example.com/a.jpg?w=100&h=2 \n', 'https://example.com/a.jpg?w=100&h=2'],
    ['Look: https://example.com/a_(1).jpg nice', 'https://example.com/a_(1).jpg'],
    // Android doesn't allow addresses without encryption.
    ['http://example.com/a.jpg', 'https://example.com/a.jpg'],
    [
      'https://www.google.com/imgres?imgurl=https%3A%2F%2Fexample.com%2Fa.jpg&imgrefurl=x',
      'https://example.com/a.jpg',
    ],
    [
      'https://www.google.co.th/imgres?q=oats&imgurl=http%3A%2F%2Fexample.com%2Fa.jpg',
      'https://example.com/a.jpg',
    ],
  ])('reads %s', (text, link) => expect(readPhotoLink(text)).toBe(link));

  it('only looks inside links of Google', () => {
    const link = 'https://notgoogle.com/imgres?imgurl=https%3A%2F%2Fexample.com%2Fa.jpg';
    expect(readPhotoLink(link)).toBe(link);
  });

  it.each([
    '',
    'a smoothie',
    'example.com/a.jpg',
    'file:///sdcard/a.jpg',
    'javascript:x',
    'https://',
  ])('finds nothing in "%s"', (text) => expect(readPhotoLink(text)).toBeUndefined());
});

describe('downloadPhoto', () => {
  const never = new AbortController().signal;
  const link = 'https://example.com/a.jpg';

  function answer(parts: Uint8Array[], type: string | null = 'image/jpeg', ok = true) {
    const fetch = jest.fn<ReturnType<Fetch>, Parameters<Fetch>>(() =>
      Promise.resolve({
        ok,
        status: ok ? 200 : 402,
        headers: { get: (name: string) => (name === 'content-type' ? type : '40') },
        body: new ReadableStream<Uint8Array>({
          start(stream) {
            parts.forEach((part) => stream.enqueue(part));
            stream.close();
          },
        }),
      }),
    );
    return fetch;
  }
  const bytes = (...values: number[]) => new Uint8Array(values);

  it('puts the parts together, gives its name and sends no cookies', async () => {
    const fetch = answer([bytes(1, 2), bytes(3)]);
    expect(await downloadPhoto(link, fetch, never)).toEqual({ data: bytes(1, 2, 3) });
    expect(fetch.mock.calls[0]?.[0]).toBe(link);
    expect(fetch.mock.calls[0]?.[1].credentials).toBe('omit');
    expect(fetch.mock.calls[0]?.[1].headers['User-Agent']).toBe('Dayflow/1.0');
  });

  it.each([null, 'application/octet-stream', 'image/webp'])('accepts the type %s', async (type) => {
    expect(await downloadPhoto(link, answer([bytes(1)], type), never)).toEqual({ data: bytes(1) });
  });

  it.each(['text/html; charset=utf-8', 'application/json', 'video/mp4', 'application/pdf'])(
    'recognises that %s is no picture',
    async (type) => {
      const result = await downloadPhoto(link, answer([bytes(1)], type), never);
      expect(result).toEqual({ problem: 'notPicture', status: 200 });
    },
  );

  it('stops at 20 MB', async () => {
    const part = new Uint8Array(7 * 1024 * 1024);
    const fetch = answer([part, part, part]);
    expect(await downloadPhoto(link, fetch, never)).toEqual({ problem: 'tooLarge', status: 200 });
    expect(fetch.mock.calls[0]?.[1].signal.aborted).toBe(true);
  });

  it('fails when the website refuses, sends nothing or cannot be reached', async () => {
    const failed = { problem: 'failed' };
    expect(await downloadPhoto(link, answer([bytes(1)], 'image/png', false), never)).toEqual({
      ...failed,
      status: 402,
      retryAfter: 40,
    });
    expect(await downloadPhoto(link, answer([]), never)).toEqual({ ...failed, status: 200 });
    const offline: Fetch = () => Promise.reject(new Error('offline'));
    expect(await downloadPhoto(link, offline, never)).toEqual(failed);
  });

  /** Never answers, and only ends when it is stopped. */
  const slow: Fetch = (_, { signal }) =>
    new Promise((_resolve, reject) =>
      signal.addEventListener('abort', () => reject(new Error('stopped'))),
    );

  it('stops when the user goes back', async () => {
    const user = new AbortController();
    const result = downloadPhoto(link, slow, user.signal);
    user.abort();
    expect(await result).toEqual({ problem: 'failed' });
  });

  it('stops after 30 seconds', async () => {
    jest.useFakeTimers();
    try {
      const result = downloadPhoto(link, slow, never);
      jest.advanceTimersByTime(30_000);
      expect(await result).toEqual({ problem: 'failed' });
    } finally {
      jest.useRealTimers();
    }
  });
});
