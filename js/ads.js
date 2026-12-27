// Anuncio voluntario a cambio de una vida (AdMob). Solo existe en las apps: en la web nunca se ofrece.
(function (root) {
  'use strict';
  const FRESH = 55 * 60e3;                       // un anuncio cargado caduca a la hora

  function create({ cap, adId, now = Date.now, patience = 15e3 }) {
    const on = !!(cap && adId), call = (method, options = {}) => cap.nativePromise('AdMob', method, options);
    let info = null, asking = null, busy = null, started = false, loaded = null;

    const mustAsk = () => !!info && !info.canRequestAds && info.status === 'REQUIRED' && !!info.isConsentFormAvailable;
    const fresh = () => loaded !== null && now() - loaded < FRESH;
    const can = () => on && (mustAsk() || fresh());

    // Pregunta a Google si aquí la ley exige permiso. Devuelve si hay que ofrecer cómo cambiar la respuesta.
    async function check() {
      if (on && !info) {
        try { await (asking ||= call('requestConsentInfo').then(i => { info = i; }).finally(() => { asking = null; })); } catch (e) { /* sin red */ }
      }
      return !!info && info.privacyOptionsRequirementStatus === 'REQUIRED';
    }
    async function load() {
      if (!started) { await call('initialize', { maxAdContentRating: 'General' }); started = true; }
      loaded = null;
      await call('prepareRewardVideoAd', { adId });
      loaded = now();
    }
    function prepare() {
      return busy ||= (async () => {
        try { await check(); if (info && info.canRequestAds && !fresh()) await load(); } catch (e) { /* sin anuncio no se ofrece la vida */ }
        busy = null;
      })();
    }
    // Verdadero solo si lo vio completo. Espera a que se cierre, para no seguir el juego detrás del anuncio.
    async function watch() {
      if (!can()) return false;
      let ears = [], timer;
      try {
        if (!fresh()) {
          info = { ...info, ...await call('showConsentForm') };
          if (!info.canRequestAds) return false;
          // Con mala conexión no se queda esperando: si el anuncio llega tarde, sirve para la próxima.
          const loading = load(); loading.catch(() => {});
          await Promise.race([loading, new Promise((ok, no) => { timer = setTimeout(no, patience); })]);
        }
        const closed = new Promise(r => { ears = ['Dismissed', 'FailedToShow'].map(e => cap.addListener('AdMob', 'onRewardedVideoAd' + e, r)); });
        loaded = null;
        await call('showRewardVideoAd', { adId });
        await closed;
        return true;
      } catch (e) { return false; } finally { clearTimeout(timer); ears.forEach(e => e.remove()); }
    }
    async function options() {
      try { await call('showPrivacyOptionsForm'); } catch (e) { /* cerrado o sin red */ }
      info = null; loaded = null;
      return check();
    }
    return { can, check, prepare, watch, options };
  }

  const Ads = { create };
  if (typeof module !== 'undefined') module.exports = Ads; else root.Ads = Ads;
})(typeof window === 'undefined' ? {} : window);
