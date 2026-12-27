// Arma el sitio (dist/, una página por idioma) y el contenido de las apps (www/, una sola página).
// Todo sale de index.html y js/lang.js; la dirección pública y los anuncios, de "homepage" y "admob" en package.json.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const LANG = require('../js/lang.js'), I18N = require('../js/i18n.js');
const { homepage, admob } = require('../package.json');

const SRC = path.join(__dirname, '..');
const COPY = ['js', 'fonts', 'img', 'privacy.html'];
const LOCALE = { es: 'es_MX', en: 'en_US', zh: 'zh_CN', hi: 'hi_IN', ar: 'ar_AR', fr: 'fr_FR', bn: 'bn_IN', pt: 'pt_BR', ru: 'ru_RU', id: 'id_ID', ur: 'ur_PK', de: 'de_DE', ja: 'ja_JP' };
const codes = Object.keys(LANG), dirOf = c => c === 'es' ? '' : c + '/';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function page(html, c, app) {
  const L = LANG[c], up = c === 'es' ? './' : '../', url = homepage + dirOf(c);
  const put = (from, to) => {
    if (!from.test(html)) throw new Error('index.html ya no tiene ' + from);
    html = html.replace(from, () => to);
  };
  const meta = (key, value) => put(new RegExp(`(?<=<meta (?:name|property)="${key}" content=")[^"]*`), esc(value));
  put(/<html [^>]*>/, `<html lang="${c}" dir="${I18N.dir(c)}" data-root="${up}" data-home="${homepage}"${app ? ` data-ad-android="${admob.android.rewarded}" data-ad-ios="${admob.ios.rewarded}"` : ''}>`);
  put(/<title>[^<]*/, '<title>' + esc(L.title));
  put(/<meta name="claude:search"[^>]*>\n/, '');
  meta('description', `${L.og}. ${L.desc}`);
  meta('og:title', L.og); meta('og:description', L.desc); meta('og:locale', LOCALE[c]); meta('og:url', url);
  meta('og:image', `${homepage}img/preview-${c}.jpg`); meta('og:image:alt', L.title);
  put(/<link rel="canonical"[^>]*>/, [`<link rel="canonical" href="${url}">`,
    ...codes.map(o => `<link rel="alternate" hreflang="${o}" href="${homepage}${dirOf(o)}">`),
    `<link rel="alternate" hreflang="x-default" href="${homepage}">`].join('\n'));
  html = html.replace(/(data-t="(\w+)"[^>]*>)[^<]*/g, (m, tag, key) => tag + esc(L[key]));
  if (up !== './') html = html.replace(/((?:src|href)=")(?=js\/|fonts\/|img\/|privacy)/g, '$1' + up);
  return html;
}
const manifest = (c, up) => JSON.stringify({
  name: LANG[c].title, short_name: LANG[c].title, description: LANG[c].desc, lang: c, dir: I18N.dir(c),
  start_url: './', scope: './', display: 'standalone', background_color: '#e3107a', theme_color: '#e3107a', categories: ['games'],
  icons: [{ src: up + 'img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: up + 'img/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: up + 'img/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 1);

function build(out, { app = false } = {}) {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const skip = f => app && /preview/.test(path.basename(f));
  for (const f of COPY) fs.cpSync(path.join(SRC, f), path.join(out, f), { recursive: true, filter: s => !skip(s) });
  const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  for (const c of app ? ['es'] : codes) {
    const dir = path.join(out, dirOf(c));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(html, c, app));
    fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), manifest(c, c === 'es' ? '' : '../'));
  }
}

// Android lee el identificador de la app de package.json; a iPhone hay que escribírselo.
const withAppId = (plist, id) => plist.replace(/(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*/, '$1' + id);

module.exports = { build, withAppId };
if (require.main === module) {
  build(path.join(SRC, 'dist')); build(path.join(SRC, 'www'), { app: true });
  const plist = path.join(SRC, 'ios/App/App/Info.plist');
  fs.writeFileSync(plist, withAppId(fs.readFileSync(plist, 'utf8'), admob.ios.app));
  console.log(`dist/: ${codes.length} idiomas. www/: apps.`);
}
