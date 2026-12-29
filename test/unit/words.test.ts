import test from 'node:test';
import assert from 'node:assert/strict';
import axe from 'axe-core';
import { words } from '../../src/hunt/words.ts';
import { TAGS } from '../../src/hunt/scan.ts';
import type { Bug, Copy } from '../../src/types.ts';

const bug = (rule: string, copy: Partial<Copy> = {}): [Bug, Copy] => {
  const whole = { el: null as unknown as Element, html: '<b>', where: 'b', measured: {}, summary: 'What axe-core says about it', ...copy };
  return [{ rule, impact: 'serious', help: 'Help from axe-core', url: '', copies: [whole] }, whole];
};

test('every rule it checks is explained', () => {
  const rules = axe.getRules(TAGS);
  assert.ok(rules.length > 40, `only ${rules.length} rules`);
  for (const { ruleId } of rules) {
    const { title, why } = words(...bug(ruleId, { html: '<img src="a.png">' }));
    assert.ok(title.length > 5 && why.length > 10, ruleId);
    assert.ok(!`${title} ${why}`.includes('undefined'), `${ruleId}: ${title} ${why}`);
  }
});

test('a rule it has no words for borrows axe-core’s', () => {
  const said = words(...bug('some-new-rule'));
  assert.equal(said.title, 'Help from axe-core');
  assert.equal(said.why, 'What axe-core says about it');
});

test('faint text: says the numbers and gives a colour that works', () => {
  const measured = { fgColor: '#828282', bgColor: '#f6f6ef', contrastRatio: 3.54, expectedContrastRatio: '4.5:1' };
  assert.deepEqual(words(...bug('color-contrast', { measured })), {
    title: 'Too faint to read',
    why: 'The text and its background are too alike: 3.54 to 1. Text this size needs 4.5 to 1.',
    before: 'color: #828282;',
    after: 'color: #707070;',
  });
});

test('faint text on a background nothing can be read on', () => {
  const measured = { fgColor: '#777777', bgColor: '#777777', contrastRatio: 1, expectedContrastRatio: '21:1' };
  assert.equal(words(...bug('color-contrast', { measured })).after, 'Change the background: no text colour can be read on it.');
});

test('a small target: says its size when axe-core measured it', () => {
  assert.match(words(...bug('target-size', { measured: { width: 14.4, height: 10 } })).why, /^This is 14 by 10 pixels\. /);
  assert.match(words(...bug('target-size')).why, /^A finger needs at least 24 by 24/);
});

test('a fix is written into the element’s own tag', () => {
  const said = words(...bug('image-alt', { html: '<img src="a.png">' }));
  assert.equal(said.before, '<img src="a.png">');
  assert.equal(said.after, '<img alt="what the picture shows" src="a.png">');
});

test('a label fix keeps the id that is there, or adds one', () => {
  assert.equal(words(...bug('label', { html: '<input id="q7" type="text">' })).after, '<label for="q7">What it is for</label>\n<input id="q7" type="text">');
  assert.equal(words(...bug('label', { html: '<input type="text">' })).after, '<label for="name">What it is for</label>\n<input id="name" type="text">');
});

test('a tick box is not something to type in', () => {
  const said = words(...bug('label', { html: '<input type="checkbox">' }));
  assert.ok(!`${said.why} ${said.after}`.includes('to type'), `${said.why} ${said.after}`);
});

test('a small link gets a fix that works on a link: without inline-block its size is ignored', () => {
  assert.equal(words(...bug('target-size', { html: '<a href="/">x</a>' })).after, 'display: inline-block; min-width: 24px; min-height: 24px;');
});

test('a picture may also be only decoration', () => {
  assert.match(words(...bug('image-alt')).why, /alt=""/);
});

test('text that is faded gets no new colour', () => {
  const measured = { fgColor: '#999999', bgColor: '#ffffff', contrastRatio: 2.84, expectedContrastRatio: '4.5:1', opacity: 0.4 };
  const said = words(...bug('color-contrast', { measured }));
  assert.equal(said.before, 'opacity: 0.4;');
  assert.ok(!said.after.includes('#'), said.after);
});

test('the code it shows keeps only what helps to find the element', () => {
  const before = (html: string) => words(...bug('image-alt', { html })).before;
  assert.equal(before('<img resource="x" src="a.png" data-w="3" loading="lazy" class="big">'), '<img src="a.png" class="big">');
  assert.equal(before('<img title="a > b" src=a.png>'), '<img title="a > b" src=a.png>');
  assert.equal(before('<img\n  src="a.png"\n>'), '<img src="a.png">');
  assert.equal(before('only text'), '<element>');
  assert.equal(before(`<img src="${'x'.repeat(900)}">`), `<img src="${'x'.repeat(57)}…">`);
  assert.equal(before('<img class="a\n```\n@someone">'), '<img class="a ``` @someone">');
});
