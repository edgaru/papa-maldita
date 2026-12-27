// La papa completa (cocineros, trampas y la jugada que demuestra que se puede)
// convertida en letras y números. No hay servidor: el enlace es la partida.
(function (root) {
  'use strict';
  const Sim = root.Sim || require('./sim.js');

  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const VERSION = 1, NAME = 12, MAX = 4000;
  const byId = {};
  for (const k in Sim.TRAPS) byId[Sim.TRAPS[k].id] = k;

  const cleanName = s => Array.from(String(s || '').replace(/[\s\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim())
    .slice(0, NAME).join('').trim();

  function hash(bytes) {
    let h = 0x811c9dc5;
    for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    return (h ^ (h >>> 16)) & 0xffff;
  }

  function toText(bytes) {
    let n = 1n;                                   // el 1 inicial conserva los ceros
    for (const b of bytes) n = (n << 8n) | BigInt(b);
    let s = '';
    for (; n > 0n; n /= 62n) s = ABC[Number(n % 62n)] + s;
    return s;
  }

  function toBytes(text) {
    let n = 0n;
    for (const c of text) n = n * 62n + BigInt(ABC.indexOf(c));
    const out = [];
    for (; n > 1n; n >>= 8n) {
      if (n < 256n) return null;
      out.push(Number(n & 255n));
    }
    return n === 1n ? out.reverse() : null;
  }

  function encode(chain) {
    const b = [VERSION];
    const num = n => { while (n > 127) { b.push((n & 127) | 128); n >>>= 7; } b.push(n); };
    num(chain.cooks.length);
    for (const c of chain.cooks) {
      const name = new TextEncoder().encode(cleanName(c.name));
      num(name.length); b.push(...name); num(c.deaths);
    }
    num(chain.traps.length);
    for (const t of chain.traps) b.push(t.slot, Sim.TRAPS[t.type].id, t.by);
    num(chain.proof.length);
    let last = 0;
    for (const t of chain.proof) { num(t - last); last = t; }
    const h = hash(b);
    b.push(h >> 8, h & 255);
    return toText(b);
  }

  function decode(text) {
    if (typeof text !== 'string' || text.length < 6 || text.length > MAX || !/^[0-9A-Za-z]+$/.test(text)) return null;
    const b = toBytes(text);
    if (!b || b.length < 6) return null;
    const lo = b.pop(), hi = b.pop();
    if (hash(b) !== (hi << 8 | lo)) return null;

    let p = 0, bad = false;
    const byte = () => { if (p >= b.length) { bad = true; return 0; } return b[p++]; };
    const num = () => {
      let n = 0, k = 0, x;
      do { x = byte(); n |= (x & 127) << k; k += 7; } while (x & 128 && k < 28);
      return n;
    };
    if (byte() !== VERSION) return null;

    const cooks = [], traps = [], proof = [];
    for (let n = num(); n > 0 && !bad; n--) {
      const len = num(), raw = [];
      for (let i = 0; i < len && !bad; i++) raw.push(byte());
      cooks.push({ name: cleanName(new TextDecoder().decode(new Uint8Array(raw))), deaths: num() });
    }
    for (let n = num(); n > 0 && !bad; n--) traps.push({ slot: byte(), type: byId[byte()], by: byte() });
    for (let n = num(), t = 0; n > 0 && !bad; n--) proof.push(t += num());
    if (bad || p !== b.length || !cooks.length || !traps.length) return null;

    const used = new Set();
    for (const t of traps) {
      if (!t.type || t.slot < Sim.FIRST || t.slot > Sim.LAST || used.has(t.slot) || t.by >= cooks.length) return null;
      used.add(t.slot);
    }
    if (!Sim.replay(traps, proof).won) return null;
    return { cooks, traps, proof };
  }

  function find(text) {
    for (const w of String(text || '').split(/[^0-9A-Za-z]+/).sort((a, b) => b.length - a.length)) {
      if (w.length >= 6 && decode(w)) return w;
    }
    return null;
  }

  const Codec = { encode, decode, find, cleanName };
  if (typeof module !== 'undefined') module.exports = Codec; else root.Codec = Codec;
})(typeof window === 'undefined' ? {} : window);
