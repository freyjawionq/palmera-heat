// Palmera Heat - synthesized sound, no audio files.
// Everything is built from oscillators and filtered noise at runtime:
// a low bass-line loop for the strip, an engine hum that follows speed,
// two-tone sirens, and short blips for punches, shots and pickups.
// The context is created lazily on the first user gesture; until then
// every call is a safe no-op, which also keeps headless runs silent.
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;
  var engineOsc = null;
  var engineGain = null;
  var sirenOsc = null;
  var sirenGain = null;
  var musicTimer = 0;
  var musicStep = 0;

  // A moody minor bass line, one bar of eighth notes, looping.
  var BASS_LINE = [55, 0, 55, 65.41, 0, 55, 82.41, 73.42, 49, 0, 49, 58.27, 0, 98, 87.31, 73.42];

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + seconds);
    gain.gain.setValueAtTime(volume || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, lowpass) {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    var len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    var gain = ctx.createGain();
    gain.gain.value = volume || 0.2;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t);
  }

  function startEngine() {
    if (!ensureContext() || engineOsc) return;
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  }

  function setEngine(speedRatio, driving) {
    if (!engineOsc) { if (driving) startEngine(); return; }
    var target = driving ? 0.05 + Math.abs(speedRatio) * 0.07 : 0.0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    engineOsc.frequency.setTargetAtTime(58 + Math.abs(speedRatio) * 118, ctx.currentTime, 0.08);
  }

  function stopEngine() {
    if (!engineOsc) return;
    try { engineOsc.stop(); } catch (err) { /* already stopped */ }
    engineOsc = null; engineGain = null;
  }

  function setSiren(active) {
    if (active) {
      if (!ensureContext() || sirenOsc) return;
      sirenOsc = ctx.createOscillator();
      sirenGain = ctx.createGain();
      sirenOsc.type = 'triangle';
      sirenGain.gain.value = 0.028;
      sirenOsc.connect(sirenGain); sirenGain.connect(master);
      sirenOsc.start();
    } else if (sirenOsc) {
      try { sirenOsc.stop(); } catch (err) { /* ignore */ }
      sirenOsc = null; sirenGain = null;
    }
  }

  function update(dt, state) {
    if (sirenOsc && ctx) {
      var phase = (ctx.currentTime * 1.4) % 1;
      sirenOsc.frequency.value = phase < 0.5 ? 660 : 880;
    }
    if (!state || state.mode !== 'playing' || muted) return;
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = 0.21;
      var note = BASS_LINE[musicStep % BASS_LINE.length];
      musicStep++;
      if (note) tone(note, 0.19, 'triangle', state.driving ? 0.10 : 0.07);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.03);
    return muted;
  }

  globalThis.PalmeraAudio = {
    unlock: ensureContext,
    punch: function () { noiseBurst(0.08, 0.22, 700); tone(120, 0.07, 'sine', 0.18, 55); },
    swing: function () { noiseBurst(0.05, 0.07, 2400); },
    shot: function () { noiseBurst(0.13, 0.3, 3200); tone(190, 0.09, 'square', 0.14, 60); },
    dryFire: function () { tone(880, 0.04, 'square', 0.06); },
    pickup: function () { tone(660, 0.09, 'sine', 0.14); setTimeout(function () { tone(990, 0.12, 'sine', 0.14); }, 70); },
    cash: function () { tone(523, 0.08, 'sine', 0.13); setTimeout(function () { tone(784, 0.14, 'sine', 0.13); }, 80); },
    crash: function () { noiseBurst(0.2, 0.3, 900); tone(84, 0.18, 'sine', 0.2, 40); },
    door: function () { tone(240, 0.06, 'square', 0.08, 170); },
    horn: function () { tone(392, 0.22, 'square', 0.12); tone(330, 0.22, 'square', 0.1); },
    hurt: function () { tone(150, 0.12, 'sawtooth', 0.13, 80); },
    objective: function () { tone(440, 0.1, 'sine', 0.12); setTimeout(function () { tone(587, 0.16, 'sine', 0.12); }, 95); },
    setEngine: setEngine,
    stopEngine: stopEngine,
    setSiren: setSiren,
    update: update,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
  globalThis.SND = globalThis.PalmeraAudio;
})();
