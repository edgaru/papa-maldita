const test = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../js/sim.js');
const Codec = require('../js/codec.js');

const chain = () => {
  const traps = [
    { type: 'tenedor', slot: 9, by: 0 }, { type: 'lumbre', slot: 20, by: 0 },
    { type: 'miel', slot: 14, by: 1 }, { type: 'raton', slot: 27, by: 2 }];
  return {
    cooks: [{ name: 'La Bruja', deaths: 0 }, { name: 'Ñoño 🥔', deaths: 4 }, { name: 'Beto', deaths: 312 }],
    traps, proof: Sim.solve(traps)
  };
};

test('una papa sobrevive el viaje de ida y vuelta por el enlace', () => {
  assert.deepEqual(Codec.decode(Codec.encode(chain())), chain());
});

test('el código solo usa letras y números, para que ningún chat corte el enlace', () => {
  assert.match(Codec.encode(chain()), /^[0-9A-Za-z]+$/);
});

test('una cadena de 20 personas cabe en un enlace de menos de 700 caracteres', () => {
  const c = { cooks: [], traps: [], proof: [] };
  for (let i = 0; i < 20; i++) {
    c.cooks.push({ name: 'Maximilia' + i, deaths: 99 });
    c.traps.push({ type: 'cebolla', slot: 3 + i, by: i });
  }
  for (let i = 0; i < 40; i++) c.proof.push(200 + i * 14);
  c.proof = [];
  assert.ok(Codec.encode(c).length < 700);
});

test('cambiar un carácter del código lo invalida', () => {
  const s = Codec.encode(chain());
  const i = s.length >> 1;
  const bad = s.slice(0, i) + (s[i] === 'a' ? 'b' : 'a') + s.slice(i + 1);
  assert.equal(Codec.decode(bad), null);
});

test('rechaza una papa cuyo autor no sobrevivió', () => {
  const c = chain();
  c.proof = [];
  assert.equal(Codec.decode(Codec.encode(c)), null);
});

test('rechaza trampas encimadas, fuera del sartén o sin dueño', () => {
  const base = { cooks: [{ name: 'A', deaths: 0 }], proof: [] };
  const C = traps => Codec.decode(Codec.encode({ ...base, traps }));
  const c = slot => ({ type: 'cebolla', slot, by: 0 });
  assert.notEqual(C([c(5), c(6)]), null);
  assert.equal(C([c(5), c(5)]), null);
  assert.equal(C([c(31)]), null);
  assert.equal(C([{ ...c(5), by: 3 }]), null);
});

test('basura, vacío y textos largos devuelven null sin tronar', () => {
  for (const s of ['', 'hola', '!!!', '0', 'z'.repeat(5000), null, undefined]) assert.equal(Codec.decode(s), null);
});

test('find saca el código de un mensaje de chat pegado completo', () => {
  const code = Codec.encode(chain());
  const msg = `Te paso la papa maldita, ya tiene 4 ojos.\nhttps://papa.example/juego/#${code}\n¿La aguantas?`;
  assert.equal(Codec.find(msg), code);
  assert.equal(Codec.find('  ' + code + '\n'), code);
  assert.equal(Codec.find('una frase cualquiera sin papa'), null);
});

test('cleanName recorta, quita saltos de línea y no parte un emoji', () => {
  assert.equal(Codec.cleanName('  Ana\n\tMaría  '), 'Ana María');
  assert.equal(Codec.cleanName('🥔🥔🥔🥔🥔🥔🥔🥔🥔🥔🥔🥔🥔🥔'), '🥔'.repeat(12));
  assert.equal(Codec.cleanName('   '), '');
});
