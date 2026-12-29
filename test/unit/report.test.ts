import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../../src/hunt/report.ts';
import type { Bug } from '../../src/types.ts';

const el = null as unknown as Element;
const grey = { fgColor: '#828282', bgColor: '#f6f6ef', contrastRatio: 3.54, expectedContrastRatio: '4.5:1' };
const faint = { el, html: '<a class="age">', where: '.age', measured: grey, summary: '' };
const bugs: Bug[] = [
  { rule: 'image-alt', impact: 'critical', help: '', url: 'https://example.com/image-alt', copies: [{ el, html: '<img src="a.png">', where: '#logo > img', measured: {}, summary: '' }] },
  { rule: 'color-contrast', impact: 'serious', help: '', url: 'https://example.com/contrast', copies: [faint, faint] },
];

test('the list, ready for an issue or an email', () => {
  assert.equal(report(bugs, 'https://shop.example/lamps?user=7#cart'), `# Accessibility bugs on https://shop.example/lamps

## 1. Picture with no description

Someone who can’t see it may only hear its file name, or nothing at all. If it is only decoration, write alt="".

Where: \`#logo > img\`

\`\`\`
Now: <img src="a.png">
Fix: <img alt="what the picture shows" src="a.png">
\`\`\`

More: https://example.com/image-alt

## 2. Too faint to read (2 places)

The text and its background are too alike: 3.54 to 1. Text this size needs 4.5 to 1.

First one: \`.age\`

\`\`\`
Now: color: #828282;
Fix: color: #707070;
\`\`\`

More: https://example.com/contrast

Found with axe-core. A checker finds only some problems, so a person should still try the page.
`);
});

test('what the page says stays inside code, so it can’t put a picture or a name into someone’s issue', () => {
  const hostile = { el, html: '<b>', where: '#a`![](https://x.example/p.png)`', measured: {}, summary: 'Fix `@someone`\n![](https://x.example/p.png)' };
  const list = report([{ rule: 'some-new-rule', impact: 'minor', help: 'A rule', url: 'https://example.com', copies: [hostile] }], 'https://shop.example/');
  const outside = list.replace(/```[^]*?```/g, '').replace(/`[^`\n]*`/g, '');
  assert.ok(!/@someone|x\.example/.test(outside), outside);
});
