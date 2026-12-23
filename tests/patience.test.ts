import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CALM, Patience, REPAIR } from '../src/ui/patience.ts';

const tapFast = (pc: Patience, times: number, from = 0) =>
  Array.from({ length: times }, (_, i) => pc.tap(from + i * 200));

test('seven quick touches go from switching it off to smoke', () => {
  assert.deepEqual(tapFast(new Patience(), 7), ['off', 'on', 'glitch', 'glitch', 'crash', 'crash', 'smoke']);
});

test('slow touches only switch it on and off', () => {
  const pc = new Patience();
  const slow = Array.from({ length: 8 }, (_, i) => pc.tap(i * (CALM + 1)));
  assert.deepEqual(slow, ['off', 'on', 'off', 'on', 'off', 'on', 'off', 'on']);
});

test('after a pause it forgets the earlier touches', () => {
  const pc = new Patience();
  assert.equal(tapFast(pc, 4).at(-1), 'glitch');
  assert.equal(pc.tap(600 + CALM + 1), 'off');
});

test('while it smokes it ignores touches, then works again', () => {
  const pc = new Patience();
  tapFast(pc, 7);
  const broke = 6 * 200;
  assert.equal(pc.tap(broke + REPAIR - 1), 'broken');
  assert.equal(pc.tap(broke + REPAIR), 'off');
});
