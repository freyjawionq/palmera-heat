// Palmera Heat - synthesized WebAudio sound, no audio files at all.
// Every effect is a small oscillator / noise recipe. Fails silent when
// the browser has not granted an AudioContext yet.
(function (global) {
  'use strict';
  const AudioSys = {
    ctx: null, muted: false, musicTimer: null, bassStep: 0,
    engineOsc: null, engineGain: null, sirenOsc: null, sirenGain: null,
    ensure: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC(); return true;
      } catch (err) { return false; }
    },
    tone: function (freq, duration, type, volume, slideTo) {
      if (this.muted || !this.ensure()) return;
      const ctx = this.ctx;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume || 0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + duration);
    },
    noise: function (duration, volume, lowpass) {
      if (this.muted || !this.ensure()) return;
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buffer;
      const gain = ctx.createGain(); gain.gain.value = volume || 0.12;
      let node = src;
      if (lowpass) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = lowpass;
        src.connect(filter); node = filter;
      }
      node.connect(gain); gain.connect(ctx.destination); src.start();
    },
    punch: function () { this.noise(0.09, 0.16, 900); this.tone(120, 0.08, 'sine', 0.1, 55); },
    gunshot: function () { this.noise(0.16, 0.22, 2600); this.tone(220, 0.1, 'sawtooth', 0.07, 60); },
    pickup: function () { this.tone(660, 0.09, 'square', 0.06); const s = this; setTimeout(function () { s.tone(990, 0.12, 'square', 0.06); }, 70); },
    cash: function () { this.tone(880, 0.08, 'triangle', 0.08); const s = this; setTimeout(function () { s.tone(1320, 0.14, 'triangle', 0.08); }, 80); },
    crash: function () { this.noise(0.24, 0.2, 1200); },
    door: function () { this.tone(180, 0.07, 'square', 0.05, 120); },
    hurt: function () { this.tone(300, 0.12, 'sawtooth', 0.07, 140); },
    startEngine: function () {
      if (!this.ensure() || this.engineOsc) return;
      const ctx = this.ctx;
      this.engineOsc = ctx.createOscillator(); this.engineGain = ctx.createGain();
      this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 55;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineGain); this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    },
    setEngine: function (ratio) {
      if (!this.engineOsc || !this.ctx) return;
      const target = this.muted ? 0 : 0.015 + Math.abs(ratio) * 0.05;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
      this.engineOsc.frequency.setTargetAtTime(55 + Math.abs(ratio) * 95, this.ctx.currentTime, 0.08);
    },
    stopEngine: function () { if (this.engineOsc) { try { this.engineOsc.stop(); } catch (e) {} this.engineOsc = null; } },
    setSiren: function (active) {
      if (active && !this.sirenOsc && this.ensure()) {
        const ctx = this.ctx;
        this.sirenOsc = ctx.createOscillator(); this.sirenGain = ctx.createGain();
        this.sirenOsc.type = 'triangle'; this.sirenGain.gain.value = 0;
        this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(ctx.destination);
        this.sirenOsc.start();
      }
      if (this.sirenOsc && this.ctx) {
        const t = this.ctx.currentTime;
        this.sirenGain.gain.setTargetAtTime(active && !this.muted ? 0.022 : 0, t, 0.2);
        this.sirenOsc.frequency.setValueAtTime(720 + Math.sin(t * 5.2) * 190, t);
      }
      if (!active && this.sirenOsc) {
        const osc = this.sirenOsc; this.sirenOsc = null;
        setTimeout(function () { try { osc.stop(); } catch (e) {} }, 350);
      }
    },
    startMusic: function () {
      if (this.musicTimer) return;
      const notes = [55, 55, 82.4, 55, 65.4, 55, 98, 73.4];
      const self = this;
      this.musicTimer = setInterval(function () {
        if (self.muted) return;
        const note = notes[self.bassStep % notes.length];
        self.bassStep++;
        self.tone(note, 0.32, 'triangle', 0.055);
        if (self.bassStep % 4 === 0) self.tone(note * 4, 0.18, 'sine', 0.02);
      }, 300);
    },
    stopMusic: function () { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } },
    toggleMute: function () { this.muted = !this.muted; if (this.muted) this.setEngine(0); return this.muted; }
  };
  global.PalmeraAudio = AudioSys;
})(typeof window !== 'undefined' ? window : globalThis);
