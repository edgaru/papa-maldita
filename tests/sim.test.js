const test = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../js/sim.js');

// Pista: 32 casillas de 20 unidades. A velocidad normal cada casilla dura 0.2 s = 24 tics.
const at = slot => slot * 24;
const T = (type, slot) => ({ type, slot, by: 0 });
const tap = (tick, held = 8) => [tick, tick + held];

test('sin trampas, correr sin tocar nada completa la vuelta en 6.4 s', () => {
  const r = Sim.replay([], []);
  assert.equal(r.won, true);
  assert.ok(Math.abs(r.ticks - 768) <= 1, `ticks=${r.ticks}`);
});

test('el tenedor mata a quien no salta y dice qué trampa fue', () => {
  const r = Sim.replay([T('tenedor', 10)], []);
  assert.equal(r.won, false);
  assert.equal(r.deadBy, 0);
  assert.ok(Math.abs(r.ticks - at(10)) < 12);
});

test('deadBy señala la trampa que mató, no la primera de la lista', () => {
  const r = Sim.replay([T('tenedor', 20), T('tenedor', 6)], []);
  assert.equal(r.deadBy, 1);
});

test('un toque corto pasa el tenedor', () => {
  assert.equal(Sim.replay([T('tenedor', 10)], tap(at(10) - 22)).won, true);
});

test('el cuchillo exige mantener: el toque corto muere, el largo vive', () => {
  assert.equal(Sim.replay([T('cuchillo', 10)], tap(at(10) - 26, 4)).won, false);
  assert.equal(Sim.replay([T('cuchillo', 10)], tap(at(10) - 36, 60)).won, true);
});

test('la lumbre es ancha: el brinquito que pasa un tenedor no la pasa', () => {
  assert.equal(Sim.replay([T('tenedor', 10)], tap(at(10) - 16, 4)).won, true);
  assert.equal(Sim.replay([T('lumbre', 10)], tap(at(10) - 16, 4)).won, false);
  assert.equal(Sim.replay([T('lumbre', 10)], tap(at(10) - 36, 60)).won, true);
});

test('el cucharón mata al que salta y perdona al que corre', () => {
  assert.equal(Sim.replay([T('cucharon', 10)], []).won, true);
  assert.equal(Sim.replay([T('cucharon', 10)], tap(at(10) - 30, 60)).deadBy, 0);
});

test('tocar en el aire clava la papa al piso antes que caer solo', () => {
  const landing = toggles => {
    const s = Sim.newRun([]);
    let i = 0, down = false, flew = false;
    while (s.t < 400) {
      if (toggles[i] === s.t) { down = !down; i++; }
      Sim.step(s, down);
      if (s.h > 0) flew = true;
      if (flew && s.h === 0) return s.t;
    }
  };
  const normal = landing([10, 60]);
  const slam = landing([10, 44, 46, 48]);
  assert.ok(slam < normal - 15, `slam=${slam} normal=${normal}`);
});

test('un toque justo antes de aterrizar vuelve a saltar en vez de perderse', () => {
  const s = Sim.newRun([]);
  let jumps = 0, down = false, pressed = false;
  while (s.t < 300) {
    if (s.t === 10) down = true;
    if (s.t === 40) down = false;
    if (!pressed && s.t > 60 && s.h > 0 && s.h < 6) { down = true; pressed = true; }
    Sim.step(s, down);
    jumps += s.ev.filter(e => e.k === 'jump').length;
  }
  assert.equal(pressed, true);
  assert.equal(jumps, 2);
});

test('mantener apretado no hace saltar dos veces', () => {
  const s = Sim.newRun([]);
  let jumps = 0;
  while (s.t < 300) { Sim.step(s, s.t >= 10); jumps += s.ev.filter(e => e.k === 'jump').length; }
  assert.equal(jumps, 1);
});

test('la mantequilla acorta la vuelta y la miel la alarga', () => {
  assert.ok(Sim.replay([T('mantequilla', 10)], []).ticks < 768 - 30);
  assert.ok(Sim.replay([T('miel', 10)], []).ticks > 768 + 30);
});

test('saltar por encima de la miel la evita', () => {
  const r = Sim.replay([T('miel', 10)], tap(at(10) - 36, 60));
  assert.ok(Math.abs(r.ticks - 768) <= 1);
});

test('la tostadora lanza sin tocar nada y libra un tenedor pegado', () => {
  assert.equal(Sim.replay([T('tostadora', 9), T('tenedor', 11)], []).won, true);
});

test('el ratón corre hacia ti: te alcanza antes de llegar a su casilla', () => {
  const r = Sim.replay([T('raton', 20)], []);
  assert.equal(r.deadBy, 0);
  assert.ok(r.ticks < at(16), `ticks=${r.ticks}`);
});

test('cebolla y tapa estorban la vista pero no matan', () => {
  assert.equal(Sim.replay([T('cebolla', 8), T('tapa', 20)], []).won, true);
  const s = Sim.newRun([T('cebolla', 8)]);
  while (s.s < 8 * 20) Sim.step(s, false);
  assert.ok(s.tears > 0);
});

test('la misma jugada da siempre el mismo resultado', () => {
  const traps = [T('miel', 5), T('raton', 18), T('tostadora', 12), T('lumbre', 24)];
  const moves = [100, 130, 300, 310, 500, 560];
  assert.deepEqual(Sim.replay(traps, moves), Sim.replay(traps, moves));
});

test('solve encuentra una jugada que de verdad gana', () => {
  const traps = [T('tenedor', 5), T('cucharon', 8), T('cuchillo', 11), T('miel', 14),
    T('lumbre', 17), T('tostadora', 20), T('raton', 26), T('tenedor', 24)];
  const moves = Sim.solve(traps);
  assert.ok(Array.isArray(moves));
  assert.equal(Sim.replay(traps, moves).won, true);
});

test('solve devuelve null si nadie puede pasar', () => {
  assert.equal(Sim.solve([T('cucharon', 10), T('tenedor', 11), T('cucharon', 12)]), null);
});

test('solve responde rápido con el sartén casi lleno', () => {
  const ks = ['tenedor', 'miel', 'tapa', 'cucharon', 'cebolla', 'mantequilla', 'lumbre', 'tapa'];
  const traps = [];
  for (let s = 3; s < 30; s++) traps.push(T(ks[s % ks.length], s));
  const t0 = performance.now();
  Sim.solve(traps);
  assert.ok(performance.now() - t0 < 1500);
});

test('freeSlots respeta la salida, la meta y las casillas ocupadas', () => {
  const f = Sim.freeSlots([T('tenedor', 10)]);
  assert.equal(f.includes(0), false);
  assert.equal(f.includes(31), false);
  assert.equal(f.includes(10), false);
  assert.equal(f.includes(11), true);
});
