import { strToU8, zipSync } from 'fflate';

import { fileNameFor, uniqueFileNames } from './file-names';
import { readSources, type Source } from './read-sources';
import { MAX_TEXT_BYTES, MAX_ZIP_BYTES, readZip, writeZip } from './zip';

const file = (name: string, content: string | Uint8Array): Source => {
  const bytes = typeof content === 'string' ? strToU8(content) : content;
  return { name, size: bytes.length, read: () => bytes };
};
const read = (...sources: Source[]) => readSources(sources, () => undefined);
const ACTIVITY = '---\ndayflow:\n  format: 1\n  type: activity\n---\n# Run';

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => jest.restoreAllMocks());

describe('readSources', () => {
  it('reads Thai text and names, with or without a byte order mark', () => {
    const { templates } = read(file('ก.md', '\uFEFF# ไก่ย่าง'), file('ข้าว.txt', 'หุง'));
    expect(templates.map(({ input }) => [input.title, input.markdown])).toEqual([
      ['ไก่ย่าง', '# ไก่ย่าง'],
      ['ข้าว', 'หุง'],
    ]);
  });

  it('reads text from another app', () => {
    expect(read({ text: '```markdown\n# Tea\n```' }).templates[0]?.input.title).toBe('Tea');
  });

  it.each([
    ['empty', file('a.md', ' \n')],
    ['notText', file('a.md', new Uint8Array([0x66, 0xff, 0xfe, 0x66]))],
    ['notText', file('a.jpg', new Uint8Array([0xff, 0xd8, 0, 1]))],
    ['type', file('a.html', '<p>Hi</p>')],
    ['newer', file('a.md', '---\ndayflow:\n  format: 9\n---\n')],
    ['copy', file('dayflow.db', 'SQLite format 3\0...')],
    ['tooBig', file('a.md', 'x'.repeat(MAX_TEXT_BYTES + 1))],
    ['noTexts', file('a.docx', zipSync({ 'word/document.xml': strToU8('<a/>') }))],
    ['zip.damaged', file('a.zip', writeZip([{ name: 'a.md', text: 'Hi' }]).slice(0, 40))],
  ])('says %s and keeps reading the others', (problem, source) => {
    const { templates, problems } = read(source, file('b.md', '# B'));
    expect(problems).toEqual([{ name: expect.any(String), problem }]);
    expect(templates).toHaveLength(1);
  });

  it('goes on when a file cannot be opened', () => {
    const broken = {
      name: 'cloud.md',
      size: 5,
      read: () => {
        throw new Error('offline');
      },
    };
    const { templates, problems } = read(broken, file('b.md', '# B'));
    expect(problems).toEqual([{ name: 'cloud.md', problem: 'unreadable' }]);
    expect(templates).toHaveLength(1);
  });

  it('does not read a file that is far too big', () => {
    const source = { name: 'a.zip', size: MAX_ZIP_BYTES + 1, read: jest.fn() };
    expect(read(source).problems).toEqual([{ name: 'a.zip', problem: 'tooBig' }]);
    expect(source.read).not.toHaveBeenCalled();
  });

  it('imports an activity only by itself', () => {
    expect(read(file('a.md', ACTIVITY)).activity?.content.title).toBe('Run');
    const both = read(file('a.md', ACTIVITY), file('b.md', '# B'));
    expect(both.activity).toBeUndefined();
    expect(both.activitiesLeft).toBe(1);
    const zip = read(file('a.zip', writeZip([{ name: 'a.md', text: ACTIVITY }])));
    expect(zip.activity).toBeUndefined();
    expect(zip).toMatchObject({ activitiesLeft: 1, templates: [] });
  });
});

describe('ZIP files', () => {
  it('keep every text and its Thai name', () => {
    const files = [
      { name: 'ผัดกะเพรา ไก่.md', text: '# ไก่' },
      { name: 'b.md', text: '' },
    ];
    const contents = readZip(writeZip(files));
    expect(contents).toMatchObject({ files: [{ name: 'ผัดกะเพรา ไก่.md' }, { name: 'b.md' }] });
  });

  it('are read from folders, without hidden files, and count pictures', () => {
    const bytes = zipSync({
      'notes/a.MD': strToU8('# A'),
      '__MACOSX/notes/._a.md': strToU8('x'),
      'notes/.DS_Store': strToU8('x'),
      'photo.jpg': strToU8('x'),
      'big.txt': new Uint8Array(MAX_TEXT_BYTES + 1),
    });
    expect(readZip(bytes)).toEqual({
      files: [{ name: 'a.MD', bytes: strToU8('# A') }],
      tooBig: ['big.txt'],
      others: 1,
    });
  });

  it('are refused with too many files, or when they unpack to too much', () => {
    const many = Array.from({ length: 501 }, (_, i) => ({ name: `${i}.md`, text: 'x' }));
    expect(readZip(writeZip(many))).toEqual({ problem: 'tooMany' });
    const text = ' '.repeat(MAX_TEXT_BYTES);
    const heavy = Array.from({ length: 21 }, (_, i) => ({ name: `${i}.md`, text }));
    expect(readZip(writeZip(heavy))).toEqual({ problem: 'tooBig' });
  });
});

describe('file names', () => {
  it('leave out what computers refuse', () => {
    expect(fileNameFor(' ..A/B: "ไก่"?\n ')).toBe('A B ไก่');
    expect(fileNameFor('???')).toBe('dayflow');
    expect([...fileNameFor('ก'.repeat(200))]).toHaveLength(60);
  });

  it('are different for the same title', () => {
    expect(uniqueFileNames(['Tea', 'tea', 'Tea', 'Tea (2)'])).toEqual([
      'Tea.md',
      'tea (2).md',
      'Tea (3).md',
      'Tea (2) (2).md',
    ]);
  });
});
