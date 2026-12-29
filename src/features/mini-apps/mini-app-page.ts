import type { ColorName } from '@/theme/colors';

import { MAX_ENTRIES_LENGTH, readEntries, type Entries } from './entries';

/**
 * The page of a mini app. Its code comes from outside, so it gets nothing of the plan and may not
 * go online. No lock is enough by itself (decision 79):
 * - It runs in a sealed frame, so it can't open pages or use what another frame has.
 * - This policy forbids every address. Only this stops web sockets.
 * - The native web view blocks the network and removes direct connections, which no policy stops.
 * - `MiniAppCard` refuses to open another page.
 *
 * No React or phone code here.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "form-action 'none'",
  "base-uri 'none'",
  "webrtc 'block'",
].join('; ');

/** The names that the prompt tells the assistant to use, so a mini app fits light and dark. */
const COLORS: Record<string, ColorName> = {
  bg: 'surface',
  card: 'canvas',
  text: 'ink',
  muted: 'ink-muted',
  line: 'line',
  accent: 'accent',
  'on-accent': 'on-accent',
  danger: 'danger',
  blue: 'protein',
  yellow: 'carbs',
  green: 'fat',
};

type Colors = Record<ColorName, string>;
const stylesOf = (colors: Colors, isDark: boolean): Record<string, string> => ({
  'color-scheme': isDark ? 'dark' : 'light',
  ...Object.fromEntries(
    Object.entries(COLORS).map(([name, token]) => [`--${name}`, colors[token]]),
  ),
});

const HEAD = `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta http-equiv="x-dns-prefetch-control" content="off">
<meta name="viewport" content="width=device-width, initial-scale=1">
`;

/** Often enough that nothing is lost, and seldom enough while a slider moves. */
const KEEP_EVERY_MS = 500;

export type MiniAppMessage =
  { height: number } | { problem: true } | { entries: Entries } | { tooMuch: true };

/**
 * Runs before the code of the mini app. `kept` is what the user did in it before.
 *
 * A mini app that uses `localStorage` brings its entries back itself. For any other, the fields
 * that the user changed are filled in again once it has started, with the same events as typing,
 * so that it calculates with them.
 */
const PRELUDE = `(function (kept) {
  var send = function (message) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(message)); } catch (error) {}
  };
  // The web view has none here. Code can also write "localStorage.weight = 60".
  var createStorage = function (texts, onChange) {
    var sizeOf = function (key) { return JSON.stringify(key + texts.get(key)).length + 6; };
    var methods = {
      getItem: function (key) { return texts.has(String(key)) ? texts.get(String(key)) : null; },
      setItem: function (key, value) {
        var before = methods.getItem(key);
        texts.set(String(key), String(value));
        var size = 0;
        texts.forEach(function (_text, name) { size += sizeOf(name); });
        if (size > ${MAX_ENTRIES_LENGTH - 100}) {
          if (before === null) texts.delete(String(key)); else texts.set(String(key), before);
          throw new DOMException('Too much to keep', 'QuotaExceededError');
        }
        onChange();
      },
      removeItem: function (key) { texts.delete(String(key)); onChange(); },
      clear: function () { texts.clear(); onChange(); },
      key: function (index) { return Array.from(texts.keys())[index] || null; }
    };
    return new Proxy({}, {
      get: function (_target, name) {
        if (name === 'length') return texts.size;
        if (Object.prototype.hasOwnProperty.call(methods, name)) return methods[name];
        return texts.has(name) ? texts.get(name) : undefined;
      },
      set: function (_target, name, value) { methods.setItem(name, value); return true; },
      deleteProperty: function (_target, name) { methods.removeItem(name); return true; },
      has: function (_target, name) { return name in methods || texts.has(name); },
      ownKeys: function () { return Array.from(texts.keys()); },
      getOwnPropertyDescriptor: function (_target, name) {
        if (!texts.has(name)) return undefined;
        return { value: texts.get(name), writable: true, enumerable: true, configurable: true };
      }
    });
  };
  var stored = new Map(Object.entries((kept && kept.storage) || {}));
  var usesStorage = Boolean(kept && kept.storage);
  var isReady = false;
  var define = function (name, storage) {
    try { Object.defineProperty(window, name, { value: storage }); } catch (error) {}
  };
  define('localStorage', createStorage(stored, function () { usesStorage = true; keep(); }));
  define('sessionStorage', createStorage(new Map(), function () {}));

  // A password or file is never kept.
  var ignored = /^(button|submit|reset|image|hidden|password|file)$/;
  var isTick = function (field) { return field.type === 'checkbox' || field.type === 'radio'; };
  var valueOf = function (field) {
    return isTick(field) ? (field.checked ? '1' : '') : String(field.value);
  };
  var readFields = function () {
    var fields = new Map();
    var counts = {};
    document.querySelectorAll('input, select, textarea').forEach(function (field) {
      if (ignored.test(field.type)) return;
      var name = field.type + '|' + (field.id || field.name || '');
      counts[name] = (counts[name] || 0) + 1;
      fields.set(name + '|' + counts[name], field);
    });
    return fields;
  };
  var fillIn = function () {
    readFields().forEach(function (field, name) {
      var value = kept.fields[name];
      if (typeof value !== 'string' || value === valueOf(field)) return;
      if (isTick(field)) {
        // A click also reaches code that listens to nothing else. A radio button can't be undone.
        if (value || field.type === 'checkbox') field.click();
        return;
      }
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };

  var first = {};
  var last = '';
  var timer;
  var lastTime = 0;
  var readEntries = function () {
    if (usesStorage) return JSON.stringify({ storage: Object.fromEntries(stored) });
    var fields = {};
    // Only what differs from the start, so that a date of today stays today.
    readFields().forEach(function (field, name) {
      if (valueOf(field) !== first[name]) fields[name] = valueOf(field);
    });
    return JSON.stringify({ fields: fields });
  };
  // Not before the user did something: opening a plan must not change what is kept.
  var keep = function () {
    if (!isReady || timer) return;
    timer = setTimeout(function () {
      timer = undefined;
      lastTime = Date.now();
      var entries = readEntries();
      if (entries === last) return;
      last = entries;
      if (entries.length > ${MAX_ENTRIES_LENGTH}) send({ tooMuch: true });
      else send({ entries: JSON.parse(entries) });
    }, Math.max(0, lastTime + ${KEEP_EVERY_MS} - Date.now()));
  };
  var startKeeping = function () {
    readFields().forEach(function (field, name) { first[name] = valueOf(field); });
    if (kept && kept.fields && !usesStorage) {
      // Twice, because one field can change or add others.
      fillIn();
      fillIn();
    }
    last = readEntries();
    ['input', 'change', 'click', 'keydown'].forEach(function (name) {
      window.addEventListener(name, function () { isReady = true; keep(); }, true);
    });
  };
  // After the code of the mini app, also if that waits for the page.
  window.addEventListener('load', function () { setTimeout(startKeeping, 0); });
  window.addEventListener('message', function (event) {
    var colors = event.source === window.parent && event.data && event.data.dayflowColors;
    if (!colors) return;
    var style = document.documentElement.style;
    Object.keys(colors).forEach(function (name) { style.setProperty(name, colors[name]); });
  });
  // Other pages are refused anyway, but a tap would leave an error page in place of the mini app.
  window.addEventListener('click', function (event) {
    var link = event.target instanceof Element && event.target.closest('a[href], area[href]');
    if (link && !/^(#|javascript:)/i.test(link.getAttribute('href'))) event.preventDefault();
  }, true);
  window.addEventListener('submit', function (event) { event.preventDefault(); }, true);
  window.addEventListener('error', function (event) {
    if (event.message) send({ problem: true });
  });
  window.addEventListener('DOMContentLoaded', function () {
    var last = 0;
    var measure = function () {
      var page = document.documentElement.getBoundingClientRect().height;
      var height = Math.ceil(Math.max(page, document.body.scrollHeight));
      if (height === last) return;
      last = height;
      send({ height: height });
    };
    new ResizeObserver(measure).observe(document.documentElement);
    new ResizeObserver(measure).observe(document.body);
    measure();
  });
})`;

