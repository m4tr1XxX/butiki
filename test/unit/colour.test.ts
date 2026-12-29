import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, mend } from '../../src/hunt/colour.ts';

test('contrast matches the known values', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48');
  assert.equal(contrast('#ffffff', '#777777'), contrast('#777777', '#ffffff'));
});

test('a mended colour can be read on its background', () => {
  const pairs = [['#828282', '#f6f6ef'], ['#ffffff', '#ff5230'], ['#3366cc', '#ebebd2'], ['#333333', '#111111']];
  for (const [text, back] of pairs) {
    const mended = mend(text, back, 4.5);
    assert.ok(mended && contrast(mended, back) >= 4.5, `${text} on ${back} became ${mended}`);
  }
});

test('a mended colour stays as near to the old one as it can', () => {
  assert.equal(mend('#000000', '#ffffff', 4.5), '#000000');
  assert.equal(mend('#828282', '#f6f6ef', 4.5), '#707070');
});

test('some backgrounds have no readable colour', () => {
  assert.equal(mend('#777777', '#777777', 21), null);
});
