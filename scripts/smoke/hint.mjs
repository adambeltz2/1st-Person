// Low-quality hint: offered once in play, never turns the preset on without a click.
export default async function hint({ page, until, key, check, reload, startRun, sleep }) {
  const openHint = async () => {
    await until(() => window.__game.state.mode === 'playing', 'a run to start');
    await page(() => window.__game.offerLowQuality());
    await until(() => window.__game.state.mode === 'paused' && !document.querySelector('#lowq-hint').classList.contains('hidden'), 'the low-quality hint');
  };
  const state = () => page(() => ({
    mode: window.__game.state.mode,
    lowQuality: window.__game.localSaveData().settings.lowQuality,
    asked: window.__game.localSaveData().settings.lowQualitySuggested,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}'),
    hidden: document.querySelector('#lowq-hint').classList.contains('hidden'),
    toggle: document.querySelector('#set-quality').textContent,
    focus: document.activeElement && document.activeElement.id,
  }));

  await startRun();
  await openHint();
  const shown = await state();
  check('the hint opens paused and does not change low quality by itself', shown.lowQuality === false && shown.asked === false && shown.stored.lowQuality !== true, JSON.stringify(shown));
  check('the hint puts focus on Turn on', shown.focus === 'btn-lowq-on', JSON.stringify(shown));

  // Turn on: sets and saves the preset, hides the hint and goes back to play.
  await page(() => document.querySelector('#btn-lowq-on').click());
  await until(() => window.__game.state.mode === 'playing', 'play after Turn on');
  const on = await state();
  check('Turn on sets and saves low quality, hides the hint and returns to play', on.mode === 'playing' && on.lowQuality === true && on.asked === true && on.stored.lowQuality === true && on.stored.lowQualitySuggested === true && on.hidden && on.toggle === 'LOW', JSON.stringify(on));

  // Low quality off and the hint unanswered again, then Not now with the keyboard.
  await page(() => {
    const s = JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}');
    s.lowQuality = false;
    s.lowQualitySuggested = false;
    localStorage.setItem('dust-and-bone-settings-v1', JSON.stringify(s));
    localStorage.removeItem('dust-and-bone-access-v1'); // the device's quality choice
  });
  await reload();
  await startRun();
  await openHint();
  await key('Tab', 'Tab');
  const tabbed = await state();
  check('Tab moves focus to Not now', tabbed.focus === 'btn-lowq-later', JSON.stringify(tabbed));
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing', 'play after Not now');
  const later = await state();
  check('Not now keeps low quality off, saves the answer and returns to play', later.mode === 'playing' && later.lowQuality === false && later.asked === true && later.stored.lowQualitySuggested === true && later.hidden && later.toggle === 'HIGH', JSON.stringify(later));

  // The answer sticks: the hint is not offered again, even after a reload.
  await page(() => window.__game.offerLowQuality());
  await sleep(300);
  const again = await state();
  check('the hint is not offered again after Not now', again.mode === 'playing' && again.hidden, JSON.stringify(again));
  await reload();
  await startRun();
  await page(() => window.__game.offerLowQuality());
  await sleep(300);
  const persisted = await state();
  check('the saved answer keeps the hint away after a reload', persisted.mode === 'playing' && persisted.hidden, JSON.stringify(persisted));

  // A device set to High still gets the hint when a synced save says low quality.
  await page(() => {
    localStorage.setItem('dust-and-bone-settings-v1', JSON.stringify({ tutorialDone: true, lowQuality: true, lowQualitySuggested: false }));
    localStorage.setItem('dust-and-bone-access-v1', JSON.stringify({ quality: 'high' }));
  });
  await reload();
  await startRun();
  await page(() => window.__game.offerLowQuality());
  await sleep(300);
  check('the hint goes by the quality in use, not the synced setting', !(await state()).hidden);
}
