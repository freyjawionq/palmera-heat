// Palmera Heat - small pure helpers shared by every system.
// Kept dependency-free so the same file can be exercised by node tests.
(function (global) {
  'use strict';
  function clamp(value, lo, hi) { if (value < lo) return lo; if (value > hi) return hi; return value; }
  function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }
  function distance(ax, ay, bx, by) { const dx = bx - ax; const dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
  function distanceSquared(ax, ay, bx, by) { const dx = bx - ax; const dy = by - ay; return dx * dx + dy * dy; }
  function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
  function angleLerp(a, b, t) {
    let diff = (b - a) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * clamp(t, 0, 1);
  }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function randInt(min, max) { return Math.floor(rand(min, max + 1)); }
  function choice(list) { return list[Math.floor(Math.random() * list.length)]; }
  // Stable key for an unordered pair of entity ids. The collision pass
  // uses this so a pair of cars can only be billed damage once a frame,
  // no matter which order the two ids are visited in.
  function pairKey(idA, idB) {
    const lo = Math.min(idA, idB); const hi = Math.max(idA, idB);
    return lo + ':' + hi;
  }
  // Tiny per-frame dedupe set built on pairKey.
  function createPairDedupe() {
    const seen = new Set();
    return {
      seen: seen,
      reset: function () { seen.clear(); },
      claim: function (idA, idB) {
        const key = pairKey(idA, idB);
        if (seen.has(key)) return false;
        seen.add(key); return true;
      },
      has: function (idA, idB) { return seen.has(pairKey(idA, idB)); },
      size: function () { return seen.size; }
    };
  }
  function circleHit(ax, ay, ar, bx, by, br) { return distanceSquared(ax, ay, bx, by) < (ar + br) * (ar + br); }
  function pointInRect(x, y, rect) { return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h; }
  function formatCash(amount) { return '$' + Math.floor(amount).toLocaleString('en-US'); }
  function formatClock(hourFloat) {
    const h = Math.floor(hourFloat) % 24;
    const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + String(m).padStart(2, '0') + ' ' + suffix;
  }
  const api = {
    clamp: clamp, lerp: lerp, distance: distance, distanceSquared: distanceSquared,
    angleTo: angleTo, angleLerp: angleLerp, rand: rand, randInt: randInt, choice: choice,
    pairKey: pairKey, createPairDedupe: createPairDedupe, circleHit: circleHit,
    pointInRect: pointInRect, formatCash: formatCash, formatClock: formatClock
  };
  global.PalmeraUtils = api;
  global.clamp = clamp; global.lerp = lerp; global.dist = distance;
  global.pairKey = pairKey; global.createPairDedupe = createPairDedupe;
})(typeof window !== 'undefined' ? window : globalThis);
