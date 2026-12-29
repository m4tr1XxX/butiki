import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAP, TAIL, unitsIn } from '../../src/butiki/body.ts';
import type { Mesh } from '../../src/types.ts';

const mesh: Mesh = JSON.parse(readFileSync(new URL('../../art/gecko.json', import.meta.url), 'utf8'));
const node = (point: number) => ((mesh.points[point][1] - mesh.top) * unitsIn(mesh)) / GAP;

test('a tail that came off uses no point of the body', () => {
  const lowest = Math.min(...mesh.trunk.slice(mesh.tail).map(node));
  assert.ok(lowest >= TAIL, `it uses node ${lowest}`);
  assert.ok(lowest < TAIL + 0.5, 'and none of the tail is missing');
});

test('every point is held completely by its bones', () => {
  for (const [, , bones] of mesh.points) assert.ok(Math.abs(bones.reduce((sum, [, share]) => sum + share, 0) - 1) < 0.01);
});
