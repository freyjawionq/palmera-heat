// Palmera Heat - tests for the collision pair dedupe and pure helpers.
// The game scripts are classic browser scripts, so this suite loads
// utils.js into a vm context and exercises the exact functions the
// game ships, rather than a copy of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../game/src/utils.js', import.meta.url), 'utf8');
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const U = sandbox.PalmeraUtils;

test('pairKey is order-independent and stable', () => {
  assert.equal(U.pairKey(7, 3), U.pairKey(3, 7));
  assert.equal(U.pairKey(3, 7), '3:7');
  assert.notEqual(U.pairKey(3, 7), U.pairKey(3, 8));
});

test('dedupe claims each unordered pair only once until reset', () => {
  const dedupe = U.createPairDedupe();
  assert.equal(dedupe.claim(10, 20), true);
  assert.equal(dedupe.claim(20, 10), false); // same pair, reversed order
  assert.equal(dedupe.claim(10, 20), false);
  assert.equal(dedupe.claim(10, 21), true); // a different pair still counts
  assert.equal(dedupe.size(), 2);
  dedupe.reset();
  assert.equal(dedupe.size(), 0);
  assert.equal(dedupe.claim(20, 10), true); // a new frame may bill it again
});

test('a full collision pass bills every pair exactly once', () => {
  const dedupe = U.createPairDedupe();
  const ids = [1, 2, 3, 4];
  let billed = 0;
  // Visit every ordered combination the way a naive double loop would.
  for (const a of ids) for (const b of ids) {
    if (a === b) continue;
    if (dedupe.claim(a, b)) billed++;
  }
  assert.equal(billed, 6); // C(4,2) unordered pairs
});

test('distance and clamp behave on known values', () => {
  assert.equal(U.distance(0, 0, 3, 4), 5);
  assert.equal(U.distance(2, 2, 2, 2), 0);
  assert.equal(U.clamp(15, 0, 10), 10);
  assert.equal(U.clamp(-3, 0, 10), 0);
  assert.equal(U.clamp(6, 0, 10), 6);
});

test('formatClock renders a readable game clock', () => {
  assert.equal(U.formatClock(0), '12:00 AM');
  assert.equal(U.formatClock(13.5), '1:30 PM');
});
