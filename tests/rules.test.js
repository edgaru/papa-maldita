const test = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../js/sim.js');
const Rules = require('../js/rules.js');

const seq = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const T = (type, slot, by = 0) => ({ type, slot, by });

test('una papa nueva trae dos ojos de La Bruja y siempre se puede pasar', () => {
  for (let i = 1; i <= 200; i++) {
    const c = Rules.newChain(seq(i * 7919));
    assert.equal(c.traps.length, 2);
    assert.equal(c.cooks[0].name, 'La Bruja');
    assert.ok(Sim.solve(c.traps), JSON.stringify(c.traps));
  }
});

test('se reparten tres maldiciones distintas y al menos una mata', () => {
  for (let i = 1; i <= 300; i++) {
    const d = Rules.deal([T('tenedor', 5)], seq(i * 104729));
    assert.equal(new Set(d).size, 3);
    assert.ok(d.some(k => Sim.TRAPS[k].lethal), d.join());
  }
});

test('no se reparte una tercera tapa, cebolla ni ratón', () => {
  const full = [T('tapa', 5), T('tapa', 12), T('cebolla', 7), T('cebolla', 9), T('raton', 20), T('raton', 25)];
  for (let i = 1; i <= 300; i++) {
    const d = Rules.deal(full, seq(i * 7717));
    assert.ok(!d.includes('tapa') && !d.includes('cebolla') && !d.includes('raton'), d.join());
  }
});

test('la muerte lleva el nombre de quien puso la trampa', () => {
  const cooks = [{ name: 'La Bruja' }, { name: 'Ana' }, { name: 'Yo' }];
  assert.equal(Rules.deathLine({ kill: T('tenedor', 5, 1), cooks, me: 2 }), 'Te ensartó el tenedor de Ana.');
  assert.equal(Rules.deathLine({ kill: T('tenedor', 5, 2), cooks, me: 2 }), 'Te ensartaste en tu propio tenedor.');
});

test('si otra trampa ayudó a matarte, también se le reconoce', () => {
  const cooks = [{ name: 'La Bruja' }, { name: 'Ana' }, { name: 'Beto' }];
  assert.equal(Rules.deathLine({ kill: T('lumbre', 9, 1), assist: T('miel', 8, 2), cooks, me: 3 }),
    'Papa asada, receta de Ana. Ayudó la miel de Beto.');
});

test('cada cinco ojos se recupera una vida, sin pasar de tres', () => {
  assert.equal(Rules.livesAfter(5, 1), 2);
  assert.equal(Rules.livesAfter(10, 3), 3);
  assert.equal(Rules.livesAfter(6, 1), 1);
});

test('el mensaje para pasarla concuerda en número', () => {
  assert.match(Rules.passText({ eyes: 3, deaths: 0 }), /3 ojos.*a la primera/s);
  assert.match(Rules.passText({ eyes: 7, deaths: 1 }), /7 ojos.*me mató 1 vez\b/s);
  assert.match(Rules.passText({ eyes: 7, deaths: 4 }), /me mató 4 veces/);
});

test('el mensaje de rendición culpa al que más veces te mató', () => {
  const cooks = [{ name: 'La Bruja' }, { name: 'Ana' }, { name: 'Beto' }];
  const s = Rules.quitText({ cooks, deaths: 9, killers: { 0: 2, 1: 6, 2: 1 } });
  assert.match(s, /papa maldita de Beto/);
  assert.match(s, /me mató 9 veces/);
  assert.match(s, /6.*Ana/);
});

test('morir en tu trampa no necesita tu nombre, porque aún no la has firmado', () => {
  const cooks = [{ name: 'La Bruja' }];
  assert.equal(Rules.deathLine({ kill: T('raton', 5, 1), assist: T('miel', 3, 1), cooks, me: 1 }), 'Te cenó tu propio ratón. Ayudó la miel que pusiste tú.');
});
