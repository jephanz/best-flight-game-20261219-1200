'use strict';
/* Procedural WebAudio: radial engine, slipstream, ash hiss, feat chimes
   and landing thuds. No audio files, everything synthesised. */
window.KP = window.KP || {};

KP.createAudioEngine = function createAudioEngine() {
  var ctx = null, master = null, engineOsc = null, engineGain = null;
  var windGain = null, muted = false;
  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    var engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter); engineFilter.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
    var noiseLen = ctx.sampleRate * 2;
    var buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    var noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    var windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    noise.start();
    return true;
  }
  function tone(freq, dur, type, vol, when) {
    if (!ensureContext()) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    var t = ctx.currentTime + (when || 0);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: function unlockAudio() { ensureContext(); },
    setMuted: function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    isMuted: function isMuted() { return muted; },
    updateEngine: function updateEngine(plane) {
      if (!ctx || !engineOsc) return;
      var rpm = 42 + plane.throttle * 88 + plane.speed * 0.12;
      engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(plane.fuel > 0 ? 0.028 + plane.throttle * 0.075 : 0.004, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.14, plane.speed / 1400 + plane.ashHere * 0.05), ctx.currentTime, 0.15);
    },
    featChime: function featChime() { tone(880, 0.16, 'sine', 0.14); tone(1318, 0.24, 'sine', 0.12, 0.09); },
    ringChime: function ringChime() { tone(660, 0.14, 'triangle', 0.16); tone(990, 0.2, 'triangle', 0.14, 0.08); },
    warningBeep: function warningBeep() { tone(196, 0.12, 'square', 0.05); },
    landingThud: function landingThud(hard) {
      tone(hard ? 62 : 88, hard ? 0.4 : 0.22, 'sine', hard ? 0.34 : 0.18);
      if (hard) tone(49, 0.55, 'triangle', 0.3, 0.03);
    },
    goatBleat: function goatBleat() {
      if (!ensureContext()) return;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      var t = ctx.currentTime;
      o.frequency.setValueAtTime(520, t);
      o.frequency.linearRampToValueAtTime(390, t + 0.28);
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32);
    },
    fanfare: function fanfare() {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.15, i * 0.13); });
    }
  };
};
