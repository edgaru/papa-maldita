const test = require('node:test');
const assert = require('node:assert/strict');
const Ads = require('../js/ads.js');
const Rules = require('../js/rules.js');

const FREE = { status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
const ASK = { status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' };
const settle = () => new Promise(r => setImmediate(r));

// Teléfono de mentira: responde lo que diga "says" y anota lo que se le pide.
function phone(says = {}) {
  const calls = [], heard = {}, answers = { requestConsentInfo: FREE, ...says };
  return {
    calls, answers,
    emit: name => (heard[name] || []).slice().forEach(f => f({})),
    nativePromise(plugin, method, options) {
      assert.equal(plugin, 'AdMob'); calls.push([method, options]);
      const a = answers[method];
      return typeof a === 'function' ? a() : a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
    },
    addListener(plugin, name, f) { (heard[name] ||= []).push(f); return { remove: async () => { heard[name] = heard[name].filter(x => x !== f); } }; },
    did: name => calls.filter(c => c[0] === name).length
  };
}
const make = (cap, more) => Ads.create({ cap, adId: 'bloque', ...more });

test('en la web no hay anuncios ni se ofrece nada', async () => {
  const ads = Ads.create({ cap: null, adId: undefined });
  await ads.check(); await ads.prepare();
  assert.equal(ads.can(), false);
  assert.equal(await ads.watch(), false);
});

test('la vida se gana al ver el anuncio completo, y se entrega cuando ya se cerró', async () => {
  const cap = phone({ showRewardVideoAd: { type: 'vida', amount: 1 } }), ads = make(cap);
  assert.equal(ads.can(), false);
  await ads.prepare();
  assert.equal(ads.can(), true);
  assert.deepEqual(cap.calls.find(c => c[0] === 'prepareRewardVideoAd')[1], { adId: 'bloque' });
  let got = null;
  const seen = ads.watch().then(r => { got = r; });
  await settle();
  assert.equal(got, null, 'el anuncio sigue en pantalla');
  cap.emit('onRewardedVideoAdDismissed'); await seen;
  assert.equal(got, true);
  assert.equal(ads.can(), false, 'cada anuncio sirve una vez');
});

test('cerrar el anuncio antes de tiempo no da vida', async () => {
  const cap = phone({ showRewardVideoAd: new Error('REWARDED_AD_CANCELLED') }), ads = make(cap);
  await ads.prepare();
  assert.equal(await ads.watch(), false);
  assert.equal(ads.can(), false);
});

test('solo pide anuncios aptos para todo público', async () => {
  const cap = phone(); await make(cap).prepare();
  assert.equal(cap.calls.find(c => c[0] === 'initialize')[1].maxAdContentRating, 'General');
});

test('donde la ley pide permiso, no carga nada hasta que el jugador responde', async () => {
  const cap = phone({ requestConsentInfo: ASK, showRewardVideoAd: {}, showConsentForm: { ...ASK, status: 'OBTAINED', canRequestAds: true } }), ads = make(cap);
  await ads.prepare();
  assert.equal(ads.can(), true, 'el botón se ofrece');
  assert.equal(cap.did('initialize') + cap.did('prepareRewardVideoAd') + cap.did('showConsentForm'), 0);
  const seen = ads.watch(); await settle(); await settle();
  cap.emit('onRewardedVideoAdDismissed');
  assert.equal(await seen, true);
  assert.deepEqual(cap.calls.map(c => c[0]), ['requestConsentInfo', 'showConsentForm', 'initialize', 'prepareRewardVideoAd', 'showRewardVideoAd']);
});

test('si con su respuesta no se pueden mostrar anuncios, deja de ofrecerlos', async () => {
  const cap = phone({ requestConsentInfo: ASK, showConsentForm: { ...ASK, status: 'OBTAINED', canRequestAds: false } }), ads = make(cap);
  await ads.prepare();
  assert.equal(await ads.watch(), false);
  await ads.prepare();
  assert.equal(ads.can(), false);
  assert.equal(cap.did('initialize'), 0);
});

test('sin internet no ofrece nada, y lo vuelve a intentar en la siguiente partida', async () => {
  const cap = phone({ requestConsentInfo: new Error('sin red') }), ads = make(cap);
  await ads.prepare();
  assert.equal(ads.can(), false);
  cap.answers.requestConsentInfo = FREE; cap.answers.prepareRewardVideoAd = new Error('sin anuncios');
  await ads.prepare();
  assert.equal(ads.can(), false);
  delete cap.answers.prepareRewardVideoAd;
  await ads.prepare();
  assert.equal(ads.can(), true);
  assert.equal(cap.did('initialize'), 1);
});

test('dos partidas seguidas no piden dos anuncios', async () => {
  const cap = phone(), ads = make(cap);
  await Promise.all([ads.prepare(), ads.prepare()]); await ads.prepare();
  assert.equal(cap.did('prepareRewardVideoAd'), 1);
});

test('un anuncio caduca a la hora: se cambia por otro', async () => {
  let clock = 0; const cap = phone(), ads = make(cap, { now: () => clock });
  await ads.prepare(); clock = 56 * 60e3;
  assert.equal(ads.can(), false);
  await ads.prepare();
  assert.equal(ads.can(), true);
  assert.equal(cap.did('prepareRewardVideoAd'), 2);
});

test('quien debe poder cambiar su respuesta tiene cómo hacerlo', async () => {
  const cap = phone({ requestConsentInfo: { ...FREE, status: 'OBTAINED', privacyOptionsRequirementStatus: 'REQUIRED' } }), ads = make(cap);
  assert.equal(await ads.check(), true);
  await ads.options();
  assert.equal(cap.did('showPrivacyOptionsForm'), 1);
  assert.equal(cap.did('requestConsentInfo'), 2, 'vuelve a leer la respuesta');
  assert.equal(await make(phone()).check(), false);
});

test('la vida por anuncio es una por partida, solo jugando solo y al perder la última', () => {
  assert.equal(Rules.canRevive({ mode: 'solo', lives: 0 }), true);
  assert.equal(Rules.canRevive({ mode: 'solo', lives: 0, revived: true }), false);
  assert.equal(Rules.canRevive({ mode: 'solo', lives: 1 }), false);
  assert.equal(Rules.canRevive({ mode: 'link', lives: 0 }), false);
});

test('si el anuncio falla después de dar el premio, el juego sigue y la vida cuenta', async () => {
  const cap = phone({ showRewardVideoAd: {} }), ads = make(cap);
  await ads.prepare();
  const seen = ads.watch(); await settle();
  cap.emit('onRewardedVideoAdFailedToShow');
  assert.equal(await Promise.race([seen, new Promise(r => setTimeout(r, 200, 'colgado'))]), true);
});

test('con mala conexión no deja al jugador esperando, y guarda el anuncio para después', async () => {
  let arrive; const cap = phone({ requestConsentInfo: ASK, showConsentForm: { ...ASK, status: 'OBTAINED', canRequestAds: true }, prepareRewardVideoAd: () => new Promise(r => { arrive = r; }) });
  const ads = make(cap, { patience: 20 });
  await ads.prepare();
  assert.equal(await Promise.race([ads.watch(), new Promise(r => setTimeout(r, 300, 'colgado'))]), false);
  assert.equal(cap.did('showRewardVideoAd'), 0);
  arrive({}); await settle();
  assert.equal(ads.can(), true);
});
