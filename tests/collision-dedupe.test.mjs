// Palmera Heat - tests for the pure helpers in game/src/utils.js.
// The game ships as classic scripts, so this suite loads utils.js into
// a vm context and tests the exact code the browser runs - most
// importantly the pair-key dedupe that makes car-to-car crash damage
// bill once per unordered pair per frame, never twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../game/src/utils.js', import.meta.url), 'utf8');
const sandbox = { console, Set, Math, JSON };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const U = sandbox.PalmeraUtils;

test('pairKey is order-independent for a crash pair', () => {
  assert.equal(U.pairKey(7, 12), U.pairKey(12, 7));
  assert.equal(U.pairKey('car-a', 'car-b'), 'car-a|car-b');
  assert.notEqual(U.pairKey(1, 2), U.pairKey(1, 3));
});

test('dedupe claims a pair once per frame and resets next frame', () => {
  const dedupe = U.createPairDedupe();
  dedupe.beginFrame();
  assert.equal(dedupe.claim(U.pairKey(3, 9)), true, 'first contact bills');
  assert.equal(dedupe.claim(U.pairKey(9, 3)), false, 'reverse order is the same pair');
  assert.equal(dedupe.claim(U.pairKey(3, 9)), false, 'repeat contact in one frame is free');
  assert.equal(dedupe.claim(U.pairKey(3, 4)), true, 'a different pair still bills');
  assert.equal(dedupe.size(), 2);
  dedupe.beginFrame();
  assert.equal(dedupe.claim(U.pairKey(9, 3)), true, 'a new frame may bill the pair again');
});

test('clamp keeps values inside the range', () => {
  assert.equal(U.clamp(5, 0, 10), 5);
  assert.equal(U.clamp(-3, 0, 10), 0);
  assert.equal(U.clamp(42, 0, 10), 10);
  assert.equal(U.clamp(0.5, 0, 1), 0.5);
});

test('distance and angleDelta behave on known geometry', () => {
  assert.equal(U.distance(0, 0, 3, 4), 5);
  assert.equal(U.distance(2, 2, 2, 2), 0);
  assert.ok(Math.abs(U.angleDelta(Math.PI - 0.1, -Math.PI + 0.1) - 0.2) < 1e-9);
  assert.ok(Math.abs(U.angleDelta(0, Math.PI / 2) - Math.PI / 2) < 1e-12);
});

test('formatClock renders a game day correctly', () => {
  assert.equal(U.formatClock(0), '00:00');
  assert.equal(U.formatClock(9 * 60 + 5), '09:05');
  assert.equal(U.formatClock(17 * 60 + 40), '17:40');
  assert.equal(U.formatClock(1440 + 61), '01:01');
  assert.equal(U.formatClock(-30), '23:30');
});

test('formatCash groups thousands with a dollar sign', () => {
  assert.equal(U.formatCash(0), '$0');
  assert.equal(U.formatCash(220), '$220');
  assert.equal(U.formatCash(1234567), '$1,234,567');
});

test('turnToward never overshoots its step limit', () => {
  const next = U.turnToward(0, 1.2, 0.3);
  assert.ok(Math.abs(next - 0.3) < 1e-12);
  assert.equal(U.turnToward(0, 0.1, 0.3), 0.1);
});