/**
 * Whatever comes first in a page can't be undone by what follows, so the policy stands before the
 * code. A second "<html>" or "<head>" in the code is ignored by the web view.
 */
export function buildMiniAppPage(
  code: string,
  colors: Colors,
  isDark: boolean,
  entries?: Entries,
): string {
  // Text of the user must not be able to end the script.
  const kept = JSON.stringify(entries ?? null).replace(/</g, '\\u003c');
  const styles = Object.entries(stylesOf(colors, isDark)).map(
    ([name, value]) => `${name}:${value}`,
  );
  const page = `${HEAD}<style>:root{${styles.join(';')}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{overflow-x:hidden;accent-color:var(--accent)}a{color:var(--accent)}
button,input,select,textarea{font:inherit;color:inherit}body>:first-child{margin-top:0}
body{margin:0;padding:16px;overflow-x:auto;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif}</style>
<script>${PRELUDE}(${kept});</script>
${code}`;
  return `${HEAD}<style>html,body{margin:0;height:100%;overflow:hidden}
iframe{display:block;border:0;width:100%;height:100%}</style></head>
<body><iframe sandbox="allow-scripts allow-forms allow-modals" srcdoc="${escapeAttribute(page)}"></iframe>
</body></html>`;
}

const escapeAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/**
 * In a plan, a mini app is as tall as its content. Something as tall as the screen would then
 * grow with every measurement.
 */
export const withoutScreenHeight = (code: string): string =>
  code.replace(
    /(min-height\s*:\s*)(?:calc\(\s*)?100[sdl]?vh(?:\s*-[^;)}]*\))?/gi,
    (_all, name: string) => `${name}0`,
  );

/** Changes the colours without starting the mini app again. */
export const changeColorsScript = (colors: Colors, isDark: boolean): string =>
  `(function(){var frame=document.querySelector('iframe');if(frame)frame.contentWindow.postMessage(${JSON.stringify(
    { dayflowColors: stylesOf(colors, isDark) },
  )},'*')})();true;`;

/** The mini app could send anything here, so only these are understood. */
export function readMiniAppMessage(data: string): MiniAppMessage | undefined {
  if (data.length > MAX_ENTRIES_LENGTH + 100) return undefined;
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== 'object' || message === null) return undefined;
    if ('problem' in message && message.problem === true) return { problem: true };
    if ('tooMuch' in message && message.tooMuch === true) return { tooMuch: true };
    if ('entries' in message) {
      const entries = readEntries(message.entries);
      return entries && { entries };
    }
    if (!('height' in message) || typeof message.height !== 'number') return undefined;
    return message.height > 0 ? { height: message.height } : undefined;
  } catch {
    return undefined;
  }
}
