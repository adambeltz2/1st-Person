// Keyboard only: title, Field Manual, pause, sliders, Field Arsenal, war map, end screen.
export default async function keyboard({ page, send, sessionId, until, key, check, reload, sleep }) {
  const tab = async (shift = false) => {
    const modifiers = shift ? 8 : 0;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Tab', key: 'Tab', modifiers }, sessionId);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Tab', key: 'Tab', modifiers }, sessionId);
  };
  const active = () => page(() => {
    const el = document.activeElement;
    if (!el) return '';
    if (el.id) return el.id;
    if (el.dataset && el.dataset.slot !== undefined) return `slot-${el.dataset.slot}`;
    return el.tagName;
  });
  const focusOn = async (id) => {
    const end = Date.now() + 120000;
    while (Date.now() < end) {
      if (await active() === id) return;
      await sleep(200);
    }
    throw new Error(`Timed out waiting for focus on ${id} (focus is on ${await active()})`);
  };
  const tabTo = async (id, limit = 40, shift = false) => {
    for (let i = 0; i < limit; i++) {
      if (await active() === id) return true;
      await tab(shift);
    }
    return (await active()) === id;
  };
  const inside = (sel) => page((s) => document.querySelector(s).contains(document.activeElement), sel);

  // Title: focus starts on Enter the Pit; Tab and Shift+Tab move; Space presses.
  await focusOn('btn-start');
  check('the title screen starts with focus on Enter the Pit', true);
  await tab();
  check('Tab moves focus to Level 0', await active() === 'btn-training');
  await tab();
  check('Tab moves focus on to Boss Practice', await active() === 'btn-practice');
  await tab();
  check('Tab moves focus on to Field Manual', await active() === 'btn-manual');
  await tab(true);
  await tab(true);
  await tab(true);
  check('Shift+Tab moves focus back', await active() === 'btn-start');
  await tab();
  await tab();
  await tab();
  await key('Space', ' ');
  await until(() => window.__game.state.manualOpen, 'the Field Manual to open');
  await focusOn('btn-manual-close');
  check('Space opens the Field Manual and focus moves inside it', true);
  await tab();
  check('Tab stays inside the Field Manual', await inside('#manual'));
  await key('Escape', 'Escape');
  await until(() => !window.__game.state.manualOpen, 'the Field Manual to close');
  await focusOn('btn-manual');
  check('Esc closes the Field Manual and gives focus back to its button', true);

  // Enter starts a run; P pauses; Tab reaches a slider; arrows change it.
  await tab(true);
  await tab(true);
  await tab(true);
  check('Shift+Tab goes back to Enter the Pit', await active() === 'btn-start');
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing' && !window.__game.state.prep, 'a run to start');
  await key('KeyP', 'p');
  await until(() => window.__game.state.mode === 'paused', 'the pause screen');
  await focusOn('btn-resume');
  check('P pauses and focus lands on Resume', true);
  const slid = await tabTo('set-sensitivity', 30);
  check('Tab reaches the Aim Speed slider', slid && await active() === 'set-sensitivity');
  const before = await page(() => ({ v: Number(document.querySelector('#set-sensitivity').value), s: window.__game.localSaveData().settings.sensitivity }));
  await key('ArrowRight', 'ArrowRight');
  await key('ArrowRight', 'ArrowRight');
  const after = await page(() => ({ v: Number(document.querySelector('#set-sensitivity').value), s: JSON.parse(localStorage.getItem('dust-and-bone-settings-v1')).sensitivity }));
  check('arrow keys move a focused slider and save the setting', after.v === before.v + 10 && Math.abs(after.s - after.v / 100) < 1e-9, JSON.stringify({ before, after }));
  await key('ArrowLeft', 'ArrowLeft');

  // Field Arsenal from pause: Enter opens, focus starts on the selected gun card, Esc goes back.
  await tabTo('btn-pause-inventory', 30, true);
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'inventory', 'the Field Arsenal');
  await until(() => { const el = document.activeElement; return !!el && el.classList.contains('loot-card') && el.dataset.slot === '0'; }, 'focus on the selected gun card').catch(() => {});
  check('Enter opens the Field Arsenal with focus on the selected gun card', await active() === 'slot-0', await active());
  for (let i = 0; i < 6; i++) await tab();
  check('Tab stays inside the Field Arsenal', await inside('#inventory'));
  await key('Escape', 'Escape');
  await until(() => window.__game.state.mode === 'paused', 'the arsenal to close');
  await focusOn('btn-pause-inventory');
  check('Esc closes the Field Arsenal and returns focus to its pause button', true);

  // Backspace also goes back from pause.
  await key('Backspace', 'Backspace');
  await until(() => window.__game.state.mode === 'playing', 'Backspace to resume');
  check('Backspace goes back from the pause screen to play', true);

  // Back to the title with the keyboard. Leaving from the title saves no run to continue.
  await key('KeyP', 'p');
  await until(() => window.__game.state.mode === 'paused', 'pause again');
  await focusOn('btn-resume');
  const reachedTitle = await tabTo('btn-pause-quit', 12);
  await key('Enter', 'Enter');
  check('Enter on Abandon Run asks to confirm first', await page(() => window.__game.state.pauseConfirm === 'quit' && document.querySelector('#btn-pause-quit').textContent === 'CONFIRM ABANDON' && !document.querySelector('#btn-pause-confirm-cancel').classList.contains('hidden')));
  await key('Escape', 'Escape');
  check('Esc cancels the confirm and stays on the pause screen', await page(() => window.__game.state.mode === 'paused' && !window.__game.state.pauseConfirm && document.querySelector('#btn-pause-quit').textContent === 'ABANDON RUN'));
  await key('Enter', 'Enter');
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'menu', 'the title from the pause screen');
  await focusOn('btn-start');
  check('Tab reaches Return to Title on the pause screen and Enter takes it', reachedTitle && true);

  // The war map: Tab moves between missions, Backspace closes it, Enter launches one.
  await page(() => localStorage.setItem('dust-and-bone-champion-v1', JSON.stringify({ since: '2026-01-01T00:00:00.000Z' })));
  await reload();
  await focusOn('btn-start');
  await tab();
  await tab();
  check('Tab reaches War Camp once champion', await active() === 'btn-camp');
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.prep, 'the war camp');
  const openTable = async () => {
    await page(() => {
      const g = window.__game;
      g.state.nearestPickup = g.pickups.find((p) => p.kind === 'wartable');
      g.tryInteract();
    });
    await until(() => window.__game.state.mode === 'warmap', 'the war map');
    await until(() => document.activeElement && document.activeElement.classList.contains('warmap-mission'), 'war map focus');
  };
  await openTable();
  const firstMission = await page(() => document.activeElement.dataset.mission);
  check('the war map opens with focus on the first mission', firstMission === 'hunt', String(firstMission));
  await tab();
  const secondMission = await page(() => document.activeElement.dataset.mission);
  check('Tab moves focus to the next mission', secondMission === 'hold', String(secondMission));
  for (let i = 0; i < 4; i++) await tab();
  check('Tab stays inside the war map', await inside('#warmap'));
  await key('Backspace', 'Backspace');
  await until(() => window.__game.state.mode === 'playing', 'Backspace to close the war map');
  check('Backspace closes the war map back to camp', true);
  await openTable();
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.war && window.__game.state.war.mission === 'hunt', 'a mission to launch');
  check('Enter launches the focused war map mission', true);

  // Leave the mission with the keyboard, start a Pit run, die and return to the title.
  await key('KeyP', 'p');
  await until(() => window.__game.state.mode === 'paused', 'pause on the mission');
  await focusOn('btn-resume');
  const reachedQuit = await tabTo('btn-pause-quit', 12);
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'menu', 'the title from the pause screen');
  await focusOn('btn-start');
  check('Enter on Return to Title goes back to the title', reachedQuit && true);
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing' && !window.__game.state.war, 'a Pit run');
  await page(() => window.__game.die());
  await until(() => window.__game.state.mode === 'dead', 'the death screen');
  await focusOn('btn-retry');
  check('an ended run focuses Rise Again', true);
  await sleep(900); // end screens ignore keys for a moment
  const reachedMenu = await tabTo('btn-death-menu', 10);
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'menu', 'the title after a run ends');
  await focusOn('btn-start');
  check('Tab reaches Return to Title on the end screen and Enter takes it', reachedMenu && true);
  check('the title works with the keyboard again after a run', await active() === 'btn-start');

  // Boss practice from the title also works with the keyboard.
  const reachedPractice = await tabTo('btn-practice', 10);
  await key('Enter', 'Enter');
  await until(() => !document.querySelector('#practice-panel').classList.contains('hidden'), 'the practice panel');
  for (let i = 0; i < 12 && !(await page(() => !!(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.fight))); i++) await tab();
  const fight = await page(() => document.activeElement.dataset.fight || '');
  check('Tab reaches a boss practice fight', reachedPractice && fight === 'tyrant', String(fight));
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'playing' && window.__game.state.practice === 'tyrant', 'the practice fight');
  await key('KeyP', 'p');
  await until(() => window.__game.state.mode === 'paused', 'pause in practice');
  await focusOn('btn-resume');
  const leftPractice = await tabTo('btn-pause-quit', 12);
  await key('Enter', 'Enter');
  await until(() => window.__game.state.mode === 'menu', 'the title from practice');
  await focusOn('btn-start');
  check('Enter on Return to Title leaves practice', leftPractice && true);
  await key('Escape', 'Escape');
  check('Esc on the title changes nothing', await page(() => window.__game.state.mode === 'menu'));
}
