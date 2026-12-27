// Idioma activo: lo detecta, inserta datos y plurales, y traduce la página.
(function (root) {
  'use strict';
  const LANG = root.LANG || require('./lang.js');
  const RTL = ['ar', 'ur'], ALIAS = { in: 'id' };
  let cur = 'es', plural = new Intl.PluralRules(cur);

  const dir = c => RTL.includes(c) ? 'rtl' : 'ltr';
  // En árabe y urdu el nombre va aislado, para que uno latino no desordene la frase.
  const isolate = name => dir(cur) === 'rtl' ? '\u2068' + name + '\u2069' : name;
  const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => !(k in v) ? m : k === 'n' ? isolate(v[k]) : v[k]);

  const t = (key, v) => Array.isArray(LANG[cur][key]) ? LANG[cur][key] : fill(LANG[cur][key], v);
  const n = (key, count) => (LANG[cur][key][plural.select(count)] || LANG[cur][key].other).replace('#', count);
  const trap = type => LANG[cur].traps[type];
  const join = (...parts) => parts.filter(Boolean).join(LANG[cur].gap);

  function set(c) {
    if (LANG[c]) { cur = c; plural = new Intl.PluralRules(c); }
    return cur;
  }
  function detect(list, fallback = 'en') {
    for (const tag of list) {
      const c = tag.toLowerCase().split('-')[0], known = ALIAS[c] || c;
      if (LANG[known]) return known;
    }
    return fallback;
  }
  function apply(doc) {
    doc.documentElement.lang = cur; doc.documentElement.dir = dir(cur); doc.title = t('title');
    for (const e of doc.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
    for (const e of doc.querySelectorAll('[data-hint]')) e.placeholder = t(e.dataset.hint);
    for (const e of doc.querySelectorAll('[data-aria]')) e.setAttribute('aria-label', t(e.dataset.aria));
  }

  const I18N = { t, n, trap, fill, join, set, detect, dir, apply, lang: () => cur, all: () => Object.keys(LANG).map(c => [c, LANG[c].label]) };
  if (typeof module !== 'undefined') module.exports = I18N; else root.I18N = I18N;
})(typeof window === 'undefined' ? {} : window);
