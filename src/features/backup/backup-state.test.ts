import { noticeFor, readState, type BackupState } from './backup-state';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(Date.UTC(2026, 11, 29));
const ago = (days: number) => now.getTime() - days * DAY;

describe('readState', () => {
  it('starts with backup off and the reminder on', () => {
    expect(readState(null)).toMatchObject({ folder: undefined, remindsToSend: true });
  });

  it('comes back the same', () => {
    const state: BackupState = {
      ...{ folder: 'content://x', lastAt: 1, lastName: 'a', lastFingerprint: 'b', foundName: 'c' },
      ...{ writing: 'd', problem: 'folder', waitingSince: 2 },
      ...{ remindsToSend: false, sendCountedFrom: 3 },
    };
    expect(readState(JSON.stringify(state))).toEqual(state);
  });

  it.each(['', 'null', '[]', '{"folder":', '{"folder":1,"lastAt":"x","problem":"other"}'])(
    'leaves out what it does not understand: %s',
    (saved) => {
      const { remindsToSend, ...rest } = readState(saved);
      expect(remindsToSend).toBe(true);
      expect(Object.values(rest).every((value) => value === undefined)).toBe(true);
    },
  );
});

describe('noticeFor', () => {
  const base: BackupState = { folder: 'x', remindsToSend: true, sendCountedFrom: ago(1) };

  it('is quiet when all is well', () => {
    expect(noticeFor(base, now)).toBeUndefined();
  });

  it('warns after 3 days without a backup, before anything else', () => {
    const failing: BackupState = { ...base, problem: 'failed', sendCountedFrom: ago(40) };
    expect(noticeFor({ ...failing, waitingSince: ago(3) }, now)).toBe('failed');
    expect(noticeFor({ ...failing, waitingSince: ago(3), problem: 'folder' }, now)).toBe('folder');
    expect(noticeFor({ ...failing, waitingSince: ago(2.9) }, now)).toBe('send');
  });

  it('says nothing about a backup that was turned off', () => {
    const off: BackupState = {
      ...base,
      folder: undefined,
      problem: 'failed',
      waitingSince: ago(9),
    };
    expect(noticeFor(off, now)).toBeUndefined();
  });

  it('reminds once a month to send a copy, unless that is off', () => {
    expect(noticeFor({ ...base, sendCountedFrom: ago(29.9) }, now)).toBeUndefined();
    const month: BackupState = { ...base, sendCountedFrom: ago(30) };
    expect(noticeFor(month, now)).toBe('send');
    expect(noticeFor({ ...month, folder: undefined }, now)).toBe('send');
    expect(noticeFor({ ...month, remindsToSend: false }, now)).toBeUndefined();
    expect(noticeFor({ ...base, sendCountedFrom: undefined }, now)).toBeUndefined();
  });
});
