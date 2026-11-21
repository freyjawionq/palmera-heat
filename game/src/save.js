// Palmera Heat - localStorage persistence for progress and cash.
(function (global) {
  'use strict';
  const KEY = 'palmera-heat-save-v1';
  const SaveSys = {
    data: { cash: 0, jobIndex: 0, jobsDone: 0, taxiFares: 0, bestCleanRun: 0 },
    load: function () {
      try {
        const raw = global.localStorage.getItem(KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          for (const k in this.data) if (typeof parsed[k] === 'number') this.data[k] = parsed[k];
        }
      } catch (err) { /* storage unavailable: session-only play */ }
      return this.data;
    },
    store: function () { try { global.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (err) {} },
    reset: function () {
      this.data = { cash: 0, jobIndex: 0, jobsDone: 0, taxiFares: 0, bestCleanRun: 0 };
      try { global.localStorage.removeItem(KEY); } catch (err) {}
    },
    addCash: function (amount) { this.data.cash += Math.round(amount); this.store(); return this.data.cash; }
  };
  global.PalmeraSave = SaveSys;
})(typeof window !== 'undefined' ? window : globalThis);
