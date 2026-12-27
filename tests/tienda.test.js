const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LANG = require('../js/lang.js');
const ficha = fs.readFileSync(path.join(__dirname, '../tienda/ficha.md'), 'utf8').replace(/\r\n/g, '\n');
const STORE = require('../tienda/google-play.json');

const NAMES = { es: 'español', en: 'inglés', zh: 'chino', hi: 'hindi', ar: 'árabe', fr: 'francés', bn: 'bengalí', pt: 'portugués', ru: 'ruso', id: 'indonesio', ur: 'urdu', de: 'alemán', ja: 'japonés' };

test('el título de Google Play conserva el nombre del juego, dice qué es y cabe en 30', () => {
  assert.deepEqual(Object.keys(STORE).sort(), Object.keys(LANG).sort());
  for (const c of Object.keys(LANG)) {
    const { title } = STORE[c];
    assert.ok(title.startsWith(LANG[c].title), c);
    assert.ok(title.length >= LANG[c].title.length + 4, `${c}: solo trae el nombre`);
    assert.ok(title.length <= 30, `${c}: ${title.length}`);
  }
});

test('la descripción corta cabe en 80 y no promete nada que Google prohíba', () => {
  for (const c of Object.keys(LANG)) {
    const { title, short } = STORE[c];
    assert.ok(short.length > 15 && short.length <= 80, `${c}: ${short.length}`);
    assert.doesNotMatch(title + short, /gratis|free|best|mejor|#1|n\.º 1|top|!!|\p{Extended_Pictographic}/iu, c);
  }
});

test('cada idioma tiene su descripción completa y cabe en 4000', () => {
  for (const c of Object.keys(LANG)) {
    const body = ficha.split(`## Descripción completa (${NAMES[c]})\n`)[1]?.split('\n## ')[0].trim();
    assert.ok(body && body.length > 300 && body.length <= 4000, c);
    assert.equal((body.match(/^• /gm) || []).length, 7, c);
  }
});
