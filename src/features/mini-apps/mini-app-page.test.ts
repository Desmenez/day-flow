import { colors } from '@/theme/colors';

import {
  buildMiniAppPage,
  changeColorsScript,
  readMiniAppMessage,
  withoutScreenHeight,
} from './mini-app-page';

/** The page, and the mini app in its frame. */
function open(page: string) {
  const [, sandbox = '', frame = ''] =
    /<iframe sandbox="([^"]*)" srcdoc="([^"]*)">/.exec(page) ?? [];
  const inner = frame.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return { outer: page.replace(frame, ''), inner, sandbox };
}

it('keeps a mini app in its frame, whatever its code has', () => {
  const code = '"></iframe><script>a && b("&quot;")</script><iframe srcdoc="';
  const { outer, inner, sandbox } = open(buildMiniAppPage(code, colors.dark, true));
  expect(inner.endsWith(code)).toBe(true);
  expect(outer.match(/<iframe/g)).toHaveLength(1);
  expect(outer).not.toContain('<script');
  // With "allow-same-origin", it could use the connections of a frame that it makes itself.
  expect(sandbox).toBe('allow-scripts allow-forms allow-modals');
});

it('puts the policy before anything of the mini app', () => {
  const code = '<!DOCTYPE html><html><head><script>go()</script></head></html>';
  const { outer, inner } = open(buildMiniAppPage(code, colors.dark, true));
  for (const page of [outer, inner]) {
    expect(page).toContain(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none';`,
    );
    expect(page).not.toMatch(/https?:|connect-src/);
  }
  expect(inner.indexOf('Content-Security-Policy')).toBeLessThan(inner.indexOf('<script'));
  expect(inner.endsWith(code)).toBe(true);
  expect(inner).toContain(`--bg:${colors.dark.surface}`);
});

it('changes every colour that the page has', () => {
  const names = (text: string) => new Set(text.match(/--[a-z-]+(?=[:"])/g));
  const { inner: page } = open(buildMiniAppPage('', colors.light, false));
  expect(names(changeColorsScript(colors.dark, true))).toEqual(names(page));
});

it('takes out only heights of the whole screen', () => {
  expect(withoutScreenHeight('a{min-height:100vh}b{min-height: calc(100dvh - 32px);}')).toBe(
    'a{min-height:0}b{min-height: 0;}',
  );
  expect(withoutScreenHeight('a{min-height:48px;height:50vh}')).toBe(
    'a{min-height:48px;height:50vh}',
  );
});

it.each([
  ['{"height":320}', { height: 320 }],
  ['{"problem":true}', { problem: true }],
  ['{"height":-5}', undefined],
  ['{"height":"320"}', undefined],
  ['null', undefined],
  ['{', undefined],
  [`{"height":1,"text":"${'x'.repeat(60_000)}"}`, undefined],
  ['{"entries":{"fields":{"a":"1"},"more":1}}', { entries: { fields: { a: '1' } } }],
  ['{"entries":{"storage":{"a":1}}}', undefined],
  ['{"entries":[]}', undefined],
])('reads the message %s', (data, expected) => {
  expect(readMiniAppMessage(data)).toEqual(expected);
});
