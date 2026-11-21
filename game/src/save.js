// Palmera Heat - localStorage persistence.
// One small record holds the campaign: cash earned, jobs finished,
// best clean-run times and lifetime takings. Saving is best-effort -
// a private-mode browser that refuses storage must never break play.
(function () {
  'use strict';

  var KEY = 'palmera-heat-save-v1';

  function defaults() {
    return {
      cash: 0,
      jobsDone: [],
      jobsCompleted: 0,
      bestTimes: {},
      lifetimeEarned: 0,
      faresServed: 0,
      storyComplete: false
    };
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return defaults();
      var parsed = JSON.parse(raw);
      var base = defaults();
      for (var k in base) {
        if (Object.prototype.hasOwnProperty.call(parsed, k)) base[k] = parsed[k];
      }
      return base;
    } catch (err) {
      return defaults();
    }
  }

  function store(record) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(record));
      return true;
    } catch (err) {
      return false;
    }
  }

  function wipe() {
    try { window.localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
  }

  globalThis.PalmeraSave = {
    KEY: KEY,
    defaults: defaults,
    load: load,
    store: store,
    wipe: wipe
  };
  globalThis.SAVE = globalThis.PalmeraSave;
})();
