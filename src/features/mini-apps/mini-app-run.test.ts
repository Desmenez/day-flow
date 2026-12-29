import { JSDOM } from 'jsdom';

import { colors } from '@/theme/colors';

import { MAX_ENTRIES_LENGTH, withoutTicks, type Entries } from './entries';
import { buildMiniAppPage, readMiniAppMessage } from './mini-app-page';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs the page that is within the frame, as the web view does. */
async function run(code: string, entries?: Entries) {
  const page = buildMiniAppPage(code, colors.light, false, entries);
  const frame = /srcdoc="([^"]*)"/.exec(page)?.[1] ?? '';
  const messages: string[] = [];
  const { window } = new JSDOM(frame.replace(/&quot;/g, '"').replace(/&amp;/g, '&'), {
    runScripts: 'dangerously',
    beforeParse(view) {
      Object.assign(view, {
        ReactNativeWebView: { postMessage: (text: string) => messages.push(text) },
        ResizeObserver: class {
          observe() {}
        },
      });
    },
  });
  await wait(30);
  const field = (id: string) => window.document.getElementById(id) as HTMLInputElement;
  return {
    field,
    text: (id: string) => window.document.getElementById(id)?.textContent,
    type(id: string, value: string) {
      field(id).value = value;
      field(id).dispatchEvent(new window.Event('input', { bubbles: true }));
    },
    /** What the app would have now, after enough time for it to arrive. */
    async read() {
      await wait(560);
      const found = messages.map(readMiniAppMessage).filter((m) => m && !('height' in m));
      return found.at(-1);
    },
  };
}

const CALCULATOR = `<input id="milk" type="range" min="0" max="500" value="250">
<input id="weight" type="number"><input id="done" type="checkbox"><input type="password" id="secret">
<select id="size"><option>S</option><option>L</option></select><p id="sum"></p>
<script>
  var show = function () { sum.textContent = milk.value + '/' + weight.value + '/' + done.checked; };
  milk.oninput = show; weight.onchange = show; done.onclick = show; show();
</script>`;

it('keeps the fields that were changed, and calculates with them the next time', async () => {
  const before = await run(CALCULATOR);
  before.type('milk', '375');
  before.type('weight', '60.5');
  before.type('secret', 'hidden');
  before.field('done').click();
  const message = await before.read();
  const fields = { 'range|milk|1': '375', 'number|weight|1': '60.5', 'checkbox|done|1': '1' };
  expect(message).toEqual({ entries: { fields } });

  const after = await run(CALCULATOR, { fields });
  expect(after.text('sum')).toBe('375/60.5/true');
  expect(after.field('size').value).toBe('S');
  expect(await after.read()).toBeUndefined();

  const nextDate = await run(CALCULATOR, withoutTicks({ fields }));
  expect(nextDate.text('sum')).toBe('375/60.5/false');
});

it('gives code its own storage back before it starts', async () => {
  const code = `<button id="add">+</button><p id="count"></p><script>
    count.textContent = localStorage.getItem('n') || localStorage.other || 'none';
    localStorage.setItem('opened', 'yes');
    add.onclick = function () { localStorage.n = '</script>'.length; localStorage.setItem('text', '<\\/script>'); };
  </script>`.replace("'</script>'.length", '9');
  const before = await run(code);
  expect(before.text('count')).toBe('none');
  // Opening a plan must not save anything.
  expect(await before.read()).toBeUndefined();
  before.field('add').click();
  const storage = { opened: 'yes', n: '9', text: '</script>' };
  expect(await before.read()).toEqual({ entries: { storage } });
  expect((await run(code, { storage })).text('count')).toBe('9');
});

it('refuses more than there is space for, and keeps what was there', async () => {
  const code = `<button id="add">+</button><p id="result"></p><script>
    localStorage.setItem('a', 'kept');
    add.onclick = function () {
      try { localStorage.setItem('a', 'x'.repeat(${MAX_ENTRIES_LENGTH})); }
      catch (error) { result.textContent = error.name + localStorage.getItem('a'); }
    };
  </script>`;
  const page = await run(code);
  page.field('add').click();
  expect(page.text('result')).toBe('QuotaExceededErrorkept');

  const long = await run('<textarea id="note"></textarea>');
  long.type('note', 'x'.repeat(MAX_ENTRIES_LENGTH));
  expect(await long.read()).toEqual({ tooMuch: true });
});
