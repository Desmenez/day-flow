import { createBackup } from './backup-runner';
import type { BackupState } from './backup-state';

const bytesOf = (text: string) => new TextEncoder().encode(text);

function setUp(change: Partial<BackupState> = {}) {
  const phone = {
    state: { folder: 'A', remindsToSend: true, ...change } as BackupState,
    folders: new Map<string, Map<string, string>>([['A', new Map()]]),
    data: 'one',
    hasData: true,
    now: new Date(2026, 11, 29, 18, 0, 0),
    /** Thrown while writing, after part of the file is there. */
    writeError: undefined as Error | undefined,
    deleteError: undefined as Error | undefined,
    onFingerprint: () => {},
  };
  const files = (address = 'A') => phone.folders.get(address)!;
  const backUp = createBackup({
    appName: 'Dayflow',
    readState: () => phone.state,
    changeState: (next) => {
      phone.state = { ...phone.state, ...next };
    },
    openFolder: (address) => ({
      exists: () => phone.folders.has(address),
      listNames: () => [...files(address).keys()],
      write: (name, bytes) => {
        files(address).set(name, 'part');
        if (phone.writeError) throw phone.writeError;
        files(address).set(name, new TextDecoder().decode(bytes));
        return name;
      },
      delete: (name) => {
        if (phone.deleteError) throw phone.deleteError;
        files(address).delete(name);
      },
    }),
    hasData: () => phone.hasData,
    readData: () => bytesOf(phone.data),
    fingerprint: async (bytes) => {
      phone.onFingerprint();
      return `print of ${new TextDecoder().decode(bytes)}`;
    },
    now: () => phone.now,
  });
  const later = (minutes: number) => {
    phone.now = new Date(phone.now.getTime() + minutes * 60_000);
  };
  return { phone, files, backUp, later };
}

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

it('does nothing without a folder', async () => {
  const { backUp, files } = setUp({ folder: undefined });
  expect(await backUp()).toBe('off');
  expect(files().size).toBe(0);
});

it('saves only when something changed, and one copy a day', async () => {
  const { phone, files, backUp, later } = setUp();
  expect(await backUp()).toBe('saved');
  expect([...files()]).toEqual([['dayflow-auto-2026-12-29-180000.db', 'one']]);

  later(5);
  expect(await backUp()).toBe('upToDate');
  phone.data = 'two';
  expect(await backUp()).toBe('saved');
  expect([...files()]).toEqual([['dayflow-auto-2026-12-29-180500.db', 'two']]);

  later(24 * 60);
  phone.data = 'three';
  await backUp();
  expect([...files().values()]).toEqual(['two', 'three']);
  expect(phone.state).toMatchObject({ lastAt: phone.now.getTime(), problem: undefined });
});

it('saves again if the user deleted the last copy', async () => {
  const { files, backUp } = setUp();
  await backUp();
  files().clear();
  expect(await backUp()).toBe('saved');
  expect(files().size).toBe(1);
});

it('never saves an empty app over good copies', async () => {
  const { phone, files, backUp } = setUp();
  files().set('dayflow-auto-2026-12-29-090000.db', 'all my data');
  phone.hasData = false;
  expect(await backUp()).toBe('nothingToSave');
  expect([...files().values()]).toEqual(['all my data']);
});

it('keeps the copy that was found in the folder, also from the same day', async () => {
  const found = 'dayflow-auto-2026-12-29-090000.db';
  const { files, backUp } = setUp({ foundName: found });
  files().set(found, 'from my old phone');
  await backUp();
  expect([...files().values()]).toEqual(['from my old phone', 'one']);
});

it('keeps the old copy when a new one fails, and cleans up on the next run', async () => {
  const { phone, files, backUp, later } = setUp();
  await backUp();
  phone.data = 'two';
  phone.writeError = new Error('No space');
  later(5);
  const failedAt = phone.now.getTime();
  expect(await backUp()).toBe('failed');
  expect([...files().values()]).toContain('one');
  expect(phone.state).toMatchObject({ problem: 'failed', waitingSince: failedAt });

  later(60);
  expect(await backUp()).toBe('failed');
  expect(phone.state.waitingSince).toBe(failedAt);

  phone.writeError = undefined;
  later(60);
  expect(await backUp()).toBe('saved');
  expect([...files().values()]).toEqual(['two']);
  expect(phone.state).toMatchObject({ problem: undefined, waitingSince: undefined });
});

it('removes a file that was unfinished when Android closed the app', async () => {
  const unfinished = 'dayflow-auto-2026-12-28-235900.db';
  const { files, backUp } = setUp({ writing: unfinished });
  files().set('dayflow-auto-2026-12-28-090000.db', 'yesterday');
  files().set(unfinished, 'part');
  await backUp();
  expect([...files().values()]).toEqual(['yesterday', 'one']);
});

it('notices a lost folder even when nothing changed', async () => {
  const { phone, backUp } = setUp();
  await backUp();
  phone.folders.clear();
  expect(await backUp()).toBe('folder');
  expect(phone.state).toMatchObject({ problem: 'folder', waitingSince: phone.now.getTime() });
});

it('counts as saved when only deleting an old copy fails', async () => {
  const { phone, files, backUp, later } = setUp();
  await backUp();
  phone.deleteError = new Error('Not allowed');
  phone.data = 'two';
  later(5);
  expect(await backUp()).toBe('saved');
  expect(files().size).toBe(2);
  expect(phone.state.problem).toBeUndefined();
});

it('uses the new folder if it changes during a backup', async () => {
  const { phone, files, backUp } = setUp();
  phone.folders.set('B', new Map());
  phone.onFingerprint = () => {
    phone.state = { ...phone.state, folder: 'B' };
  };
  expect(await backUp()).toBe('saved');
  expect([files('A').size, files('B').size]).toEqual([0, 1]);
});

it('never runs twice at once, and saves what changed meanwhile', async () => {
  const { phone, files, backUp, later } = setUp();
  let isFirst = true;
  phone.onFingerprint = () => {
    if (!isFirst) return;
    isFirst = false;
    phone.data = 'two';
    later(1);
    void backUp();
  };
  await backUp();
  expect([...files().values()]).toEqual(['two']);
});
