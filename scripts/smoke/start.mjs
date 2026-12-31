// The title screen, starting a run and the first-run tips.
export default async function start({ page, until, key, check, reload, sleep }) {
  const linked = await page(() => ({ seed: document.querySelector('#seed-input').value, active: document.activeElement?.id }));
  check('a seed link fills the seed field and focuses Start', linked.seed === 'SMOKE LINK' && linked.active === 'btn-start', JSON.stringify(linked));
  const firstVisit = await page(() => ({
    hidden: document.querySelector('#whats-new').classList.contains('hidden'),
    marker: JSON.parse(localStorage.getItem('dust-and-bone-whats-new-v1') || 'null'),
    version: document.querySelector('#menu-version').textContent.replace(/^v/, ''),
  }));
  check('a first-time player sees no what-is-new note', firstVisit.hidden && firstVisit.marker === firstVisit.version, JSON.stringify(firstVisit));
  await until(() => window.__game.audio.musicDuck === 0, 'the music to be off on the title screen');
  check('no music plays on the title screen', true);
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a run to start');
  check('a run starts', true);
  // First-run tips: the first tip shows, and Skip tutorial turns tips off for good.
  await until(() => !document.querySelector('#tutorial-card').classList.contains('hidden'), 'the first tutorial tip', 10);
  const firstTip = await page(() => ({
    title: document.querySelector('#tut-title').textContent,
    keys: [...document.querySelectorAll('#tut-keys kbd')].map((k) => k.textContent),
  }));
  check('a new player sees the first tutorial tip', firstTip.title === 'MOVE' && firstTip.keys.includes('W A S D'), JSON.stringify(firstTip));
  await key('KeyP', 'p');
  const skipOffered = await page(() => window.__game.state.mode === 'paused' && !document.querySelector('#btn-tutorial-skip').classList.contains('hidden'));
  check('the pause screen offers to skip the tutorial', skipOffered);
  await page(() => document.querySelector('#btn-tutorial-skip').click());
  const skipped = await page(() => ({
    hidden: document.querySelector('#tutorial-card').classList.contains('hidden'),
    skipHidden: document.querySelector('#btn-tutorial-skip').classList.contains('hidden'),
    cloud: window.__game.localSaveData().settings.tutorialDone,
    stored: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1') || '{}').tutorialDone,
    mode: window.__game.state.mode,
  }));
  check('Skip tutorial turns tips off and saves the choice', skipped.hidden && skipped.skipHidden && skipped.cloud === true && skipped.stored === true && skipped.mode === 'paused', JSON.stringify(skipped));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'playing', 'the game to resume after skipping tips');

  await reload();
  const tipsAfterReload = await page(() => ({
    hidden: document.querySelector('#tutorial-card').classList.contains('hidden'),
    skipHidden: document.querySelector('#btn-tutorial-skip').classList.contains('hidden'),
    done: window.__game.localSaveData().settings.tutorialDone,
  }));
  check('skipped tutorial tips stay off after a reload', tipsAfterReload.hidden && tipsAfterReload.skipHidden && tipsAfterReload.done === true, JSON.stringify(tipsAfterReload));

  // What's New: a returning player sees the note once per version, with focus on Close.
  await page(() => localStorage.setItem('dust-and-bone-whats-new-v1', JSON.stringify('0.0.0')));
  await reload();
  const news = await page(() => ({
    open: window.__game.state.whatsNewOpen && !document.querySelector('#whats-new').classList.contains('hidden'),
    version: document.querySelector('#whats-new-version').textContent,
    lines: [...document.querySelectorAll('#whats-new-list li')].map((li) => li.textContent),
    focus: document.activeElement?.id,
    marker: JSON.parse(localStorage.getItem('dust-and-bone-whats-new-v1') || 'null'),
    gameVersion: document.querySelector('#menu-version').textContent.replace(/^v/, ''),
  }));
  check('a returning player sees what is new for this version', news.open && news.version === `v${news.gameVersion}` && news.lines.length > 0 && news.focus === 'btn-whats-new-close' && news.marker === news.gameVersion, JSON.stringify(news));
  await key('Escape', 'Escape');
  await sleep(200);
  check('Escape closes the what-is-new note', await page(() => !window.__game.state.whatsNewOpen && document.querySelector('#whats-new').classList.contains('hidden')));
  await reload();
  check('the what-is-new note does not show again for the same version', await page(() => !window.__game.state.whatsNewOpen && document.querySelector('#whats-new').classList.contains('hidden')));
}
