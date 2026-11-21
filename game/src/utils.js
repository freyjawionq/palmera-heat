// Palmera Heat - shared helpers.
// Small pure functions live here so the rest of the game (and the test
// suite) can lean on one well-tested vocabulary instead of re-inventing
// clamps, distances and pair bookkeeping in every system.
(function () {
  'use strict';

  function clamp(value, lo, hi) {
    if (value < lo) return lo;
    if (value > hi) return hi;
    return value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function distance(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function distanceSq(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function angleTo(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  }

  // Shortest signed turn from one heading to another, in (-PI, PI].
  function angleDelta(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function turnToward(current, target, maxStep) {
    var d = angleDelta(current, target);
    if (Math.abs(d) <= maxStep) return target;
    return current + Math.sign(d) * maxStep;
  }

  function randRange(rng, lo, hi) {
    return lo + rng() * (hi - lo);
  }

  function randInt(rng, lo, hi) {
    return Math.floor(randRange(rng, lo, hi + 1));
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length) % list.length];
  }

  // Deterministic PRNG so a given city seed always builds the same town.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Order-independent key for an unordered pair of entity ids. Crash
  // billing uses this so car A hitting car B and car B hitting car A in
  // the same frame collapse into a single charge.
  function pairKey(idA, idB) {
    return idA < idB ? idA + '|' + idB : idB + '|' + idA;
  }

  // A tiny per-frame dedupe set. Call beginFrame() once per tick, then
  // claim(key) returns true only for the first claim of that key.
  function createPairDedupe() {
    var seen = new Set();
    return {
      beginFrame: function () { seen.clear(); },
      claim: function (key) {
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      },
      has: function (key) { return seen.has(key); },
      size: function () { return seen.size; }
    };
  }

  // Game clock: minutes since midnight -> "HH:MM" for the HUD.
  function formatClock(totalMinutes) {
    var m = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
    var hh = Math.floor(m / 60);
    var mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  function formatCash(amount) {
    var n = Math.round(amount);
    var sign = n < 0 ? '-' : '';
    var digits = String(Math.abs(n));
    var out = '';
    while (digits.length > 3) {
      out = ',' + digits.slice(-3) + out;
      digits = digits.slice(0, -3);
    }
    return sign + '$' + digits + out;
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function circleRectHit(cx, cy, r, rect) {
    var nx = clamp(cx, rect.x, rect.x + rect.w);
    var ny = clamp(cy, rect.y, rect.y + rect.h);
    return distanceSq(cx, cy, nx, ny) <= r * r;
  }

  var api = {
    clamp: clamp,
    lerp: lerp,
    distance: distance,
    distanceSq: distanceSq,
    angleTo: angleTo,
    angleDelta: angleDelta,
    turnToward: turnToward,
    randRange: randRange,
    randInt: randInt,
    pick: pick,
    mulberry32: mulberry32,
    pairKey: pairKey,
    createPairDedupe: createPairDedupe,
    formatClock: formatClock,
    formatCash: formatCash,
    rectsOverlap: rectsOverlap,
    circleRectHit: circleRectHit
  };

  globalThis.PalmeraUtils = api;
  // Friendly short alias used across the classic scripts.
  globalThis.U = api;
})();
