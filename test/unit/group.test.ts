import test from 'node:test';
import assert from 'node:assert/strict';
import { createScanner, group } from '../../src/hunt/scan.ts';

const node = (data: object | null = null) => ({ element: null, html: '<b>', target: ['#a', ['b', 'c']], any: [{ data }], all: [], none: [], failureSummary: 'Fix any of the following:\n  One\n  Two' });
const violation = (id: string, impact: string, nodes: object[]) => ({ id, impact, help: '', helpUrl: '', nodes }) as never;
const grey = { fgColor: '#828282', bgColor: '#f6f6ef', contrastRatio: 3.54, expectedContrastRatio: '4.5:1' };

test('one bug for each cause: faint text goes by its colours', () => {
  const bugs = group([violation('color-contrast', 'serious', [node(grey), node({ ...grey, fgColor: '#999999' }), node(grey)])]);
  assert.deepEqual(bugs.map((bug) => bug.copies.length), [2, 1]);
});

test('one bug for each cause: anything else goes by its rule', () => {
  const bugs = group([violation('target-size', 'serious', [node({ width: 10, height: 10 }), node({ width: 12, height: 9 })])]);
  assert.equal(bugs.length, 1);
});

test('the worst come first, then the most repeated', () => {
  const bugs = group([violation('list', 'moderate', [node(), node(), node()]), violation('link-name', 'serious', [node()]), violation('target-size', 'serious', [node(), node()]), violation('image-alt', 'critical', [node()])]);
  assert.deepEqual(bugs.map((bug) => bug.rule), ['image-alt', 'target-size', 'link-name', 'list']);
});

test('each copy keeps what axe-core measured and said', () => {
  const [bug] = group([violation('color-contrast', 'serious', [node(grey)])]);
  assert.deepEqual(bug.copies[0].measured, grey);
  assert.equal(bug.copies[0].summary, 'One. Two');
  assert.equal(bug.copies[0].where, '#a b c');
});

test('text that axe-core can’t measure again is never called readable', async () => {
  const el = {} as Element;
  const axe = { run: async () => ({ violations: [], incomplete: [{ nodes: [{ element: el }] }] }) };
  await assert.rejects(createScanner(axe as never, (work) => work()).faint([el]));
});
