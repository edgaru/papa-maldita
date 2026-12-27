// Reglas de la cadena: con qué empieza una papa, qué cartas salen y qué se dice al morir.
(function (root) {
  'use strict';
  const Sim = root.Sim || require('./sim.js'), I18N = root.I18N || require('./i18n.js');
  const TYPES = Object.keys(Sim.TRAPS), WITCH = 'La Bruja';

  const CAP = { tapa: 2, cebolla: 2, raton: 2, tostadora: 3 };
  const LIVES = 3;

  const pick = (list, rand) => list[Math.floor(rand() * list.length)];

  function newChain(rand) {
    const first = 7 + Math.floor(rand() * 5), second = 18 + Math.floor(rand() * 6);
    return {
      cooks: [{ name: WITCH, deaths: 0 }],
      traps: [{ type: 'tenedor', slot: first, by: 0 }, { type: pick(['cuchillo', 'lumbre', 'tenedor'], rand), slot: second, by: 0 }],
      proof: null
    };
  }

  function deal(traps, rand) {
    const count = k => traps.filter(t => t.type === k).length;
    const pool = TYPES.filter(k => count(k) < (CAP[k] || 99));
    const hand = [pick(pool.filter(k => Sim.TRAPS[k].lethal), rand)];
    while (hand.length < 3) {
      const k = pick(pool, rand);
      if (!hand.includes(k)) hand.push(k);
    }
    return rand() < 0.5 ? hand : [hand[1], hand[0], hand[2]];
  }

  // El primer nombre viaja en español dentro del enlace; se traduce al mostrarlo.
  const cookName = (cooks, i) => i === 0 && cooks[0].name === WITCH ? I18N.t('witch') : cooks[i].name;

  function deathLine({ kill, assist, cooks, me }) {
    const who = by => by === me ? {} : { n: cookName(cooks, by) };     // yo aún no firmo: no tengo nombre
    const line = I18N.fill(I18N.trap(kill.type)[kill.by === me ? 3 : 2], who(kill.by));
    if (!assist) return line;
    return I18N.join(line, I18N.fill(I18N.t('help')[assist.by === me ? 1 : 0], { t: I18N.trap(assist.type)[2], ...who(assist.by) }));
  }

  const livesAfter = (eyes, lives) => eyes % 5 === 0 ? Math.min(LIVES, lives + 1) : lives;

  // La vida por ver un anuncio: al perder la última, una vez por partida.
  const canRevive = g => g.mode === 'solo' && g.lives <= 0 && !g.revived;

  const passText = ({ eyes, deaths }) =>
    I18N.t(deaths ? 'passDied' : 'passFirst', { eyes: I18N.n('eyes', eyes), times: I18N.n('times', deaths) });

  function topKiller(killers) {
    let best = null;
    for (const k in killers) if (best === null || killers[k] > killers[best]) best = k;
    return best;
  }

  function quitText({ cooks, deaths, killers }) {
    const k = topKiller(killers);
    return I18N.join(
      I18N.t('quitMsg', { n: cookName(cooks, cooks.length - 1), times: I18N.n('times', deaths) }),
      k !== null && cooks[k] && I18N.t('blame', { n: cookName(cooks, +k), times: I18N.n('times', killers[k]) }),
      I18N.t('dareYou'));
  }

  const Rules = { LIVES, newChain, deal, cookName, deathLine, livesAfter, canRevive, passText, quitText };
  if (typeof module !== 'undefined') module.exports = Rules; else root.Rules = Rules;
})(typeof window === 'undefined' ? {} : window);
