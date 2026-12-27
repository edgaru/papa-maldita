// Solo para GitHub Actions: se mete en la app del simulador para jugar mal a propósito y abrir el anuncio.
addEventListener('load', async () => {
  const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), at = () => document.body.dataset.s;
  const tap = () => ['pointerdown', 'pointerup'].forEach(t => $('stage').dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: 180, clientY: 600, pointerType: 'touch' })));
  for (const e of ['Loaded', 'FailedToLoad', 'Showed', 'FailedToShow', 'Reward']) Capacitor.addListener('AdMob', 'onRewardedVideoAd' + e, d => console.log('ANUNCIO ' + e + ' ' + JSON.stringify(d || {})));
  await wait(1500); $('play').click();
  for (let i = 0; i < 400; i++) {
    await wait(500);
    if (at() === 'ready' || at() === 'dead') tap();
    if (at() === 'over') { if (!$('adLife').hidden) { console.log('ANUNCIO ofrecido'); $('adLife').click(); return; } $('again').click(); }
  }
  console.log('ANUNCIO nunca se ofreció');
});
