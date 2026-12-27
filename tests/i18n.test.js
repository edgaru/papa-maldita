const test = require('node:test');
const assert = require('node:assert/strict');
const I18N = require('../js/i18n.js');
const Rules = require('../js/rules.js');
const LANG = require('../js/lang.js');

const codes = Object.keys(LANG);
const holes = s => [...new Set(String(s).match(/\{\w+\}/g) || [])].sort().join();
const isPlural = v => v && typeof v === 'object' && !Array.isArray(v) && 'other' in v;

test('están las 13 lenguas con más hablantes', () => {
  assert.deepEqual([...codes].sort(), ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'id', 'ja', 'pt', 'ru', 'ur', 'zh']);
});

test('ningún idioma deja textos sin traducir ni pierde un dato como {n} o {times}', () => {
  for (const c of codes) {
    assert.deepEqual(Object.keys(LANG[c]).sort(), Object.keys(LANG.es).sort(), c);
    for (const k of Object.keys(LANG.es)) {
      const a = LANG.es[k], b = LANG[c][k];
      if (k === 'traps') {
        for (const t of Object.keys(a)) {
          assert.equal(b[t].length, a[t].length, `${c}.${t}`);
          a[t].forEach((s, i) => { assert.ok(b[t][i], `${c}.${t}[${i}]`); assert.equal(holes(b[t][i]), holes(s), `${c}.${t}[${i}]`); });
        }
      } else if (Array.isArray(a)) a.forEach((s, i) => assert.equal(holes(b[i]), holes(s), `${c}.${k}[${i}]`));
      else if (!isPlural(a) && k !== 'gap') { assert.ok(b, `${c}.${k}`); assert.equal(holes(b), holes(a), `${c}.${k}`); }
    }
  }
});

test('cada idioma tiene la forma plural que su gramática pide', () => {
  for (const c of codes) {
    const rule = new Intl.PluralRules(c);
    for (const k of Object.keys(LANG.es).filter(k => isPlural(LANG.es[k]))) {
      for (let n = 0; n <= 120; n++) {
        const cat = rule.select(n);
        if (cat === 'zero') continue;                 // el juego nunca muestra cero
        assert.ok(LANG[c][k][cat], `${c}.${k} sin forma "${cat}" (n=${n})`);
      }
    }
  }
});

test('los plurales eslavos y árabes salen bien', () => {
  I18N.set('ru');
  assert.deepEqual([1, 3, 5, 21].map(n => I18N.n('eyes', n)), ['1 глаз', '3 глаза', '5 глаз', '21 глаз']);
  I18N.set('ar');
  assert.equal(I18N.n('eyes', 2), 'عينان');
  assert.equal(I18N.n('eyes', 5), '5 عيون');
  I18N.set('es');
  assert.equal(I18N.n('eyes', 1), '1 ojo');
});

test('detecta el idioma del teléfono y cae en inglés si no lo tiene', () => {
  assert.equal(I18N.detect(['pt-BR', 'en']), 'pt');
  assert.equal(I18N.detect(['zh-Hant-TW']), 'zh');
  assert.equal(I18N.detect(['in-ID']), 'id');          // código antiguo que aún usa Android
  assert.equal(I18N.detect(['sv-SE', 'fr-CA']), 'fr');
  assert.equal(I18N.detect(['sv-SE']), 'en');
  assert.equal(I18N.detect([]), 'en');
});

test('árabe y urdu van de derecha a izquierda, el resto no', () => {
  assert.deepEqual(codes.filter(c => I18N.dir(c) === 'rtl').sort(), ['ar', 'ur']);
});

test('un nombre con símbolos raros se inserta tal cual', () => {
  I18N.set('es');
  assert.equal(I18N.t('got', { n: '$& {n} $1' }), '$& {n} $1 te pasó la papa maldita');
});

test('la bruja se traduce y los jugadores conservan su nombre', () => {
  const cooks = [{ name: 'La Bruja' }, { name: 'Ana' }];
  I18N.set('en');
  assert.equal(Rules.cookName(cooks, 0), 'The Witch');
  assert.equal(Rules.cookName(cooks, 1), 'Ana');
  assert.equal(Rules.deathLine({ kill: { type: 'tenedor', by: 1 }, assist: { type: 'miel', by: 0 }, cooks, me: 2 }),
    'Ana’s fork skewered you. The Witch’s honey helped.');
  I18N.set('zh');
  assert.ok(!Rules.deathLine({ kill: { type: 'tenedor', by: 1 }, assist: { type: 'miel', by: 0 }, cooks, me: 2 }).includes(' '));
  I18N.set('es');
});

test('los mensajes de todos los idiomas llevan ojos, muertes y culpable', () => {
  for (const c of codes) {
    I18N.set(c);
    assert.match(Rules.passText({ eyes: 7, deaths: 4 }), /7.*4/s, c);
    assert.match(Rules.quitText({ cooks: [{ name: 'x' }, { name: 'Ana' }, { name: 'Beto' }], deaths: 9, killers: { 1: 6 } }), /Beto/, c);
    assert.match(Rules.quitText({ cooks: [{ name: 'x' }, { name: 'Ana' }, { name: 'Beto' }], deaths: 9, killers: { 1: 6 } }), /Ana/, c);
  }
  I18N.set('es');
});
