// Motor de Papa Maldita. Sin DOM y sin azar: con las mismas trampas y los mismos
// toques, el resultado es idéntico en cualquier teléfono. De eso depende que un
// enlace pueda demostrar que quien lo mandó sobrevivió (solo + - * / y comparaciones).
(function (root) {
  'use strict';

  const TPS = 120, SLOTS = 32, SLOT = 20, LAP = SLOTS * SLOT;
  const DT = 1 / TPS, SPEED = 100, GRAV = 832, JUMP = 258, CUT = 150, SLAM = -460, LAUNCH = 300;
  const BODY = 4, TALL = 12;           // medio ancho y alto de la papa
  const MOUSE = 40;                    // velocidad del ratón, en contra
  const FIRST = 3, LAST = 29;          // casillas donde se puede maldecir

  // hw: medio ancho; lo/hi: franja de altura que ocupa.
  const TRAPS = {
    tenedor:     { id: 1, lethal: true,  hw: 3,  lo: 0,  hi: 10 },
    cuchillo:    { id: 2, lethal: true,  hw: 3,  lo: 0,  hi: 24 },
    lumbre:      { id: 3, lethal: true,  hw: 12, lo: 0,  hi: 12 },
    cucharon:    { id: 4, lethal: true,  hw: 5,  lo: 16, hi: 999 },
    raton:       { id: 5, lethal: true,  hw: 5,  lo: 0,  hi: 9 },
    tostadora:   { id: 6, lethal: false, hw: 5,  lo: 0,  hi: 2 },
    mantequilla: { id: 7, lethal: false, hw: 8,  lo: 0,  hi: 1 },
    miel:        { id: 8, lethal: false, hw: 8,  lo: 0,  hi: 1 },
    cebolla:     { id: 9, lethal: false, hw: 5,  lo: 0,  hi: 10 },
    tapa:        { id: 10, lethal: false, hw: 0, lo: 0,  hi: 0 }
  };

  const wrap = x => { x = x % LAP; return x < 0 ? x + LAP : x; };
  const mouseAt = (slot, t) => wrap(slot * SLOT - MOUSE * t / TPS);

  function newRun(traps) {
    return {
      traps, t: 0, s: 0, h: 0, v: 0, down: false,
      alive: true, won: false, deadBy: -1,
      slam: false, launched: false, buf: 0,
      mul: 1, mulT: 0, tears: 0, ev: []
    };
  }

  function jump(st) {
    st.v = st.down ? JUMP : CUT;
    st.h = 0.001; st.slam = false; st.launched = false; st.buf = 0;
    st.ev.push({ k: 'jump' });
  }

  function step(st, down) {
    st.ev = [];
    if (!st.alive || st.won) return st;

    const pressed = down && !st.down, released = !down && st.down;
    st.down = down;
    if (pressed) {
      if (st.h === 0) jump(st);
      else if (st.h < 10 && st.v < 0) st.buf = 14;
      else { st.v = SLAM; st.slam = true; st.ev.push({ k: 'slam' }); }
    }
    if (released && st.h > 0 && !st.launched && st.v > CUT) st.v = CUT;

    if (st.h > 0) {
      st.v -= GRAV * DT;
      st.h += st.v * DT;
      if (st.h <= 0) {
        st.ev.push({ k: 'land', hard: st.slam });
        st.h = 0; st.v = 0; st.slam = false; st.launched = false;
        if (st.buf > 0) jump(st);
      }
    }
    if (st.buf > 0) st.buf--;
    if (st.mulT > 0 && --st.mulT === 0) st.mul = 1;
    if (st.tears > 0) st.tears--;
    st.s += SPEED * st.mul * DT;
    st.t++;

    for (let i = 0; i < st.traps.length; i++) {
      const tr = st.traps[i], d = TRAPS[tr.type];
      if (d.hw === 0) continue;
      let dist = st.s - (tr.type === 'raton' ? mouseAt(tr.slot, st.t) : tr.slot * SLOT);
      if (dist > LAP / 2) dist -= LAP; else if (dist < -LAP / 2) dist += LAP;
      if (dist >= d.hw + BODY || dist <= -d.hw - BODY) continue;
      if (st.h >= d.hi || st.h + TALL <= d.lo) continue;
      if (d.lethal) {
        st.alive = false; st.deadBy = i;
        st.ev.push({ k: 'dead', i });
        return st;
      }
      if (tr.type === 'tostadora') {
        st.v = LAUNCH; st.h = 2; st.launched = true; st.slam = false;
        st.ev.push({ k: 'toast', i });
      } else if (tr.type === 'cebolla') {
        if (!st.tears) st.ev.push({ k: 'onion', i });
        st.tears = 260;
      } else {
        const mul = tr.type === 'miel' ? 0.55 : 1.6;
        if (st.mul !== mul) st.ev.push({ k: tr.type === 'miel' ? 'honey' : 'butter', i });
        st.mul = mul; st.mulT = 90;
      }
    }

    // La meta cierra la vuelta: 1e-6 absorbe el redondeo de sumar 768 pasos.
    if (st.s >= LAP - 1e-6) { st.won = true; st.ev.push({ k: 'win' }); }
    return st;
  }

  // toggles: tics en los que el botón cambia de estado (empieza suelto).
  function replay(traps, toggles) {
    const st = newRun(traps);
    let i = 0, down = false;
    while (st.alive && !st.won && st.t < 4000) {
      while (i < toggles.length && toggles[i] <= st.t) { down = !down; i++; }
      step(st, down);
    }
    return { won: st.won, deadBy: st.deadBy, ticks: st.t };
  }

  // Busca una jugada ganadora decidiendo cada 4 tics (33 ms, ritmo humano).
  function solve(traps) {
    const D = 4, mice = traps.some(t => t.type === 'raton');
    const seen = new Set();
    const stack = [{ st: newRun(traps), from: null, tog: -1 }];
    while (stack.length) {
      const n = stack.pop();
      if (n.st.won) {
        const out = [];
        for (let p = n; p; p = p.from) if (p.tog >= 0) out.push(p.tog);
        return out.reverse();
      }
      for (const down of [true, false]) {
        const st = Object.assign({}, n.st), t0 = st.t, was = st.down;
        for (let k = 0; k < D && st.alive && !st.won; k++) step(st, down);
        if (!st.alive) continue;
        const key = [Math.round(st.s), Math.round(st.h), Math.round(st.v / 10), down ? 1 : 0,
          st.mul, st.mulT >> 2, st.launched ? 1 : 0, st.buf > 0 ? 1 : 0, mice ? st.t : 0].join();
        if (!st.won && seen.has(key)) continue;
        seen.add(key);
        stack.push({ st, from: n, tog: down !== was ? t0 : -1 });
      }
    }
    return null;
  }

  function freeSlots(traps) {
    const used = new Set(traps.map(t => t.slot)), out = [];
    for (let s = FIRST; s <= LAST; s++) if (!used.has(s)) out.push(s);
    return out;
  }

  const Sim = { TPS, SLOTS, SLOT, LAP, FIRST, LAST, TRAPS, newRun, step, replay, solve, freeSlots, mouseAt };
  if (typeof module !== 'undefined') module.exports = Sim; else root.Sim = Sim;
})(this);
