import * as Sharing from 'expo-sharing';

import { announceShare, takeShare } from './incoming-share';
import type { Source } from './read-sources';

jest.mock('expo-sharing', () => ({
  getSharedPayloads: jest.fn(),
  getResolvedSharedPayloadsAsync: jest.fn(),
  clearSharedPayloads: jest.fn(),
}));
jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-file-system', () => ({
  File: jest.fn((uri: string) => ({ uri, name: 'copy', size: 3 })),
}));

const sharing = jest.mocked(Sharing);
let clock = Date.now();
let payloads: Sharing.SharePayload[] = [];
let received: Source[][] = [];
const receive = () => takeShare((sources) => received.push(sources));

const payload = (value: string, mimeType: string): Sharing.SharePayload => ({
  value,
  mimeType,
  shareType: 'text',
});
const resolved = (name: string) =>
  [{ contentUri: `file:///cache/${name}`, originalName: name }] as Sharing.ResolvedSharePayload[];

beforeEach(() => {
  jest.clearAllMocks();
  // Long after the share of the test before.
  jest.useFakeTimers({ now: (clock += 60_000) });
  payloads = [];
  received = [];
  sharing.getSharedPayloads.mockImplementation(() => payloads);
  sharing.clearSharedPayloads.mockImplementation(() => {
    payloads = [];
  });
});
afterEach(() => jest.useRealTimers());

it('takes text as it is, and never opens a link', async () => {
  payloads = [payload('https://example.com', 'text/plain')];
  await receive();
  expect(received).toEqual([[{ text: 'https://example.com' }]]);
  expect(sharing.getResolvedSharedPayloadsAsync).not.toHaveBeenCalled();
  expect(sharing.clearSharedPayloads).toHaveBeenCalled();
});

it.each(['text/markdown', 'text/plain', 'application/octet-stream'])(
  'reads a file of type %s, not its address',
  async (type) => {
    payloads = [payload('content://files/1', type)];
    sharing.getResolvedSharedPayloadsAsync.mockResolvedValue(resolved('tea.md'));
    await receive();
    expect(received).toMatchObject([[{ name: 'tea.md' }]]);
  },
);

it('says when something came that cannot be read, but not after it was just read', async () => {
  announceShare();
  await receive();
  expect(received).toEqual([[]]);

  payloads = [payload('Hi', 'text/plain')];
  await receive();
  announceShare();
  await receive();
  expect(received).toEqual([[], [{ text: 'Hi' }]]);
});

it('does nothing when nothing came', async () => {
  await receive();
  expect(received).toEqual([]);
});

it('also takes one that comes while another is being read', async () => {
  payloads = [payload('content://files/1', 'text/markdown')];
  sharing.getResolvedSharedPayloadsAsync.mockImplementationOnce(() => {
    payloads = [payload('Second', 'text/plain')];
    announceShare();
    void receive();
    return Promise.resolve(resolved('first.md'));
  });
  await receive();
  expect(received).toMatchObject([[{ name: 'first.md' }], [{ text: 'Second' }]]);
});
