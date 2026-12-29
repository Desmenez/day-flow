import { shiftDate } from '@/utils/wall-time';

import {
  automaticName,
  byHandName,
  copiesToDelete,
  folderPath,
  newestFirst,
  readCopyName,
} from './backup-files';

const APP = 'Dayflow';
const auto = (date: string, time = '180000') => `dayflow-auto-${date}-${time}.db`;

describe('names', () => {
  it('reads back the names it gives', () => {
    const name = automaticName(APP, new Date(2026, 11, 9, 8, 5, 3));
    expect(name).toBe('dayflow-auto-2026-12-09-080503.db');
    expect(readCopyName(APP, name)).toEqual({
      name,
      kind: 'automatic',
      savedAt: '2026-12-09T08:05',
    });
    const byHand = byHandName(APP, '2026-12-28-1805');
    expect(readCopyName(APP, byHand)).toMatchObject({
      kind: 'byHand',
      savedAt: '2026-12-28T18:05',
    });
  });

  it.each([
    'dayflow-auto-2026-12-09-080503 (1).db',
    'dayflow-auto-2026-12-09-0805.db',
    'dayflow-2026-12-09-080503.db',
    'dayflow-templates-2026-12-09-0805.zip',
    'my-dayflow-auto-2026-12-09-080503.db',
    'photo.jpg',
  ])('does not know %s', (name) => {
    expect(readCopyName(APP, name)).toBeUndefined();
  });

  it('keeps Dayflow and Dayflow Test apart in one folder', () => {
    const test = automaticName('Dayflow Test', new Date(2026, 11, 9));
    expect(readCopyName(APP, test)).toBeUndefined();
    expect(readCopyName('Dayflow Test', auto('2026-12-09'))).toBeUndefined();
    expect(readCopyName('Dayflow Test', test)?.kind).toBe('automatic');
  });

  it('sorts the newest first, also within a minute', () => {
    const names = [auto('2026-12-09', '080501'), auto('2026-12-10'), auto('2026-12-09', '080559')];
    const sorted = names.map((name) => readCopyName(APP, name)!).sort(newestFirst);
    expect(sorted.map(({ name }) => name)).toEqual([names[1], names[2], names[0]]);
  });
});

describe('copiesToDelete', () => {
  it('keeps the last copy of a day', () => {
    const names = [auto('2026-12-29', '080000'), auto('2026-12-29', '200000'), auto('2026-12-28')];
    expect(copiesToDelete(APP, names, [names[1]!])).toEqual([names[0]]);
  });

  it('keeps 7 days with a change and the last copy of 3 months before them', () => {
    // One copy a day for 200 days, deleted as the app would.
    let names: string[] = [];
    for (let day = 0; day < 200; day += 1) {
      const name = auto(shiftDate('2026-06-13', day));
      names = [...names, name];
      const old = new Set(copiesToDelete(APP, names, [name]));
      names = names.filter((kept) => !old.has(kept));
      expect(names.length).toBeLessThanOrEqual(10);
    }
    expect(names).toEqual([
      ...[auto('2026-10-31'), auto('2026-11-30'), auto('2026-12-22')],
      ...[23, 24, 25, 26, 27, 28, 29].map((day) => auto(`2026-12-${day}`)),
    ]);
  });

  it('never deletes what was saved by hand, by another app, or found in the folder', () => {
    const found = auto('2026-01-01');
    const others = [
      ...['dayflow-2020-01-01-0000.db', 'photo.jpg'],
      ...['dayflow-test-auto-2020-01-01-000000.db', found],
    ];
    const names = [
      ...others,
      ...Array.from({ length: 28 }, (_, i) => auto(shiftDate('2026-06-01', i))),
    ];
    const deleted = copiesToDelete(APP, names, [auto('2026-06-28'), found]);
    expect(deleted.length).toBeGreaterThan(15);
    expect(deleted.filter((name) => others.includes(name))).toEqual([]);
  });

  it('keeps the one just saved when the clock was wrong before', () => {
    const wrong = Array.from({ length: 12 }, (_, i) => auto(shiftDate('2031-01-01', i * 31)));
    const saved = auto('2026-12-29');
    expect(copiesToDelete(APP, [...wrong, saved], [saved])).not.toContain(saved);
  });
});

it('describes a folder on the phone, and no other', () => {
  const tree = 'content://com.android.externalstorage.documents/tree/';
  expect(folderPath(`${tree}primary%3ADocuments%2FDayflow/`)).toBe('Documents/Dayflow');
  expect(folderPath(`${tree}primary%3A${encodeURIComponent('สำรอง')}`)).toBe('สำรอง');
  expect(folderPath(`${tree}%E0%A4%A`)).toBeUndefined();
  expect(folderPath('content://com.example.cloud/tree/abc123')).toBeUndefined();
});
