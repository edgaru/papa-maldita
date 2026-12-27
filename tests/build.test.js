const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { build, withAppId } = require('../tools/build.js');
const LANG = require('../js/lang.js');
const { homepage } = require('../package.json');

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'papa-'));
build(out);
test.after(() => fs.rmSync(out, { recursive: true, force: true }));

const dirOf = c => c === 'es' ? '' : c + '/';
const page = c => fs.readFileSync(path.join(out, dirOf(c), 'index.html'), 'utf8');

test('cada idioma tiene su página, con título, vista previa y dirección propias', () => {
  for (const c of Object.keys(LANG)) {
    const h = page(c), url = homepage + dirOf(c);
    assert.match(h, new RegExp(`<html lang="${c}"[^>]* dir="${c === 'ar' || c === 'ur' ? 'rtl' : 'ltr'}"`), c);
    assert.ok(h.includes(`<title>${LANG[c].title}</title>`), c);
    assert.ok(h.includes(`<meta property="og:title" content="${LANG[c].og}">`), c);
    assert.ok(h.includes(`<meta property="og:description" content="${LANG[c].desc}">`), c);
    assert.ok(h.includes(`<meta property="og:url" content="${url}">`), c);
    assert.ok(h.includes(`<link rel="canonical" href="${url}">`), c);
    assert.ok(h.includes(`data-t="play">${LANG[c].play}</button>`), c);
    for (const o of Object.keys(LANG)) assert.ok(h.includes(`hreflang="${o}" href="${homepage}${dirOf(o)}"`), `${c}→${o}`);
  }
});

test('todo archivo que pide cada página y cada manifiesto existe', () => {
  for (const c of Object.keys(LANG)) {
    const base = path.join(out, dirOf(c)), h = page(c);
    const refs = [...h.matchAll(/(?:src|href)="([^":#]+)"/g)].map(m => m[1]);
    assert.ok(refs.length > 10, c);
    const icons = JSON.parse(fs.readFileSync(path.join(base, 'manifest.webmanifest'), 'utf8')).icons.map(i => i.src);
    for (const r of [...refs, ...icons]) assert.ok(fs.existsSync(path.join(base, r)), `${c}: ${r}`);
  }
  const css = fs.readFileSync(path.join(out, 'fonts/fonts.css'), 'utf8');
  for (const [, f] of css.matchAll(/url\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(out, 'fonts', f)), f);
});

test('el sitio no pide nada a otros servidores', () => {
  const own = new URL(homepage).origin;
  for (const c of Object.keys(LANG)) {
    for (const [, u] of page(c).matchAll(/<(?!a )[^>]*(?:src|href)="(https?:[^"]+)"/g)) assert.equal(new URL(u).origin, own, u);
  }
});

test('el enlace a Google Play lleva a esta app, en el idioma de la página, y empieza oculto', () => {
  const { appId } = require('../capacitor.config.json');
  for (const c of Object.keys(LANG)) {
    const links = [...page(c).matchAll(/<a ([^>]*play\.google\.com[^>]*)>([^<]*)<\/a>/g)];
    assert.equal(links.length, 2, c);
    for (const [, attrs, text] of links) {
      const u = new URL(attrs.match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&'));
      assert.equal(u.searchParams.get('id'), appId, c);
      assert.match(u.searchParams.get('referrer'), /^utm_source=web&utm_medium=\w+$/, c);
      assert.match(attrs, / hidden\b/, c);
      assert.equal(text, LANG[c].store, c);
      assert.ok(text.includes('Google Play'), c);
    }
  }
});

test('nombre y descripción caben en Google Play y App Store', () => {
  for (const c of Object.keys(LANG)) {
    assert.ok([...LANG[c].title].length <= 30, c);
    assert.ok([...LANG[c].desc].length <= 80, `${c}: ${[...LANG[c].desc].length}`);
  }
});

test('la fuente del título cubre el alfabeto latino, y Rubik el cirílico y el árabe', () => {
  const faces = [...fs.readFileSync(path.join(out, 'fonts/fonts.css'), 'utf8').matchAll(/font-family:(\w+).*?unicode-range:([^}]+)/g)];
  const covers = (family, ch) => faces.some(([, f, r]) => f === family && r.split(',').some(x => {
    const [a, b = a] = x.trim().slice(2).split('-').map(h => parseInt(h, 16));
    return ch.codePointAt(0) >= a && ch.codePointAt(0) <= b;
  }));
  for (const c of ['es', 'en', 'fr', 'pt', 'id', 'de']) for (const ch of LANG[c].title + LANG[c].play + 'ÁÉÍÓÚÑ¿¡œßçã') assert.ok(covers('Knewave', ch), `${c}: ${ch}`);
  for (const ch of LANG.ru.title + LANG.ar.title + LANG.es.intro) assert.ok(covers('Rubik', ch), ch);
});

test('las apps se llaman igual que el juego en cada idioma', () => {
  const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const ios = JSON.parse(read('ios/App/App/InfoPlist.xcstrings')).strings.CFBundleDisplayName.localizations;
  for (const c of Object.keys(LANG)) {
    assert.ok(read(`android/app/src/main/res/values-${c === 'id' ? 'in' : c}/strings.xml`).includes(`name="app_name">${LANG[c].title}<`), c);
    assert.equal(ios[{ zh: 'zh-Hans', pt: 'pt-BR' }[c] || c].stringUnit.value, LANG[c].title);
  }
});

test('los identificadores de anuncios van en las apps y no en la web', () => {
  const { admob } = require('../package.json'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'papa-app-'));
  try {
    build(dir, { app: true });
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    for (const os of ['android', 'ios']) {
      assert.match(admob[os].app, /^ca-app-pub-\d{16}~\d{10}$/); assert.match(admob[os].rewarded, /^ca-app-pub-\d{16}\/\d{10}$/);
      assert.ok(html.includes(`data-ad-${os}="${admob[os].rewarded}"`), os);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  for (const c of Object.keys(LANG)) assert.ok(!page(c).includes('ca-app-pub'), c);
});

test('el identificador de la app llega al proyecto de iPhone', () => {
  const plist = fs.readFileSync(path.join(__dirname, '..', 'ios/App/App/Info.plist'), 'utf8');
  const other = withAppId(plist, 'ca-app-pub-1111111111111111~2222222222');
  assert.match(other, /<key>GADApplicationIdentifier<\/key>\s*<string>ca-app-pub-1111111111111111~2222222222<\/string>/);
  assert.equal(withAppId(other, plist.match(/ca-app-pub-[\d~]+/)[0]), plist);
});
