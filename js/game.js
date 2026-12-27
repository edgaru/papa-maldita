// Pantallas, entrada y ciclo de juego.
(function () {
  'use strict';
  const $ = id => document.getElementById(id), { t, n: many } = I18N;
  const DT = 1 / Sim.TPS, ME_LIMIT = 28;
  const store = {
    get(k) { try { return localStorage.getItem('papa.' + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('papa.' + k, v); } catch (e) { /* sin almacenamiento */ } }
  };

  let state = 'title', since = 0, now = 0;
  let G = null;                       // partida: { mode, chain, me, lives, deaths, killers, here, done, good, code, bye }
  let st = Sim.newRun([]), moves = [], acc = 0, down = false, assist = null;
  let ghost = null, corpse = null, place = null, hand = [], sending = null, demo = null;
  const boss = { eyes: [], mood: 'grin', focus: -1 };
  const edges = [], fingers = new Set();

  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const page = document.documentElement;
  const ads = Ads.create(native ? { cap: Capacitor, adId: page.dataset[Capacitor.getPlatform() === 'ios' ? 'adIos' : 'adAndroid'] } : {});

  // ---------- pantallas ----------
  function show(s) {
    state = s; since = now; document.body.dataset.s = s;
    for (const el of $('panel').children) el.hidden = el.id !== s;
    const lobby = ['title', 'paste', 'got', 'rotten'].includes(s);
    $('logo').hidden = !lobby; $('hud').hidden = lobby;
    $('panel').scrollTop = 0;
    if (!lobby) hud();
  }
  const SPUD = '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="16" rx="11" ry="13" fill="#e9ab42" stroke="#1c1016" stroke-width="2.5"/><circle cx="12.5" cy="13" r="2" fill="#1c1016"/><circle cx="20" cy="13" r="2" fill="#1c1016"/></svg>';
  function hud() {
    $('eyes').textContent = many('eyes', G.chain.traps.length);
    $('lives').hidden = G.mode !== 'solo';
    $('lives').innerHTML = Array.from({ length: Rules.LIVES }, () => SPUD).join('');
    [...$('lives').children].forEach((e, i) => e.classList.toggle('off', i >= G.lives));
    $('lives').setAttribute('aria-label', many('lives', G.lives));
  }
  function drawMute() {
    $('mute').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/>' +
      (Sound.isMuted() ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/>') + '</svg>';
    $('mute').setAttribute('aria-pressed', Sound.isMuted());
  }
  function listCooks() {
    $('chain').replaceChildren(...G.chain.cooks.map((c, i) => {
      const li = document.createElement('li'), dot = document.createElement('i');
      dot.style.background = Render.cookColor(i);
      const n = Rules.cookName(G.chain.cooks, i);
      li.append(dot, i && c.deaths ? t('cook', { n, times: many('times', c.deaths) }) : n);
      return li;
    }));
  }
  function setBoss(traps, instant) {
    boss.eyes.length = Math.min(boss.eyes.length, traps.length);
    traps.forEach((t, i) => {
      if (!boss.eyes[i]) boss.eyes[i] = { open: instant ? 1 : 0, pop: instant ? 1 : 0, by: t.by };
      boss.eyes[i].by = t.by;
    });
  }

  // ---------- partidas ----------
  function game(mode, chain, code) {
    G = { mode, chain, me: chain.cooks.length, lives: Rules.LIVES, deaths: 0, killers: {}, here: 0, done: 0, good: null, code };
    boss.eyes = []; boss.mood = 'grin'; Render.clear();
  }
  function newSolo() {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* marco restringido */ }
    game('solo', Rules.newChain(Math.random)); demo = null;
    ready(); ads.prepare();
  }
  function receive(code) {
    const chain = Codec.decode(code);
    demo = null;
    if (!chain) { boss.eyes = []; G = null; startDemo(); show('rotten'); return; }
    game('link', chain, code); setBoss(chain.traps, true);
    st = Sim.newRun(chain.traps);
    $('gotTitle').textContent = t('got', { n: sender() });
    listCooks(); show('got');
  }
  const sender = () => Rules.cookName(G.chain.cooks, G.chain.cooks.length - 1);
  const mine = () => G.chain.traps.some(t => t.by === G.me);
  const proven = () => !!G.chain.proof;

  function reset() {
    st = Sim.newRun(G.chain.traps); moves = []; acc = 0; down = false; edges.length = 0;
    corpse = null; assist = null; ghost = null; boss.mood = 'grin'; boss.focus = -1;
  }
  function ready() {
    reset(); place = null;
    growEyes();
    const n = G.chain.traps.length;
    $('readyTip').textContent = G.mode === 'link' && !mine() ? t('tipLink', { n: sender() })
      : t(n === 2 ? 'tip2' : n === 3 ? 'tip3' : 'tipMore');
    Sound.groove(0);
    show('ready');
  }
  function growEyes() {
    const before = boss.eyes.length;
    setBoss(G.chain.traps, false);
    if (boss.eyes.length > before) Sound.play('eye');
  }
  function run() {
    reset();
    const n = G.chain.traps.length;
    if (G.mode === 'link' && proven() && !mine() && G.here >= 3) {
      ghost = { st: Sim.newRun(G.chain.traps), i: 0, down: false };
      $('runTip').textContent = t('ghost', { n: sender() });
    } else $('runTip').textContent = t(n < 5 ? 'how' : 'watch');
    Sound.groove(n > 8 ? 3 : n > 3 ? 2 : 1, true);
    show('run');
  }

  function die() {
    const kill = G.chain.traps[st.deadBy];
    G.deaths++; G.here++; G.killers[kill.by] = (G.killers[kill.by] || 0) + 1;
    if (G.mode === 'solo') G.lives--;
    const lid = G.chain.traps.find(t => t.type === 'tapa' && Math.abs(t.slot - kill.slot) <= 2 && kill.type !== 'raton');
    const help = assist && st.t - assist.t < 150 ? assist.trap : lid || null;
    const line = Rules.deathLine({ kill, assist: help, cooks: G.chain.cooks, me: G.me });
    corpse = { kind: kill.type, t: 0 };
    boss.mood = 'laugh'; boss.focus = st.deadBy;
    const p = Render.pointAt(st.s, st.h + 8);
    if (kill.type === 'cuchillo') Render.burst('fry', p.x, p.y, 9);
    else if (kill.type === 'lumbre') { Render.burst('smoke', p.x, p.y, 9); Render.burst('spark', p.x, p.y, 10); }
    else Render.burst(kill.type === 'cucharon' ? 'mash' : 'crumb', p.x, p.y, 12);
    Render.shake(1); Sound.play('dead', kill.type);
    try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* no disponible */ }
    if (G.mode === 'solo' && G.lives <= 0) { over(line); return; }
    $('deadLine').textContent = line;
    $('deadTip').textContent = I18N.join(G.mode === 'solo' ? many('left', G.lives) : many('deaths', G.deaths), t('cont'));
    $('undo').hidden = !(G.mode === 'link' && mine() && !proven());
    $('quit').hidden = !(G.mode === 'link' && !mine() && G.deaths >= 5);
    $('deadRow').hidden = $('undo').hidden && $('quit').hidden;
    show('dead');
  }
  function win() {
    const n = G.chain.traps.length;
    G.chain.proof = moves.slice(); G.here = 0; G.done = n;
    boss.mood = 'angry'; boss.focus = -1; Sound.play('win'); Render.shake(0.4);
    let tip = t('wonTip');
    if (G.mode === 'solo') {
      const l = Rules.livesAfter(n, G.lives);
      if (l > G.lives) tip = t('lifeBack');
      G.lives = l;
      if (n > +(store.get('best') || 0)) { store.set('best', n); if (n > 4) tip = t('best', { eyes: many('eyes', n) }); }
    }
    if (mine()) G.good = snapshot();
    $('wonTip').textContent = tip;
    show('won');
  }
  const snapshot = () => ({ cooks: G.chain.cooks.map(c => ({ ...c })), traps: G.chain.traps.map(t => ({ ...t })), proof: G.chain.proof.slice(), deaths: G.deaths });

  function deal(keep) {
    st = Sim.newRun([]); boss.mood = 'grin'; Sound.groove(0);
    const full = G.chain.traps.length >= Math.min(ME_LIMIT, Sim.LAST - Sim.FIRST + 1) - 1;
    if (!keep) hand = Rules.deal(G.chain.traps, Math.random);
    $('dealTitle').textContent = t(full ? 'full' : mine() ? 'another' : 'choose');
    $('hand').hidden = full;
    $('hand').replaceChildren(...hand.map(k => {
      const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('b');
      b.type = 'button'; const [name, tip] = I18N.trap(k); n.textContent = name; b.append(c, n, tip);
      Render.icon(c, k, 62); b.onclick = () => pick(k);
      return b;
    }));
    $('pass').hidden = !mine();
    $('pass').style.order = G.mode === 'link' ? -1 : 0;
    $('dealTitle').style.order = G.mode === 'link' && mine() ? 0 : -2;
    show('deal');
  }
  function pick(type) {
    const free = Sim.freeSlots(G.chain.traps);
    place = { type, by: G.me, slot: free.reduce((a, s) => Math.abs(s - 16) < Math.abs(a - 16) ? s : a) };
    Sound.play('pick');
    $('placeTitle').textContent = I18N.trap(type)[0];
    $('placeTip').textContent = t('placeTip');
    show('place');
  }
  function move(slot) {
    const free = Sim.freeSlots(G.chain.traps), gap = s => Math.min(Math.abs(s - slot), Sim.SLOTS - Math.abs(s - slot));
    const best = free.reduce((a, s) => gap(s) < gap(a) ? s : a);
    if (best !== place.slot) { place.slot = best; Sound.play('tick'); }
  }
  function curse() {
    const traps = [...G.chain.traps, { type: place.type, slot: place.slot, by: G.me }];
    if (!Sim.solve(traps)) {
      Sound.play('no'); Render.shake(0.5);
      $('placeTip').textContent = t('placeNo');
      return;
    }
    G.chain = { cooks: G.chain.cooks, traps, proof: null }; G.here = 0;
    ready();
  }
  function undo() {
    const good = [...G.chain.traps].slice(0, -1);
    G.chain = { cooks: G.chain.cooks, traps: good, proof: null };
    boss.eyes.length = good.length; corpse = null;
    deal(true);
  }
  function over(line) {
    const best = +(store.get('best') || 0);
    $('overTitle').textContent = G.done ? many('lasted', G.done) : t('zero');
    $('overLine').textContent = I18N.join(line, G.done && (G.done >= best ? t('isBest') : t('best', { eyes: many('eyes', best) })));
    $('dare').hidden = !G.good;
    $('adLife').hidden = !(Rules.canRevive(G) && ads.can());
    show('over');
  }
  // El panel queda quieto mientras tanto: el anuncio no debe salir a media partida nueva.
  async function revive() {
    $('over').inert = true; Sound.hold(true);
    const seen = await ads.watch();
    $('over').inert = false; Sound.hold(false);
    if (!seen) { $('adLife').hidden = true; $('overLine').textContent = t('adFail'); return; }
    G.revived = true; G.lives = 1;
    ready(); $('readyTip').textContent = t('lifeBack');
  }

  // ---------- pasar la papa ----------
  const inFrame = /claude/.test(location.hostname);
  // En la app y dentro de claude.ai la dirección propia no sirve para compartir; en la web se quitan ?fbclid= y similares.
  const root = inFrame || native ? page.dataset.home : new URL(page.dataset.root, location.href.split(/[?#]/)[0]).href;
  // Cada idioma tiene su página, para que el chat muestre la vista previa en el idioma de quien la manda.
  const home = () => root + (I18N.lang() === 'es' ? '' : I18N.lang() + '/');
  const canShare = native || !inFrame && typeof navigator.share === 'function';
  const openShare = m => native ? Capacitor.nativePromise('Share', 'share', m) : navigator.share(m);
  function message() {
    const g = G.good, name = Codec.cleanName($('name').value) || t('anon');
    const code = Codec.encode({ cooks: [...g.cooks, { name, deaths: g.deaths }], traps: g.traps, proof: g.proof });
    return { text: Rules.passText({ eyes: g.traps.length, deaths: g.deaths }), url: home() + '#' + code };
  }
  function send(from) {
    sending = from;
    $('name').value = store.get('name') || '';
    $('share').hidden = !canShare; $('copy').classList.toggle('alt', canShare);
    $('msg').textContent = message().text;
    show('send');
  }
  function signed() {
    const n = Codec.cleanName($('name').value);
    if (n) { store.set('name', n); return true; }
    $('name').focus(); $('msg').textContent = t('needName');
    return false;
  }
  async function copy(m, note) {
    const full = m.text + '\n' + m.url;
    try { await navigator.clipboard.writeText(full); } catch (e) {
      const a = document.createElement('textarea');
      a.value = full; document.body.append(a); a.select();
      const ok = document.execCommand('copy'); a.remove();
      if (!ok) { note.classList.add('whole'); note.textContent = full; return; }
    }
    note.textContent = t('copied');
  }

  // ---------- demostración de la portada ----------
  function startDemo() {
    const traps = [['tenedor', 4, 0], ['lumbre', 8, 1], ['cuchillo', 12, 2], ['cucharon', 15, 3], ['tostadora', 19, 4], ['tenedor', 22, 1], ['raton', 28, 5]]
      .map(([type, slot, by]) => ({ type, slot, by }));
    demo = { traps, moves: Sim.solve(traps), i: 0, down: false, wait: 0 };
    st = Sim.newRun(traps); acc = 0; corpse = null; place = null; ghost = null;
    boss.mood = 'grin'; boss.focus = -1; setBoss(traps, true);
  }
  function drive(o, run) {
    while (o.i < o.moves.length && o.moves[o.i] <= run.t) { o.down = !o.down; o.i++; }
    Sim.step(run, o.down);
  }

  // ---------- ciclo ----------
  function aim(traps) {
    boss.focus = -1; let near = 2.2 * Sim.SLOT;
    traps.forEach((t, i) => {
      const at = t.type === 'raton' ? Sim.mouseAt(t.slot, st.t) : t.slot * Sim.SLOT, d = at - st.s;
      if (d > -6 && d < near) { near = d; boss.focus = i; }
    });
    return near < 1.5 * Sim.SLOT && boss.focus >= 0 && Sim.TRAPS[traps[boss.focus].type].lethal;
  }
  function tick() {
    if (edges.length) { const e = edges.shift(); if (e !== down) { down = e; moves.push(st.t); } }
    if (ghost && ghost.st.alive && !ghost.st.won) drive(Object.assign(ghost, { moves: G.chain.proof }), ghost.st);
    Sim.step(st, down);
    for (const e of st.ev) {
      if (e.k === 'dead' || e.k === 'win') continue;
      Sound.play(e.k, e.hard);
      if ('i' in e) assist = { trap: G.chain.traps[e.i], t: st.t };
      if (e.k === 'land' && e.hard) { const p = Render.pointAt(st.s, 1); Render.burst('crumb', p.x, p.y, 3); }
    }
    if (!st.alive) die(); else if (st.won) win();
  }
  let last = 0;
  function loop(ms) {
    const dt = Math.min(0.1, (ms - last) / 1000 || 0); last = ms; now += dt;
    let mood = null;
    if (state === 'run') {
      acc += dt;
      while (acc >= DT && state === 'run') { acc -= DT; tick(); }
      if (state === 'run' && aim(G.chain.traps)) mood = 'scared';
    } else if (demo) {
      acc += dt;
      while (acc >= DT) { acc -= DT; if (!st.won) drive(demo, st); else if ((demo.wait += DT) > 0.5) { demo.i = 0; demo.down = false; demo.wait = 0; st = Sim.newRun(demo.traps); } }
      if (aim(demo.traps)) mood = 'scared';
    } else if (state === 'won' && now - since > 1.1) deal();
    if (corpse) corpse.t += dt;
    for (const e of boss.eyes) { e.open = Math.min(1, e.open + dt * 3); e.pop = Math.min(1, e.pop + dt * 5); }

    const placing = state === 'place';
    Render.frame({
      t: now, dt, st, boss, corpse, mood, traps: demo ? demo.traps : G ? G.chain.traps : [],
      ghost: ghost && state === 'run' && ghost.st.alive && !ghost.st.won ? ghost.st : null,
      place: placing ? place : null, free: placing ? Sim.freeSlots(G.chain.traps) : null,
      xray: placing, arrow: state === 'ready'
    });
    requestAnimationFrame(loop);
  }

  // ---------- entrada ----------
  function press() {
    if (state === 'run') edges.push(true);
    else if (state === 'ready' && now - since > 0.15) run();
    else if (state === 'dead' && now - since > 0.45) run();
  }
  const release = () => { if (state === 'run') edges.push(false); };
  const isControl = e => e.target.closest && e.target.closest('button,input,select,label,a,#msg');

  addEventListener('pointerdown', e => {
    Sound.start();
    if (isControl(e)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (state === 'place') { if (Render.nearPan(e.clientX, e.clientY)) { fingers.add(e.pointerId); move(Render.slotAtPointer(e.clientX, e.clientY)); } return; }
    if (fingers.size) release();                   // segundo dedo: cuenta como toque nuevo
    fingers.add(e.pointerId); press();
  });
  addEventListener('pointermove', e => { if (state === 'place' && fingers.has(e.pointerId)) move(Render.slotAtPointer(e.clientX, e.clientY)); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (fingers.delete(e.pointerId) && !fingers.size) release(); });
  addEventListener('contextmenu', e => { if (!isControl(e)) e.preventDefault(); });

  const JUMP = ['Space', 'ArrowUp', 'KeyW'];
  addEventListener('keydown', e => {
    if (/INPUT|SELECT/.test(e.target.tagName)) return;
    if (state === 'place' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      const free = Sim.freeSlots(G.chain.traps), i = free.indexOf(place.slot) + (e.code === 'ArrowRight' ? 1 : -1);
      if (free[i] !== undefined) { place.slot = free[i]; Sound.play('tick'); }
      e.preventDefault(); return;
    }
    if (!JUMP.includes(e.code) || (e.code === 'Space' && e.target.tagName === 'BUTTON' && state !== 'run')) return;
    e.preventDefault(); if (e.repeat) return;
    Sound.start(); press();
  });
  addEventListener('keyup', e => { if (JUMP.includes(e.code)) release(); });

  const on = (id, fn) => { $(id).onclick = fn; };
  on('play', newSolo); on('fresh', newSolo); on('again', newSolo); on('quitNew', newSolo);
  on('have', () => { $('code').value = ''; $('pasteErr').hidden = true; show('paste'); $('code').focus(); });
  on('back', () => show('title'));
  on('open', () => { const c = Codec.find($('code').value); if (c) receive(c); else $('pasteErr').hidden = false; });
  on('grab', () => ready());
  on('pass', () => send('deal')); on('dare', () => send('over'));
  on('sendBack', () => show(sending));
  on('curse', curse); on('other', () => { place = null; deal(true); }); on('undo', undo);
  on('quit', () => { G.bye = Rules.quitText({ cooks: G.chain.cooks, deaths: G.deaths, killers: G.killers }); $('quitMsg').textContent = G.bye; show('gaveup'); });
  on('quitCopy', () => copy({ text: G.bye, url: home() + '#' + G.code }, $('quitMsg')));
  on('copy', () => { if (signed()) copy(message(), $('msg')); });
  on('share', async () => {
    if (!signed()) return;
    const m = message();
    try { await openShare(m); } catch (e) { if (e.name !== 'AbortError' && !/cancel/i.test(e.message)) copy(m, $('msg')); }
  });
  on('adLife', revive); on('adOptions', () => ads.options());
  on('mute', () => { Sound.start(); Sound.toggle(); drawMute(); });
  $('name').oninput = () => { $('msg').textContent = message().text; };

  document.addEventListener('visibilitychange', () => { if (document.hidden) { fingers.clear(); if (state === 'run') ready(); } });
  // ---------- idioma ----------
  function translate(c) {
    I18N.set(c); I18N.apply(document); $('lang').value = c; document.body.dataset.lang = c;   // hasta aquí la página está oculta, para no mostrar otro idioma
    const best = +store.get('best');
    $('best').hidden = !best; if (best) $('best').textContent = t('best', { eyes: many('eyes', best) });
    fitLogo();
  }
  // El título cambia mucho de largo entre idiomas: se encoge, y si no basta va en dos renglones.
  function fitLogo() {
    const h = $('logo'), over = () => h.scrollWidth / h.clientWidth;
    h.style.fontSize = ''; h.classList.remove('two');
    if (over() > 1.35) h.classList.add('two');
    if (over() > 1) h.style.fontSize = Math.floor(parseFloat(getComputedStyle(h).fontSize) / over()) + 'px';
  }
  function firstLang() {
    const own = page.lang;
    if (store.get('lang')) return store.get('lang');
    if (own !== 'es' && location.hash.length < 2) return own;         // entró a la página de ese idioma
    return I18N.detect(navigator.languages || [], own === 'es' ? 'en' : own);
  }
  $('lang').replaceChildren(...I18N.all().map(([c, label]) => { const o = new Option(label, c); o.lang = c; return o; }));
  $('lang').onchange = () => { store.set('lang', $('lang').value); translate($('lang').value); };

  const fit = () => { Render.resize($('c'), $('stage')); fitLogo(); };
  new ResizeObserver(fit).observe($('stage')); addEventListener('resize', fit);

  function boot() {
    const code = location.hash.slice(1);
    if (code) receive(code);
    else { startDemo(); show('title'); }
    fitLogo();
  }
  addEventListener('hashchange', () => { if (location.hash.length > 1) boot(); });
  translate(firstLang()); document.fonts.ready.then(fitLogo);
  drawMute(); fit(); boot(); requestAnimationFrame(loop);
  ads.check().then(must => { $('adOptions').hidden = !must; });
  if (!native && !inFrame && /Android/.test(navigator.userAgent)) for (const a of document.querySelectorAll('.store')) a.hidden = false;
})();
