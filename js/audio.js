// Cumbia rebajada y golpes de cocina, todo sintetizado: no hay archivos de sonido.
// El compás es la rejilla del sartén: una casilla = una corchea = 0.2 s.
(function (root) {
  'use strict';
  const STEP = 0.2, LOOK = 0.18;
  let ac, out, music, bend, hiss, timer, next = 0, n = 0, level = 0, muted = false, held = false;
  try { muted = localStorage.getItem('papa.mute') === '1'; } catch (e) { /* sin almacenamiento */ }

  function start() {
    if (ac) { if (ac.state === 'suspended' && !held) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.8;
    const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.5; music.connect(out);
    bend = ac.createConstantSource(); bend.offset.value = 0; bend.start();
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + 0.05;
    timer = setInterval(pump, 50);
  }

  function tone(type, f0, f1, dur, vol, when, dest) {
    if (!ac) return;
    const t = when || ac.currentTime, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (dest === music) bend.connect(o.detune);
    o.connect(a); a.connect(dest || out); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(freq, q, dur, vol, when, dest, type) {
    if (!ac) return;
    const t = when || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
    s.buffer = hiss; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(a); a.connect(dest || out); s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  // La menor con quinta bemol: dos compases de ocho corcheas.
  const BASS = [110, 0, 0, 164.8, 110, 0, 0, 164.8, 146.8, 0, 0, 220, 155.6, 0, 164.8, 0];
  const LEAD = [440, 0, 523.3, 0, 659.3, 622.3, 659.3, 0, 587.3, 0, 523.3, 0, 493.9, 415.3, 440, 0];
  function pump() {
    if (ac.state !== 'running') return;
    if (next < ac.currentTime - 0.5) next = ac.currentTime + 0.02;     // pestaña dormida
    while (next < ac.currentTime + LOOK) {
      const i = n % 16;
      if (i % 2 === 0) noise(4300, 1.6, 0.13, 0.2, next, music);        // güiro: largo, corto-corto
      if (i % 4 === 2 || i % 4 === 3) noise(5600, 2, 0.05, 0.16, next, music);
      if (BASS[i]) tone('triangle', BASS[i] / 2, BASS[i] / 2, 0.32, 0.55, next, music);
      if (level > 0 && i % 4 === 0) { tone('sine', 130, 45, 0.14, 0.7, next, music); }
      if (level > 0 && i % 4 === 2) { tone('square', 808, 800, 0.05, 0.05, next, music); }
      if (level > 1 && LEAD[i]) { tone('sawtooth', LEAD[i], LEAD[i], 0.17, 0.07, next, music); tone('square', LEAD[i] * 1.006, LEAD[i], 0.17, 0.045, next, music); }
      if (level > 2 && i % 2 === 1) tone('triangle', 1318 - (i % 3) * 210, 1200, 0.06, 0.05, next, music);
      next += STEP; n++;
    }
  }

  const S = {
    jump() { tone('square', 300, 640, 0.11, 0.09); },
    slam() { tone('sine', 420, 90, 0.1, 0.28); },
    land(hard) { hard ? (tone('sine', 120, 40, 0.13, 0.5), noise(600, 0.8, 0.07, 0.25)) : noise(900, 1, 0.03, 0.08); },
    toast() { tone('square', 180, 900, 0.2, 0.12); tone('sine', 1760, 1760, 0.35, 0.12); },
    butter() { tone('sine', 500, 1500, 0.28, 0.16); },
    honey() { tone('sine', 260, 90, 0.35, 0.3); },
    onion() { tone('triangle', 900, 420, 0.4, 0.14); },
    pick() { tone('square', 520, 780, 0.06, 0.07); },
    tick() { noise(2600, 4, 0.03, 0.2); },
    no() { tone('square', 150, 110, 0.2, 0.12); },
    eye() { tone('sine', 160, 900, 0.13, 0.35); noise(1400, 3, 0.09, 0.3); tone('triangle', 233, 220, 0.6, 0.12); },
    win() { [659, 880, 1109, 1319].forEach((f, i) => tone('triangle', f, f, 0.4, 0.2, ac && ac.currentTime + i * 0.07)); },
    dead(kind) {
      if (!ac) return;
      if (kind === 'cuchillo') { tone('sawtooth', 2400, 500, 0.12, 0.14); noise(3000, 0.7, 0.18, 0.5); }
      else if (kind === 'lumbre') noise(2200, 0.5, 0.9, 0.5, 0, 0, 'highpass');
      else if (kind === 'cucharon') { tone('sine', 660, 620, 0.5, 0.25); noise(320, 0.7, 0.25, 0.8); }
      else noise(700, 0.7, 0.22, 0.7);
      for (let i = 0; i < 5; i++) tone('sawtooth', 210 - i * 14, 120 - i * 8, 0.13, 0.13, ac.currentTime + 0.32 + i * 0.16);   // risa
      const t = ac.currentTime;                                         // la cumbia se rebaja hasta morir
      bend.offset.cancelScheduledValues(t); bend.offset.setValueAtTime(0, t); bend.offset.linearRampToValueAtTime(-2600, t + 0.55);
      music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(music.gain.value, t); music.gain.linearRampToValueAtTime(0.0001, t + 0.6);
    }
  };
  function groove(l, fromTop) {
    level = l;
    if (!ac) return;
    const t = ac.currentTime;
    bend.offset.cancelScheduledValues(t); bend.offset.setValueAtTime(0, t);
    music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(l ? 0.62 : 0.3, t);
    if (fromTop) { next = t + 0.01; n = 0; }
  }
  function toggle() {
    muted = !muted;
    try { localStorage.setItem('papa.mute', muted ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
    if (out) out.gain.value = muted ? 0 : 0.8;
    return muted;
  }
  const play = (k, a) => { if (ac && !muted) S[k](a); };
  const wake = () => { if (ac) document.hidden || held ? ac.suspend() : ac.resume(); };
  // Silencio mientras corre un anuncio: en Android la página sigue «visible» debajo.
  function hold(on) { held = on; wake(); }
  document.addEventListener('visibilitychange', wake);
  root.Sound = { start, play, groove, toggle, hold, isMuted: () => muted };
})(window);
