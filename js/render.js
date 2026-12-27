// Todo lo que se dibuja. Unidades: el piso del sartén está a radio 100 del centro.
// Dentro de onRim(), x avanza en el sentido de la carrera e y negativa apunta al centro.
(function (root) {
  'use strict';
  const { LAP, SLOT, SLOTS, TRAPS, mouseAt } = Sim;
  const TAU = Math.PI * 2, R = 100, VIEW = 125;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const INK = '#1c1016', SKIN = '#e9ab42', SKIN_LO = '#bd762c', SKIN_HI = '#f8d27c',
    STEEL = '#d5dbe0', STEEL_LO = '#8a94a1', CREAM = '#fff8e4';
  const COOKS = ['#7a3cf0', '#00a99d', '#ff5a1f', '#1f7bff', '#d99a00', '#e8207f', '#3fa312', '#9a4a22'];
  const cookColor = i => COOKS[i % COOKS.length];

  let cv, g, W = 0, H = 0, dpr = 1, cx = 0, cy = 0, U = 1, cloth, pan;

  // ---------- utilidades ----------
  function rng(seed) {
    return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  }
  function shape(c, fill, line, w) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (line) { c.strokeStyle = line; c.lineWidth = w || 1.4; c.stroke(); }
  }
  function poly(c, pts, close = true) {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (close) c.closePath();
  }
  function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function blob(c, rx, ry, seed, lump = 0.06) {
    const n = 26, p = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const k = 1 + lump * (Math.sin(a * 2 + seed) + 0.7 * Math.sin(a * 3 + seed * 2.3) + 0.4 * Math.sin(a * 5 + seed * 4.1));
      p.push([Math.cos(a) * rx * k, Math.sin(a) * ry * k]);
    }
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = p[i % n], b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      i ? c.quadraticCurveTo(a[0], a[1], mx, my) : c.moveTo(mx, my);
    }
    c.closePath();
  }
  const angleOf = s => -s / LAP * TAU;
  function onRim(c, s, h, fn) {
    c.save(); c.rotate(angleOf(s)); c.translate(0, R - h); fn(c); c.restore();
  }
  function pointAt(s, h) {
    const a = Math.PI / 2 + angleOf(s);
    return { x: Math.cos(a) * (R - h), y: Math.sin(a) * (R - h) };
  }

  // ---------- capas fijas ----------
  function layer(draw) {
    const c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    const k = c.getContext('2d');
    k.scale(dpr, dpr); draw(k); return c;
  }
  function drawCloth(c) {
    c.fillStyle = '#e3107a'; c.fillRect(0, 0, W, H);
    const q = Math.max(44, Math.min(W, H) / 9);
    const ox = cx % (q * 2) - q * 2.5, oy = cy % (q * 2) - q * 2.5;
    c.fillStyle = 'rgba(255,214,236,.26)';
    for (let x = ox; x < W + q; x += q * 2) c.fillRect(x, 0, q, H);
    for (let y = oy; y < H + q; y += q * 2) c.fillRect(0, y, W, q);
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1;
    for (let x = ox; x < W + q; x += q) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = oy; y < H + q; y += q) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    // margaritas del hule, solo en los cruces claros
    for (let x = ox + q / 2; x < W + q; x += q * 2) for (let y = oy + q / 2; y < H + q; y += q * 2) {
      c.save(); c.translate(x, y); c.scale(q / 60, q / 60);
      c.fillStyle = '#fff';
      for (let i = 0; i < 7; i++) { c.rotate(TAU / 7); ell(c, 0, -11, 4.6, 8); c.fill(); }
      c.fillStyle = '#ffd21f'; ell(c, 0, 0, 5.6, 5.6); c.fill(); c.restore();
    }
  }
  function drawPan(c) {
    c.translate(cx, cy); c.scale(U, U);
    c.save(); c.rotate(0.72);                              // mango
    c.beginPath(); c.moveTo(100, -15); c.quadraticCurveTo(135, -10, 150, -12); c.lineTo(290, -17);
    c.lineTo(290, 17); c.lineTo(150, 12); c.quadraticCurveTo(135, 10, 100, 15); c.closePath();
    shape(c, '#2a242e'); c.beginPath(); c.moveTo(126, -7); c.lineTo(290, -11); c.lineTo(290, -5); c.lineTo(126, -3); c.closePath();
    shape(c, '#4d4454'); c.restore();
    ell(c, 0, 0, 114, 114); shape(c, '#2a242e');
    c.beginPath(); c.arc(0, 0, 111.5, Math.PI * 1.02, Math.PI * 1.62); c.lineCap = 'round'; shape(c, null, '#7b7084', 2.6);
    c.beginPath(); c.arc(0, 0, 111.5, Math.PI * 1.67, Math.PI * 1.71); shape(c, null, '#7b7084', 2.6);
    ell(c, 0, 0, R + 3, R + 3); shape(c, '#17131b');
    ell(c, 0, 0, R, R); const f = c.createRadialGradient(-26, -34, 8, 0, 0, R);
    f.addColorStop(0, '#574a5b'); f.addColorStop(0.62, '#3b323f'); f.addColorStop(1, '#2d2631'); shape(c, f);
    c.lineWidth = 0.7; c.strokeStyle = 'rgba(255,255,255,.045)';
    for (let r = 48; r < R - 3; r += 6) { ell(c, 0, 0, r, r); c.stroke(); }
    c.save(); ell(c, 0, 0, R - 2, R - 2); c.clip();          // aceite
    const rand = rng(77);
    for (let i = 0; i < 17; i++) {
      const a = rand() * TAU, d = 52 + rand() * 40, r = 1.2 + rand() * 3.4;
      ell(c, Math.cos(a) * d, Math.sin(a) * d, r * 1.4, r, a); shape(c, 'rgba(255,196,84,.16)');
    }
    c.restore();
    // línea de meta: cuadritos en el piso, abajo
    for (let i = -3; i < 3; i++) for (let j = 0; j < 2; j++) {
      onRim(c, i * 2.4 + 1.2, -j * 2.4 - 0.2, k => { k.fillStyle = (i + j) & 1 ? CREAM : INK; k.fillRect(-1.25, 0, 2.5, 2.4); });
    }
  }
  function drawFlames(c, t, heat) {
    const n = 40;
    for (let i = 0; i < n; i++) {
      const w = still.matches ? 0.5 : 0.5 + 0.5 * Math.sin(t * 9 + i * 2.4) * Math.sin(t * 5.3 + i * 1.1);
      const len = 5 + heat * 5 + w * 5;
      c.save(); c.rotate(i / n * TAU);
      c.beginPath(); c.moveTo(-8, 110); c.quadraticCurveTo(-6, 114 + len * 0.5, 0, 112 + len);
      c.quadraticCurveTo(6, 114 + len * 0.5, 8, 110); c.closePath(); shape(c, '#2468ff');
      c.beginPath(); c.moveTo(-4, 110); c.quadraticCurveTo(-3, 113 + len * 0.3, 0, 111 + len * 0.62);
      c.quadraticCurveTo(3, 113 + len * 0.3, 4, 110); c.closePath(); shape(c, '#a9e2ff');
      c.restore();
    }
  }

  // ---------- trampas ----------
  const ART = {
    tenedor(c) {
      poly(c, [-1.6, 12, 1.6, 12, 1.3, -1, -1.3, -1]); shape(c, STEEL_LO);
      c.beginPath(); c.moveTo(-4.4, -11.5); c.lineTo(-4.4, -4); c.quadraticCurveTo(-4.4, 0.6, 0, 0.6);
      c.quadraticCurveTo(4.4, 0.6, 4.4, -4); c.lineTo(4.4, -11.5); c.lineTo(2.9, -11.5); c.lineTo(2.6, -5);
      c.lineTo(0.9, -5); c.lineTo(0.75, -12.5); c.lineTo(-0.75, -12.5); c.lineTo(-0.9, -5); c.lineTo(-2.6, -5); c.lineTo(-2.9, -11.5);
      c.closePath(); shape(c, STEEL, INK, 0.9);
    },
    cuchillo(c) {
      c.beginPath(); c.roundRect(-3, -1, 6, 15, 2); shape(c, '#7c2d12', INK, 1);
      ell(c, 0, 4, 0.9, 0.9); shape(c, CREAM); ell(c, 0, 9, 0.9, 0.9); shape(c, CREAM);
      c.beginPath(); c.moveTo(-3.8, 0); c.lineTo(-3.8, -17); c.quadraticCurveTo(-3.4, -23, 3.6, -26.5); c.lineTo(3.6, 0); c.closePath();
      shape(c, STEEL, INK, 1);
      c.beginPath(); c.moveTo(-3.1, -1); c.lineTo(-3.1, -17); c.quadraticCurveTo(-2.7, -21, 0, -23); c.lineTo(-0.7, -1); c.closePath(); shape(c, '#fff');
    },
    lumbre(c, t) {
      const f = (k, col, sc) => {
        c.beginPath(); c.moveTo(-13 * sc, 1);
        for (let i = 0; i < 4; i++) {
          const x = -13 * sc + (i + 0.5) * 6.5 * sc, wob = still.matches ? 0 : Math.sin(t * 13 + i * 2.1 + k) * 2;
          c.quadraticCurveTo(x - 4 * sc, -7 * sc, x + wob * 0.5, -(13 + (i % 2) * 2.5 + wob) * sc);
          c.quadraticCurveTo(x + 2 * sc, -4 * sc, x + 3.25 * sc, -3 * sc);
        }
        c.lineTo(13 * sc, 1); c.closePath(); shape(c, col);
      };
      f(0, '#ff3b14', 1); f(1, '#ff9a1a', 0.74); f(2, '#ffe75c', 0.45);
    },
    cucharon(c, t) {
      const sway = still.matches ? 0 : Math.sin(t * 2.4) * 0.05;
      c.translate(0, -58); c.rotate(sway);
      c.beginPath(); c.roundRect(-1.5, 0, 3, 34, 1.5); shape(c, STEEL_LO, INK, 0.9);
      ell(c, 0, -0.5, 2.6, 2.6); shape(c, null, STEEL_LO, 1.4);
      c.beginPath(); c.moveTo(-7.4, 32); c.quadraticCurveTo(-7.4, 41.6, 0, 41.6); c.quadraticCurveTo(7.4, 41.6, 7.4, 32); c.closePath();
      shape(c, STEEL, INK, 1.1);
      ell(c, 0, 32, 7.4, 2.4); shape(c, '#6d7683', INK, 1);
      c.beginPath(); c.moveTo(-4.8, 36); c.quadraticCurveTo(-4, 39, -1.4, 39.8); shape(c, null, '#fff', 1.3);
    },
    raton(c, t) {
      const p = still.matches ? 0 : Math.sin(t * 26);
      c.beginPath(); c.moveTo(6, -3); c.quadraticCurveTo(12, -2, 14, -7 + p); shape(c, null, '#ff9db6', 1.3);
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(-2, -2); c.lineTo(-3 - p * 2, 0.4); c.moveTo(3, -2); c.lineTo(3 + p * 2, 0.4); shape(c, null, INK, 1.4);
      c.beginPath(); c.moveTo(-9.5, -3); c.quadraticCurveTo(-5, -10.5, 2, -9.5); c.quadraticCurveTo(8, -8.5, 7, -1.5); c.lineTo(-6, -1.4); c.closePath();
      shape(c, '#a7a1b5', INK, 1);
      ell(c, -2.6, -9.4, 2.5, 2.5); shape(c, '#ff9db6', INK, 0.9);
      ell(c, -5.6, -5.2, 0.95, 1.1); shape(c, INK); ell(c, -9.4, -3.1, 1.1, 1.1); shape(c, '#ff4f7b');
    },
    tostadora(c) {
      c.beginPath(); c.roundRect(-8, -4.5, 16, 15, 3); shape(c, '#ff5a1f', INK, 1.1);
      c.beginPath(); c.roundRect(-6, -4.6, 12, 2.4, 1); shape(c, '#3b0d02');
      c.beginPath(); c.roundRect(-5, -4.1, 10, 1.1, 0.5); shape(c, '#ffd21f');
      c.beginPath(); c.moveTo(-3, 2.5); c.lineTo(0, -0.6); c.lineTo(3, 2.5); c.moveTo(-3, 6); c.lineTo(0, 2.9); c.lineTo(3, 6); shape(c, null, CREAM, 1.3);
    },
    mantequilla(c) {
      c.beginPath(); c.moveTo(-11, 1); c.quadraticCurveTo(-9, -2.4, -3, -1.8); c.quadraticCurveTo(4, -2.8, 11, 1); c.closePath(); shape(c, '#ffe97a');
      poly(c, [-5, -1.4, 3, -1.4, 5, -3.2, -3, -3.2]); shape(c, '#fff6b8', '#c79a00', 0.6);
      poly(c, [-5, -1.4, 3, -1.4, 3, 1, -5, 1]); shape(c, '#ffdf3f', '#c79a00', 0.6);
      poly(c, [3, -1.4, 5, -3.2, 5, -0.6, 3, 1]); shape(c, '#eec11f', '#c79a00', 0.6);
    },
    miel(c, t) {
      const w = still.matches ? 0 : Math.sin(t * 3) * 0.5;
      c.beginPath(); c.moveTo(-11.5, 1.4); c.quadraticCurveTo(-9, -3.4 - w, -4, -2.4); c.quadraticCurveTo(0, -4.6 + w, 4, -2.4);
      c.quadraticCurveTo(9, -3.6 - w, 11.5, 1.4); c.closePath(); shape(c, '#e08600', '#7a3f00', 0.8);
      ell(c, -5, -1, 2.4, 0.7); shape(c, '#ffd27a'); ell(c, 4.4, -1.1, 1.6, 0.6); shape(c, '#ffd27a');
    },
    cebolla(c) {
      c.beginPath(); c.moveTo(-1, -9.5); c.quadraticCurveTo(-2, -13, -3.6, -14); c.moveTo(0.4, -9.5); c.quadraticCurveTo(1, -13, 2.8, -14.6); shape(c, null, '#3fa312', 1.5);
      c.beginPath(); c.moveTo(0, -11); c.quadraticCurveTo(7.4, -8.6, 6.4, -3); c.quadraticCurveTo(5.2, 0.8, 0, 0.8);
      c.quadraticCurveTo(-5.2, 0.8, -6.4, -3); c.quadraticCurveTo(-7.4, -8.6, 0, -11); c.closePath(); shape(c, '#a11768', INK, 1);
      c.beginPath(); c.moveTo(0, -9.6); c.quadraticCurveTo(-4.6, -6, -3, -0.6); c.moveTo(0, -9.6); c.quadraticCurveTo(4.6, -6, 3, -0.6); shape(c, null, '#f29acb', 0.9);
      ell(c, -1.7, -4.4, 0.8, 1.2); shape(c, CREAM); ell(c, 1.7, -4.4, 0.8, 1.2); shape(c, CREAM);
    }
  };
  const GROW = { tenedor: 1.18, raton: 1.2, cebolla: 1.15 };
  const LID = 2.45 * SLOT;                               // medio arco que esconde la tapa
  function drawLid(c, alpha = 1) {                       // centrada en s=0 de onRim, dibujada desde el centro
    const a0 = Math.PI / 2 - LID / LAP * TAU, a1 = Math.PI / 2 + LID / LAP * TAU;
    c.save(); c.globalAlpha *= alpha;
    c.beginPath(); c.arc(0, 0, R + 1, a0, a1); c.arc(0, 0, 57, a1, a0, true); c.closePath();
    const f = c.createLinearGradient(-50, 60, 50, 100);
    f.addColorStop(0, '#9aa5b1'); f.addColorStop(0.35, '#eef2f5'); f.addColorStop(0.6, '#b9c2cc'); f.addColorStop(1, '#8490a0');
    c.lineJoin = 'round'; shape(c, f, INK, 1.6);
    c.beginPath(); c.arc(0, 0, R - 4, a0 + 0.05, a1 - 0.05); shape(c, null, 'rgba(28,16,22,.28)', 1.2);
    c.beginPath(); c.arc(0, 0, 61.5, a0 + 0.08, a1 - 0.08); shape(c, null, 'rgba(28,16,22,.28)', 1.2);
    ell(c, 0, 79, 9, 9); shape(c, INK); ell(c, 0, 79, 6.6, 6.6); shape(c, '#3a333f'); ell(c, -2, 76.8, 2, 1.4, -0.6); shape(c, '#8c8298');
    c.restore();
  }
  function drawTrap(c, tr, t, simT, opt = {}) {
    if (tr.type === 'tapa') return;
    const s = tr.type === 'raton' ? mouseAt(tr.slot, simT) : tr.slot * SLOT;
    onRim(c, s, 0, k => { const z = (opt.pop || 1) * (GROW[tr.type] || 1); k.scale(z, z); ART[tr.type](k, t); });
  }
  function icon(canvas, type, size) {                    // dibujo suelto para las tarjetas
    const d = Math.min(3, devicePixelRatio || 1);
    canvas.width = canvas.height = size * d;
    const c = canvas.getContext('2d');
    c.scale(d * size / 40, d * size / 40); c.lineJoin = 'round';
    if (type === 'tapa') { c.translate(20, -26); c.scale(0.36, 0.58); drawLid(c); return; }
    const fit = { tenedor: [20, 26, 1.35], cuchillo: [20, 28, 0.9], lumbre: [20, 31, 1.35], cucharon: [20, 60, 0.98], raton: [19, 28, 1.45],
      tostadora: [20, 18, 1.5], mantequilla: [20, 24, 1.6], miel: [20, 23, 1.6], cebolla: [20, 32, 1.75] }[type];
    c.translate(fit[0], fit[1]); c.scale(fit[2], fit[2]); ART[type](c, 0.3);
  }

  // ---------- la papita que corre ----------
  function face(c, mood, dy = 0) {
    if (mood === 'dead') {
      c.lineCap = 'round';
      for (const x of [-1.2, 3]) { c.beginPath(); c.moveTo(x - 1.1, dy - 1.1); c.lineTo(x + 1.1, dy + 1.1); c.moveTo(x + 1.1, dy - 1.1); c.lineTo(x - 1.1, dy + 1.1); shape(c, null, INK, 0.9); }
      return;
    }
    const big = mood === 'scared' ? 2.5 : 2;
    for (const x of [-1.1, 3]) { ell(c, x, dy, big * 0.92, big); shape(c, '#fff', INK, 0.6); ell(c, x + 0.6, dy + (mood === 'air' ? 0.6 : 0), 0.95, 1.1); shape(c, INK); }
    if (mood === 'scared') { ell(c, 1.2, dy + 4, 1.2, 1.5); shape(c, INK); }
    else { c.beginPath(); c.arc(1.1, dy + 2.6, 1.5, 0.2, Math.PI - 0.2); shape(c, null, INK, 0.8); }
  }
  function spud(c, o) {
    c.save(); c.scale(1.22, 1.22);
    const run = o.run || 0, air = o.h > 0;
    c.lineCap = 'round';
    const sw = air ? 0.7 : Math.sin(run);
    c.beginPath();
    c.moveTo(-1.8, -3); c.lineTo(-1.8 - sw * 3.2, air ? -0.8 : -Math.max(0, Math.cos(run)) * 1.6);
    c.moveTo(1.8, -3); c.lineTo(1.8 + sw * 3.2, air ? -1.4 : -Math.max(0, -Math.cos(run)) * 1.6);
    shape(c, null, INK, 1.5);
    const sq = air ? Math.max(-0.12, Math.min(0.16, (o.v || 0) / 1500)) : Math.abs(Math.sin(run)) * 0.05;
    c.save(); c.translate(0, -8.2 - (air ? 0 : Math.abs(Math.sin(run)) * 0.7)); c.rotate(air ? -(o.v || 0) / 1400 : 0.05);
    c.scale(1 - sq, 1 + sq);
    blob(c, 5.9, 6.7, 1.3, 0.035); shape(c, o.color || SKIN, INK, 1.1);
    c.save(); c.clip(); ell(c, -5, 2.5, 5, 9, 0.3); shape(c, o.shade || 'rgba(150,82,20,.38)'); ell(c, 2, -5.4, 2.6, 1, -0.2); shape(c, 'rgba(255,255,255,.45)'); c.restore();
    face(c, o.mood || (air ? 'air' : ''), -1.4); c.restore(); c.restore();
  }
  function corpse(c, kind, t) {
    c.scale(1.22, 1.22);
    if (kind === 'tenedor') {
      c.save(); c.translate(0, -9 + Math.min(4, t * 14)); c.rotate(-0.25);
      blob(c, 6, 6.6, 1.3, 0.035); shape(c, SKIN, INK, 1.1); face(c, 'dead', -1.4);
      ell(c, 1, 4, 1.4, 1.2); shape(c, INK); c.restore();
    } else if (kind === 'lumbre') {
      c.save(); c.translate(0, -7);
      blob(c, 5.7, 6.3, 1.3, 0.05); shape(c, '#2b1d1a', INK, 1.1);
      for (const x of [-1.2, 3]) { ell(c, x, -1.6, 1.9, 2); shape(c, '#fff'); ell(c, x, -1.6, 0.6, 0.6); shape(c, INK); }
      c.beginPath(); c.moveTo(-1.4, 2.6); c.lineTo(3, 2.6); shape(c, null, '#ff7a1a', 0.9); c.restore();
    } else if (kind === 'cucharon') {
      const k = Math.min(1, t * 9);
      c.save(); c.translate(0, -1.6); c.scale(1 + k * 0.9, 1 - k * 0.72);
      blob(c, 6.4, 6.4, 2.1, 0.09); shape(c, SKIN_HI, INK, 1.1); c.restore();
      c.save(); c.translate(0, -2.4); c.scale(1.2, 0.7); face(c, 'dead', 0); c.restore();
    } else if (kind === 'raton') {
      c.save(); c.translate(0, -7.6); c.beginPath();
      c.arc(0, 0, 6.3, 0.9, TAU - 0.9); c.quadraticCurveTo(0.6, -3.6, 2.4, -1.6); c.quadraticCurveTo(-1, 0, 2.4, 1.8); c.quadraticCurveTo(0.6, 3.4, 3.9, 4.9); c.closePath();
      shape(c, SKIN, INK, 1.1); c.translate(-3, 0); c.scale(0.8, 0.8); face(c, 'dead', -1.4); c.restore();
    }
  }

  // ---------- la papa maldita ----------
  const BX = 41, BY = 37;
  const EYES = (() => {
    const out = [{ x: -13, y: -7, r: 10 }, { x: 12.5, y: -8.5, r: 11.2 }], rand = rng(4242);
    while (out.length < 28) {
      const want = Math.max(3, 7.6 - out.length * 0.21);
      let best = null;
      for (let k = 0; k < 420; k++) {
        const a = rand() * TAU, d = Math.sqrt(rand()), x = Math.cos(a) * d * BX * 0.86, y = Math.sin(a) * d * BY * 0.86;
        let room = (1 - Math.hypot(x / BX, y / BY)) * BY + 0.6;
        room = Math.min(room, (Math.hypot(x / 18, (y - 17) / 10.5) - 1) * 10.5);
        for (const e of out) room = Math.min(room, Math.hypot(e.x - x, e.y - y) - e.r - 1.1);
        room = Math.min(room, want);
        if (!best || room > best.r) best = { x, y, r: room };
      }
      best.r = Math.max(1.7, best.r); out.push(best);
    }
    return out;
  })();
  function sprout(c, x, y, a, k) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k);
    c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(-1.5, -5, 0, -9); shape(c, null, '#2f7d1b', 2.2);
    ell(c, -3, -10, 4, 2.1, 0.5); shape(c, '#63c12b', '#1f5711', 0.8); ell(c, 3.2, -10.6, 4, 2.1, -0.6); shape(c, '#7bd83c', '#1f5711', 0.8);
    c.restore();
  }
  function bigPotato(c, b, look, t) {
    const calm = still.matches, br = calm ? 0 : Math.sin(t * 2.2) * 0.012;
    const lol = b.mood === 'laugh' && !calm ? Math.abs(Math.sin(t * 13)) * 0.06 : 0;
    c.save(); c.translate(0, -lol * 40); c.scale(1 - br - lol * 0.4, 1 + br + lol);
    ell(c, 3, BY + 1, BX * 0.92, 7); shape(c, 'rgba(10,5,12,.35)');
    const n = b.eyes.length;
    sprout(c, -14, -33, -0.35, 0.9); if (n > 3) sprout(c, 17, -32, 0.4, 0.75);
    if (n > 6) sprout(c, -37, -13, -1.2, 0.7); if (n > 9) sprout(c, 38, -10, 1.2, 0.75); if (n > 13) sprout(c, 2, -36, 0.05, 1.1);
    blob(c, BX, BY, 0.6, 0.03); shape(c, SKIN, INK, 2.2);
    c.save(); c.clip();
    ell(c, 15, 20, 44, 34); c.rect(60, -60, -120, 120); c.fillStyle = 'rgba(151,82,24,.34)'; c.fill('evenodd');
    ell(c, -17, -25, 15, 4.6, -0.42); shape(c, 'rgba(255,240,190,.6)');
    const rand = rng(9);
    for (let i = 0; i < 26; i++) { ell(c, (rand() - 0.5) * 78, (rand() - 0.5) * 68, 0.7 + rand() * 0.9, 0.6 + rand() * 0.4, rand() * 3); shape(c, 'rgba(110,58,16,.5)'); }
    c.restore();
    mouth(c, b.mood, t);
    b.eyes.forEach((e, i) => eye(c, EYES[i], e, look, b, t, i));
    c.restore();
  }
  function mouth(c, mood, t) {
    c.save(); c.translate(0, 17); c.lineJoin = 'round';
    if (mood === 'laugh') {
      const o = still.matches ? 1 : 0.75 + Math.abs(Math.sin(t * 13)) * 0.35;
      c.beginPath(); c.moveTo(-14, -3); c.quadraticCurveTo(0, -0.5, 14, -3); c.quadraticCurveTo(12, 13 * o, 0, 13 * o); c.quadraticCurveTo(-12, 13 * o, -14, -3); c.closePath();
      shape(c, '#5a0b22', INK, 1.6); c.save(); c.clip(); ell(c, 0, 13 * o, 8, 5); shape(c, '#ff5d7e');
      for (const x of [-9, -3.4, 2.6, 8.4]) { c.beginPath(); c.roundRect(x - 2.2, -5, 4.4, 6.4, 1); shape(c, CREAM, INK, 0.7); } c.restore();
    } else if (mood === 'angry') {
      c.beginPath(); c.moveTo(-12, 5); c.quadraticCurveTo(0, -7, 12, 5); c.quadraticCurveTo(0, 1.5, -12, 5); c.closePath(); shape(c, CREAM, INK, 1.6);
      for (const x of [-6, -2, 2, 6]) { c.beginPath(); c.moveTo(x, -1.4 + Math.abs(x) * 0.28); c.lineTo(x * 1.05, 2.8 + Math.abs(x) * 0.1); shape(c, null, INK, 0.9); }
    } else {
      c.beginPath(); c.moveTo(-14, -3.5); c.quadraticCurveTo(0, 7, 14, -3.5); c.quadraticCurveTo(4, 12.5, -14, -3.5); c.closePath(); shape(c, '#5a0b22', INK, 1.6);
      poly(c, [-7, 0.6, -3.4, 2, -4.6, 5]); shape(c, CREAM, INK, 0.6); poly(c, [3.4, 2, 7.2, 0.5, 5.6, 4.6]); shape(c, CREAM, INK, 0.6);
    }
    c.restore();
  }
  function eye(c, p, e, look, b, t, i) {
    const calm = still.matches;
    let open = e.open;
    if (!calm) { const k = (t * 0.7 + i * 1.73) % 5; if (k < 0.13) open *= Math.abs(k - 0.065) / 0.065; }
    if (b.mood === 'laugh' && i !== b.focus) open *= 0.42;
    if (b.mood === 'angry') open *= 0.72;
    const hot = i === b.focus, r = p.r * (hot ? 1.16 : 1);
    ell(c, p.x, p.y, r + 0.9, r + 0.9); shape(c, SKIN_LO, INK, p.r > 5 ? 1.3 : 0.9);
    if (open < 0.08) { c.beginPath(); c.moveTo(p.x - r * 0.8, p.y); c.quadraticCurveTo(p.x, p.y + r * 0.45, p.x + r * 0.8, p.y); shape(c, null, INK, 1); return; }
    c.save(); ell(c, p.x, p.y, r, r * open); c.clip();
    ell(c, p.x, p.y, r, r); shape(c, hot && b.mood === 'laugh' ? '#ffd9d9' : CREAM);
    const dx = look.x - p.x, dy = look.y - p.y, d = Math.hypot(dx, dy) || 1, m = Math.min(r * 0.42, d);
    const ix = p.x + dx / d * m, iy = p.y + dy / d * m;
    ell(c, ix, iy, r * 0.56, r * 0.56); shape(c, cookColor(e.by));
    ell(c, ix, iy, r * (hot ? 0.2 : 0.32), r * (hot ? 0.2 : 0.32)); shape(c, INK);
    ell(c, ix - r * 0.2, iy - r * 0.22, r * 0.13, r * 0.13); shape(c, '#fff');
    c.restore();
    ell(c, p.x, p.y, r, r * open); shape(c, null, INK, 0.8);
  }

  // ---------- partículas ----------
  let parts = [], shake = 0;
  function burst(kind, x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 30 + Math.random() * 90;
      parts.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, life: 1, k: 0.7 + Math.random() * 0.6 });
    }
  }
  function drawParts(c, dt) {
    parts = parts.filter(p => (p.life -= dt * (p.kind === 'smoke' ? 0.9 : p.kind === 'fry' ? 0.65 : 1.7)) > 0);
    for (const p of parts) {
      if (p.kind !== 'smoke') p.vy += 260 * dt; else { p.vx *= 0.95; p.vy = p.vy * 0.95 - 1.4; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.k, p.k); c.globalAlpha = Math.min(1, p.life * 2.5);
      if (p.kind === 'fry') { c.beginPath(); c.roundRect(-1.8, -8, 3.6, 16, 0.8); shape(c, '#ffd45c', INK, 0.9); c.fillStyle = '#fff0b0'; c.fillRect(-1, -6.8, 1, 13); }
      else if (p.kind === 'smoke') { c.globalAlpha = p.life * 0.5; ell(c, 0, 0, 4 + (1 - p.life) * 8, 4 + (1 - p.life) * 8); shape(c, '#cfc6d6'); }
      else if (p.kind === 'spark') { ell(c, 0, 0, 1.8, 1.8); shape(c, '#ffd21f'); }
      else { ell(c, 0, 0, 2.2, 1.7); shape(c, p.kind === 'mash' ? SKIN_HI : SKIN, INK, 0.5); }
      c.restore();
    }
  }

  // ---------- cuadro completo ----------
  function resize(canvas, stage) {
    cv = canvas; g = cv.getContext('2d');
    dpr = Math.min(2.5, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const b = stage.getBoundingClientRect();
    cx = b.left + b.width / 2; cy = b.top + b.height / 2;
    U = Math.min(b.width, b.height) / 2 / VIEW;
    cloth = layer(drawCloth); pan = layer(drawPan);
  }
  const slotAtPointer = (x, y) => {
    const a = Math.atan2(y - cy, x - cx), s = (Math.PI / 2 - a) / TAU * SLOTS;
    return ((Math.round(s) % SLOTS) + SLOTS) % SLOTS;
  };
  const nearPan = (x, y) => Math.hypot(x - cx, y - cy) < VIEW * U;

  // v: { t, dt, st, traps, boss, corpse, ghost, place, free, hideRunner, arrow }
  function frame(v) {
    const { t, dt, st } = v;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(cloth, 0, 0);
    shake = Math.max(0, shake - dt * 2.6);
    const sh = still.matches ? 0 : shake * shake * 9;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    g.save(); g.translate(cx, cy); g.scale(U, U);
    ell(g, 7, 12, 118, 118); shape(g, 'rgba(84,0,44,.38)');
    drawFlames(g, t, Math.min(1, v.traps.length / 14)); g.restore();
    g.drawImage(pan, 0, 0, W, H);
    g.translate(cx, cy); g.scale(U, U); g.lineJoin = 'round';

    const pos = pointAt(st.s, st.h + 8);
    bigPotato(g, v.boss, v.place ? pointAt(v.place.slot * SLOT, 8) : pos, t);

    for (const tr of v.traps) onRim(g, tr.slot * SLOT, 0, c => { ell(c, 0, 8.2, 2.5, 2.5); shape(c, cookColor(tr.by), INK, 0.9); });
    if (v.free) for (const s of v.free) onRim(g, s * SLOT, 0, c => { ell(c, 0, -3, 1.3, 1.3); shape(c, 'rgba(246,255,61,.8)'); });
    if (v.arrow) onRim(g, 27 + (still.matches ? 0 : Math.sin(t * 5) * 3), 6, c => { poly(c, [-9, -2, 2, -2, 2, -6, 10, 0, 2, 6, 2, 2, -9, 2]); shape(c, '#f6ff3d', INK, 1.1); });
    v.traps.forEach((tr, i) => drawTrap(g, tr, t, st.t, { pop: v.boss.eyes[i] ? 0.4 + 0.6 * v.boss.eyes[i].pop : 1 }));
    if (v.place && v.place.type !== 'tapa') {
      onRim(g, v.place.slot * SLOT, 0, c => { ell(c, 0, -8, 17, 17); shape(c, 'rgba(246,255,61,.22)', '#f6ff3d', 1.2); });
      drawTrap(g, v.place, t, 0);
    }

    if (v.ghost) { g.save(); g.globalAlpha = 0.42; onRim(g, v.ghost.s, v.ghost.h, c => spud(c, { run: v.ghost.s * 0.32, h: v.ghost.h, v: v.ghost.v, color: '#cfe8ff', shade: 'rgba(60,110,190,.3)' })); g.restore(); }

    const under = v.traps.some(tr => tr.type === 'tapa' && Math.abs(tr.slot * SLOT - st.s) < LID);
    if (!v.hideRunner) {
      if (st.mul > 1) for (let i = 1; i < 4; i++) { g.save(); g.globalAlpha = 0.3 - i * 0.07; onRim(g, st.s - i * 7, st.h, c => { ell(c, 0, -8, 5, 6); shape(c, '#ffe97a'); }); g.restore(); }
      onRim(g, st.s, v.corpse ? (v.corpse.kind === 'tenedor' || v.corpse.kind === 'cucharon' ? 0 : st.h) : st.h, c => {
        if (v.corpse) return corpse(c, v.corpse.kind, v.corpse.t);
        spud(c, { run: st.s * 0.32, h: st.h, v: st.v, mood: v.mood, color: st.mul < 1 ? '#d98a12' : null });
        if (st.tears) for (const k of [0, 0.5]) { const q = (t * 2 + k) % 1; ell(c, -2 - q * 6, -9 + q * 7, 1, 1.5); shape(c, '#7fd0ff'); }
      });
    }
    for (const tr of v.traps) if (tr.type === 'tapa') { g.save(); g.rotate(angleOf(tr.slot * SLOT)); drawLid(g, v.xray ? 0.5 : 1); g.restore(); }
    if (v.place && v.place.type === 'tapa') { g.save(); g.rotate(angleOf(v.place.slot * SLOT)); drawLid(g, 0.8); g.restore(); }
    if (under && !v.hideRunner && !v.corpse) onRim(g, st.s, st.h, c => { c.scale(1.22, 1.22); c.translate(0, -8.2); face(c, 'air', -1.4); });
    drawParts(g, dt);

    if (st.tears && !v.corpse && !still.matches) {           // ojos llorosos: visión doble y gotas
      const k = Math.min(1, st.tears / 60), off = 7 * k * dpr;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.5;
      g.drawImage(cv, Math.sin(t * 6) * off, off); g.drawImage(cv, -Math.sin(t * 5) * off, -off * 0.6);
      g.globalAlpha = 1; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(cx, cy); g.scale(U, U);
      for (let i = 0; i < 9; i++) {
        const x = ((i * 47) % 200) - 100, y = ((t * 60 + i * 61) % 240) - 120;
        ell(g, x, y, 5 + i % 3 * 2, 8 + i % 3 * 3); shape(g, `rgba(150,215,255,${0.42 * k})`);
      }
    }
  }

  root.Render = { resize, frame, icon, burst, pointAt, slotAtPointer, nearPan, cookColor, shake: k => { shake = Math.max(shake, k); }, clear: () => { parts = []; } };
})(window);
