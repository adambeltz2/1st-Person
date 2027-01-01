// Keyboard, mouse, gamepad and pointer lock, with a fallback for embedded browsers.
import { clamp } from './render.js';
import { readPad } from './gamepad.js';
import { actionForCode, actionKeyLabel } from './keys.js';

export function createInput({
  els, state, input, settings, lookScale, player, meleeStrike, throwBomb, useRelic, useBootDash, cycleWeapon, tryInteract, startReload, tryJump, openPause, openInventory, closeManual, closeCodex, closeHistory, closeTransfer, closeWhatsNew, closeTrophies, closeBoard, resumeGame, closeMarket, closeBench, closeInventory, closeWarMap, endScreenReady, quitToTitle, cancelPauseConfirm, showToast, toggleMute, switchWeapon, dropHeld, renderInventory, audio, restartRun, continueEndless, startGame, onPadCapturePress,
}) {
  let lockTimer = null;

  // ---------------------------------------------------------------------------
  // Input and pointer lock (with a fallback for embedded browsers)
  // ---------------------------------------------------------------------------
  let padIndicatorTimeout = null;

  function showPadIndicator(text, ms = 2200) {
    if (!els.padIndicator) return;
    els.padIndicator.textContent = text;
    els.padIndicator.classList.remove('hidden');
    clearTimeout(padIndicatorTimeout);
    padIndicatorTimeout = setTimeout(() => els.padIndicator.classList.add('hidden'), ms);
  }

  // A full-screen page over the title or pause screen: codex, run history, trophies or save transfer.
  function openPage() {
    if (state.whatsNewOpen) return { root: els.whatsNew, close: closeWhatsNew };
    if (state.boardOpen) return { root: document.getElementById('board'), scroll: document.querySelector('#board .codex-wrap'), close: closeBoard };
    if (state.trophiesOpen) return { root: els.trophies, scroll: els.trophiesScroll, close: closeTrophies };
    if (state.codexOpen) return { root: els.codex, scroll: els.codexScroll, close: closeCodex };
    if (state.historyOpen) return { root: els.history, scroll: els.historyScroll, close: closeHistory };
    if (state.transferOpen) return { root: els.transfer, scroll: els.transferScroll, close: closeTransfer };
    return null;
  }

  // The overlay that currently takes input, or null while playing.
  function visibleScreen() {
    if (openPage()) return openPage().root;
    switch (state.mode) {
      case 'menu': return state.manualOpen ? els.manual : els.menu;
      case 'paused': return els.pause;
      case 'inventory': return els.inventory;
      case 'market': return els.market;
      case 'bench': return els.bench;
      case 'warmap': return els.warmap;
      case 'dead': return els.death;
      case 'echo': return els.echo;
      case 'sealed': return els.sealed;
      case 'victory': return els.victory;
      default: return null;
    }
  }

  // Buttons, gun cards and the volume slider that a controller can reach on the active screen.
  function padFocusable(root = visibleScreen()) {
    if (!root) return [];
    return [...root.querySelectorAll('button:not([disabled]), .loot-card[data-slot], input[type="range"]')]
      .filter((el) => el.getClientRects().length > 0);
  }

  // A focused button on the current screen, for keyboard activation with Enter.
  function activeScreenButton() {
    const root = visibleScreen();
    const el = document.activeElement;
    return root && el && el.tagName === 'BUTTON' && !el.disabled && root.contains(el) && el.getClientRects().length > 0 ? el : null;
  }

  function ensurePadFocus(force = false) {
    const root = visibleScreen();
    if (!root) return;
    const cands = padFocusable(root);
    if (!cands.length) return;
    if (!force && cands.includes(document.activeElement)) return;
    const primary = [...root.querySelectorAll('.btn-primary:not([disabled])')].find((el) => el.getClientRects().length > 0);
    const pick = (state.mode === 'inventory' && root.querySelector('.loot-card.selected'))
      || primary || cands[0];
    if (pick) pick.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------------------
  // Keyboard menus: Tab moves the focus ring, Enter or Space presses the focused
  // control, arrow keys move a focused slider. Gamepad focus works as before.
  // ---------------------------------------------------------------------------
  function isTextEntry(el) {
    return !!el && ((el.tagName === 'INPUT' && el.type !== 'range') || el.tagName === 'TEXTAREA');
  }

  // Everything a keyboard player can Tab to on the active screen.
  function keyFocusable(root = visibleScreen()) {
    if (!root) return [];
    return [...root.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]')]
      .filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length > 0);
  }

  function moveKeyFocus(dir) {
    const root = visibleScreen();
    if (!root) return;
    const list = keyFocusable(root);
    if (!list.length) return;
    const cur = document.activeElement;
    const i = list.indexOf(cur);
    const next = i < 0 ? list[dir > 0 ? 0 : list.length - 1] : list[(i + dir + list.length) % list.length];
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // Enter or Space on a focused button or card. Text fields keep their keys.
  function activateFocused(root, e) {
    if (e.repeat) return false;
    const el = document.activeElement;
    if (!el || !root.contains(el) || el.disabled) return false;
    if (el.tagName !== 'BUTTON' && el.getAttribute('role') !== 'button') return false;
    if (el.getClientRects().length === 0) return false;
    e.preventDefault();
    // A click that re-renders its screen replaces the focused node, so find it again after.
    const d = el.dataset;
    const key = el.id ? `#${el.id}` : d.slot !== undefined ? `.loot-card[data-slot="${d.slot}"]` : d.padKey ? `[data-pad-key="${d.padKey}"]` : d.item ? `[data-item="${d.item}"]` : d.mission ? `[data-mission="${d.mission}"]` : d.action ? `[data-action="${d.action}"]` : null;
    el.click();
    if (el.isConnected && el.getClientRects().length > 0) { el.focus({ preventScroll: true }); return true; }
    const nextRoot = visibleScreen();
    const next = key && nextRoot ? nextRoot.querySelector(key) : null;
    if (next && !next.disabled && next.getClientRects().length > 0) next.focus({ preventScroll: true });
    else syncScreenFocus(true); // closed, opened or changed screens: go at once, not on the next frame
    return true;
  }

  // Left and right (or down and up) move a focused slider by 5 steps of its own scale.
  function adjustFocusedSlider(code, e) {
    const el = document.activeElement;
    const root = visibleScreen();
    if (!root || !el || !root.contains(el) || el.tagName !== 'INPUT' || el.type !== 'range') return false;
    const dir = code === 'ArrowRight' || code === 'ArrowUp' ? 1 : code === 'ArrowLeft' || code === 'ArrowDown' ? -1 : 0;
    if (!dir) return false;
    e.preventDefault();
    const min = Number(el.min) || 0;
    const max = Number(el.max) || 100;
    const cur = Number(el.value) || 0;
    const next = clamp(cur + dir * 5, min, max);
    if (next !== cur) {
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }

  // Focus stays inside the open screen, and closing an overlay gives focus back to
  // the last control used on the screen behind it.
  const screenFocus = new WeakMap();
  const screenStack = [];
  let focusRoot = null;
  document.addEventListener('focusin', (e) => {
    const root = visibleScreen();
    if (root && root.contains(e.target)) screenFocus.set(root, e.target);
  });

  // `force` also runs when the screen did not change since the last frame: a key
  // sequence can open and close a screen between two frames.
  function syncScreenFocus(force = false) {
    const root = visibleScreen();
    if (!force && root === focusRoot) return;
    focusRoot = root;
    if (!root) {
      screenStack.length = 0;
      const el = document.activeElement;
      if (el && el !== document.body) el.blur();
      return;
    }
    const seen = screenStack.indexOf(root);
    if (seen >= 0) {
      screenStack.length = seen + 1;
      const saved = screenFocus.get(root);
      if (saved && saved.isConnected && saved.getClientRects().length > 0 && !saved.disabled) {
        if (saved !== document.activeElement) saved.focus({ preventScroll: true });
        return;
      }
    } else {
      screenStack.push(root);
    }
    // A new screen: its open code usually set a default already (a seed link on the
    // title, the first mission on the war map). Keep that, or pick a default.
    ensurePadFocus();
  }

  // Move the focus ring with the stick or D-pad. Left and right adjust a focused slider.
  function movePadFocus(dx, dy) {
    const root = visibleScreen();
    if (!root) return;
    const list = padFocusable(root);
    if (!list.length) return;
    const cur = document.activeElement;
    if (!list.includes(cur)) { ensurePadFocus(); return; }
    if (cur.matches('input[type="range"]') && dx !== 0) {
      // Use the slider's own limits: Aim Speed runs 20..300, while volume stops at 100.
      const min = Number(cur.min) || 0;
      const max = Number(cur.max) || 100;
      cur.value = String(clamp(Number(cur.value) + dx * 5, min, max));
      cur.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const cr = cur.getBoundingClientRect();
    const ccx = cr.left + cr.width / 2, ccy = cr.top + cr.height / 2;
    const inDir = (r) => (dx > 0 ? r.left >= cr.right - 4 : dx < 0 ? r.right <= cr.left + 4 : dy > 0 ? r.top >= cr.bottom - 4 : r.bottom <= cr.top + 4);
    let pool = list.filter((el) => el !== cur && inDir(el.getBoundingClientRect()));
    if (!pool.length) pool = list.filter((el) => el !== cur);
    let best = null, bestScore = Infinity;
    for (const el of pool) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const mainD = dx !== 0 ? Math.abs(cx - ccx) : Math.abs(cy - ccy);
      const crossD = dx !== 0 ? Math.abs(cy - ccy) : Math.abs(cx - ccx);
      const score = mainD + crossD * 2.4;
      if (score < bestScore) { best = el; bestScore = score; }
    }
    if (best) {
      best.focus({ preventScroll: true });
      best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  // Press the focused element. After a re-render, put the focus back on the same control or card.
  function padActivate() {
    const root = visibleScreen();
    if (!root) return;
    let cands = padFocusable(root);
    if (!cands.includes(document.activeElement)) { ensurePadFocus(true); cands = padFocusable(root); }
    const el = document.activeElement;
    if (!el || !cands.includes(el) || el.matches('input[type="range"]')) return;
    const key = el.id ? `#${el.id}` : el.dataset.slot !== undefined ? `.loot-card[data-slot="${el.dataset.slot}"]` : el.dataset.padKey ? `[data-pad-key="${el.dataset.padKey}"]` : null;
    el.click();
    if (key) {
      requestAnimationFrame(() => {
        const r2 = visibleScreen();
        const next = r2 && r2.querySelector(key);
        if (next && !next.disabled && next.getClientRects().length) next.focus({ preventScroll: true });
        else ensurePadFocus(true);
      });
    }
  }

  function padMenuNav(dt, pad) {
    let dx = 0, dy = 0;
    if (pad.navY) dy = pad.navY;
    else if (pad.navX) dx = pad.navX;
    if (!dx && !dy) { input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0; return; }
    const changed = dx !== input.padNavX || dy !== input.padNavY;
    input.padNavX = dx; input.padNavY = dy;
    if (changed) { movePadFocus(dx, dy); input.padNavTimer = 0.36; return; }
    input.padNavTimer -= dt;
    if (input.padNavTimer <= 0) { movePadFocus(dx, dy); input.padNavTimer = 0.13; }
  }

  function padModeOn() {
    if (input.mode === 'gamepad') return;
    input.mode = 'gamepad';
    document.body.classList.add('pad-active');
    state.pointerFallback = false;
    els.lookNote.classList.add('hidden');
    if (state.mode === 'playing') {
      // Controller play never takes pointer lock. Drop the mouse lock without pausing.
      state.prevHadLock = false;
      if (document.pointerLockElement === els.canvas) {
        try { document.exitPointerLock(); } catch (err) { /* ignore */ }
      }
      state.locked = false;
      document.body.classList.remove('playing-cursor');
      input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0;
    } else {
      ensurePadFocus();
    }
  }

  function padModeOff() {
    if (input.mode !== 'gamepad') return;
    input.mode = 'kbm';
    document.body.classList.remove('pad-active');
  }

  function handlePadInput(dt, pad) {
    if (state.mode === 'playing') {
      if (pad.aim) input.padAim = !input.padAim;
      if (pad.sprint) input.padAim = false;
      const look = settings.sensitivity * settings.controllerAim * lookScale() * dt;
      if (pad.lookX) player.yaw -= pad.lookX * 2.7 * look;
      if (pad.lookY) player.pitch = clamp(player.pitch - pad.lookY * (settings.invertY ? -1.9 : 1.9) * look, -1.48, 1.48);
      if (pad.melee) meleeStrike();
      if (pad.bomb) throwBomb();
      if (pad.relic) useRelic();
      if (pad.dash) useBootDash();
      if (pad.next) cycleWeapon(1);
      if (pad.prev) cycleWeapon(-1);
      if (pad.interact) tryInteract();
      if (pad.reload) startReload();
      if (pad.jump) tryJump();
      if (pad.fire) {
        if (pad.fireJust) input.fireJustPressed = true;
        input.fireHeld = true;
      } else if (!input.mouseFireHeld) {
        input.fireHeld = false;
      }
      if (state.mode !== 'playing') return;
      if (pad.pause) { openPause(); return; }
      if (pad.arsenal) { openInventory(); return; }
      return;
    }
    // Codex and run history: B or START closes, the stick or D-pad scrolls, A presses the focused button.
    const page = openPage();
    if (page) {
      if (pad && (pad.back || pad.pause)) { page.close(); return; }
      if (pad && pad.navY && page.scroll) page.scroll.scrollTop += pad.navY * 640 * dt;
      if (pad && pad.confirm) padActivate();
      input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0;
      return;
    }
    // Field manual: the stick or D-pad scrolls the text. A presses the Close button, B or START goes back.
    if (state.mode === 'menu' && state.manualOpen) {
      if (pad && (pad.back || pad.pause)) { closeManual(); return; }
      if (pad && pad.navY && els.manualScroll) els.manualScroll.scrollTop += pad.navY * 640 * dt;
      if (pad && pad.confirm) padActivate();
      input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0;
      return;
    }
    if (pad && (pad.navX || pad.navY)) padMenuNav(dt, pad);
    else { input.padNavTimer = 0; input.padNavX = 0; input.padNavY = 0; }
    if (state.mode === 'menu') {
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'paused') {
      if (pad && (pad.pause || pad.back)) { if (!cancelPauseConfirm()) resumeGame(); return; }
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'market') {
      if (pad && (pad.back || pad.pause)) { closeMarket(); return; }
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'warmap') {
      if (pad && (pad.back || pad.pause)) { closeWarMap(); return; }
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'bench') {
      if (pad && (pad.back || pad.pause)) { closeBench(); return; }
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'inventory') {
      if (pad && (pad.arsenal || pad.pause || pad.back)) { closeInventory(); return; }
      if (pad && pad.confirm) padActivate();
      return;
    }
    if (state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'victory') {
      if (!endScreenReady()) return;
      if (pad && pad.back) { quitToTitle(); return; }
      if (pad && pad.confirm) padActivate();
    }
  }

  function pollGamepad(dt) {
    syncScreenFocus();
    let pads = null;
    try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (err) { pads = null; }
    const pad = readPad(pads, input.padButtons, { deadzone: settings.deadzone, padBindings: settings.padBindings });
    if (!pad) {
      if (input.pad) { if (!input.mouseFireHeld) input.fireHeld = false; }
      input.pad = null;
      input.padButtons = [];
      return;
    }
    if (pad.any) padModeOn();
    let captured = false;
    if (onPadCapturePress) {
      for (let i = 0; i < pad.buttons.length; i++) {
        if (!pad.buttons[i] || input.padButtons[i]) continue;
        captured = onPadCapturePress(i);
        break;
      }
    }
    input.padButtons = pad.buttons;
    if (captured) {
      input.pad = null;
      return;
    }
    if (input.mode === 'gamepad') {
      input.pad = pad;
      handlePadInput(dt, pad);
    } else {
      input.pad = null;
    }
  }

  function clearKeys() {
    for (const k in input.keys) delete input.keys[k];
    input.sprintToggle = false;
  }

  function lockUnavailable() {
    if (state.mode !== 'playing' || state.locked || state.pointerFallback) return;
    clearTimeout(lockTimer);
    state.pointerFallback = true;
    els.lookNote.classList.remove('hidden');
    els.lookClick.classList.toggle('hidden', !input.clickToLook);
    els.lookBlocked.classList.toggle('hidden', !!input.clickToLook);
    document.body.classList.add('playing-cursor');
    if (!input.clickToLook) showToast(`Mouse capture is blocked here. Move the mouse over the screen to aim. Press ${actionKeyLabel(settings, 'pause')} to pause.`, 3500);
  }

  function requestLock() {
    if (state.mode !== 'playing' || input.mode === 'gamepad' || state.touch) return;
    state.pointerFallback = false;
    els.lookNote.classList.add('hidden');
    let promise = null;
    try {
      promise = els.canvas.requestPointerLock();
    } catch (err) {
      lockUnavailable();
      return;
    }
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => lockUnavailable());
    }
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => {
      if (state.mode === 'playing' && !state.locked) lockUnavailable();
    }, 800);
  }

  // In fallback aim mode, a click on the game view tries the mouse lock again. If the
  // browser still refuses, the fallback stays on and the click still fires.
  function retryPointerLock() {
    if (state.mode !== 'playing' || state.locked || input.mode === 'gamepad') return;
    try {
      const promise = els.canvas.requestPointerLock();
      if (promise && typeof promise.catch === 'function') promise.catch(() => {});
    } catch (err) { /* stay in fallback aim mode */ }
  }

  function handlePointerLockChange() {
    const isLocked = document.pointerLockElement === els.canvas;
    state.locked = isLocked;
    if (isLocked) {
      if (state.mode !== 'playing') {
        document.body.classList.remove('playing-cursor');
        try { document.exitPointerLock(); } catch (err) { /* ignore */ }
        return;
      }
      clearTimeout(lockTimer);
      state.pointerFallback = false;
      state.prevHadLock = true;
      input.clickToLook = false;
      els.lookNote.classList.add('hidden');
      document.body.classList.add('playing-cursor');
    } else if (state.mode === 'playing' && state.prevHadLock) {
      state.prevHadLock = false;
      // A controller takes over without pausing: it never uses pointer lock.
      if (input.mode === 'gamepad') {
        state.locked = false;
        document.body.classList.remove('playing-cursor');
        return;
      }
      openPause();
    } else if (state.mode !== 'playing') {
      state.prevHadLock = false;
    }
  }

  // Without mouse capture the cursor stops at the screen edge, and turning would stop
  // with it. A cursor resting near a side keeps turning that way.
  let cursorX = null;
  function edgeTurn(dt) {
    if (state.mode !== 'playing' || state.locked || !state.pointerFallback || cursorX === null) return;
    const width = window.innerWidth;
    const margin = Math.min(100, width * 0.1);
    const push = cursorX > width - margin ? (cursorX - (width - margin)) / margin
      : cursorX < margin ? (cursorX - margin) / margin : 0;
    player.yaw -= Math.max(-1, Math.min(1, push)) * 2.6 * dt * settings.sensitivity * lookScale();
  }

  function forgetCursor() { cursorX = null; }

  function onMouseMove(e) {
    cursorX = e.clientX;
    if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0.5) padModeOff();
    if (state.mode !== 'playing') return;
    if (!state.locked && !state.pointerFallback) return;
    const sens = 0.0021 * (state.locked ? 1 : 1.2) * settings.sensitivity * lookScale();
    player.yaw -= (e.movementX || 0) * sens;
    player.pitch = clamp(player.pitch - (e.movementY || 0) * sens * (settings.invertY ? -1 : 1), -1.48, 1.48);
  }

  function onMouseDown(e) {
    padModeOff();
    if (state.mode !== 'playing' || state.time < (state.fireGuardUntil || 0)) return;
    const onGui = e.target === els.canvas || e.target === document.body;
    const active = state.locked || (state.pointerFallback && onGui);
    if (!active) {
      // A click on the game view takes the mouse back after controller play.
      if (onGui) requestLock();
      return;
    }
    // After an Esc resume the first click only takes the mouse back: it does not shoot.
    if (state.pointerFallback && onGui && input.clickToLook) {
      input.clickToLook = false;
      els.lookClick.classList.add('hidden');
      els.lookBlocked.classList.remove('hidden');
      retryPointerLock();
      return;
    }
    // A refused lock request (often just after Esc) must not turn capture off for good.
    if (state.pointerFallback && onGui) retryPointerLock();
    if (e.button === 0) {
      input.mouseFireHeld = true;
      input.fireHeld = true;
      input.fireJustPressed = true;
      e.preventDefault();
    } else if (e.button === 2) {
      input.mouseAim = settings.toggleAim ? !input.mouseAim : true;
      e.preventDefault();
    }
  }

  function onMouseUp(e) {
    if (e.button === 2 && !settings.toggleAim) input.mouseAim = false;
    if (e.button === 0) {
      input.mouseFireHeld = false;
      input.fireHeld = !!(input.pad && input.pad.fire);
    }
  }

  function onWheel(e) {
    padModeOff();
    if (state.mode !== 'playing') return;
    // Normalise to pixels (lines and pages become a pixel amount).
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dy = e.deltaY * unit;
    const dx = e.deltaX * unit;
    // Trackpads also send sideways swipes, which must not change the gun.
    if (Math.abs(dy) < 0.5 || Math.abs(dy) <= Math.abs(dx)) return;
    e.preventDefault();
    const now = performance.now();
    // One gesture (or one mouse notch) moves one gun: a short quiet gap starts a new gesture,
    // and the rest of the same swipe, including its inertial tail, is ignored.
    if (now - input.wheelAt > 180) { input.wheelAcc = 0; input.wheelSwitched = false; }
    input.wheelAt = now;
    if (input.wheelSwitched) return;
    input.wheelAcc += dy;
    if (Math.abs(input.wheelAcc) < 20) return;
    const dir = input.wheelAcc > 0 ? 1 : -1;
    input.wheelAcc = 0;
    input.wheelSwitched = true;
    cycleWeapon(dir);
  }

  function keyCodeOf(e) {
    if (e.code) return e.code;
    const k = e.key || '';
    if (k.length === 1) {
      if (k >= '0' && k <= '9') return `Digit${k}`;
      if (k >= 'a' && k <= 'z') return `Key${k.toUpperCase()}`;
      if (k >= 'A' && k <= 'Z') return `Key${k}`;
      if (k === ' ') return 'Space';
    }
    if (k === 'Esc') return 'Escape';
    return k;
  }

  function onKeyDown(e) {
    padModeOff();
    const code = keyCodeOf(e);
    const onEndScreen = state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'victory';
    if (onEndScreen && (e.repeat || !endScreenReady())) {
      e.preventDefault(); // also stops Space or Enter from pressing the focused button
      return;
    }
    // Keyboard movement on whichever screen is open.
    const root = visibleScreen();
    if (root) {
      if (code === 'Tab') { e.preventDefault(); moveKeyFocus(e.shiftKey ? -1 : 1); return; }
      if (adjustFocusedSlider(code, e)) return;
      if ((code === 'Enter' || code === 'Space') && !isTextEntry(document.activeElement) && !(root === els.manual && code === 'Space')) {
        if (activateFocused(root, e)) return;
      }
    }
    const reading = openPage();
    if (reading) {
      if (code === 'Escape' || (code === 'Backspace' && !isTextEntry(document.activeElement))) { e.preventDefault(); reading.close(); syncScreenFocus(true); return; }
      if (isTextEntry(document.activeElement)) return; // keep typing in the save code box
      if (code === 'Enter' || code === 'Space') {
        const button = activeScreenButton();
        if (button) { e.preventDefault(); button.click(); return; }
      }
      if (reading.scroll) {
        const step = reading.scroll.clientHeight * 0.85;
        let delta = 0;
        if (code === 'ArrowDown') delta = 70;
        else if (code === 'ArrowUp') delta = -70;
        else if (code === 'PageDown' || code === 'Space') delta = e.shiftKey ? -step : step;
        else if (code === 'PageUp') delta = -step;
        else if (code === 'Home') delta = -Infinity;
        else if (code === 'End') delta = Infinity;
        if (delta !== 0) {
          e.preventDefault();
          if (delta === -Infinity) reading.scroll.scrollTop = 0;
          else if (delta === Infinity) reading.scroll.scrollTop = reading.scroll.scrollHeight;
          else reading.scroll.scrollTop += delta;
        }
      }
      return;
    }
    if (state.mode === 'playing') {
      const action = actionForCode(settings.bindings, code);
      if (code === 'Escape') {
        if (document.pointerLockElement === els.canvas) { try { document.exitPointerLock(); } catch (err) { /* ignore */ } }
        else { e.preventDefault(); openPause(); }
        return;
      }
      if (action) e.preventDefault();
      if (action === 'pause') { if (!e.repeat) openPause(); return; }
      if (action === 'arsenal') { openInventory(); return; }
      if (action === 'mute') { if (!e.repeat) toggleMute(); return; }
      if (action === 'reload') { if (!e.repeat) startReload(); return; }
      if (action === 'interact') { if (!e.repeat) tryInteract(); return; }
      if (action === 'melee') { if (!e.repeat) meleeStrike(); return; }
      if (action === 'bomb') { if (!e.repeat) throwBomb(); return; }
      if (action === 'relic') { if (!e.repeat) useRelic(); return; }
      if (action === 'dash') { if (!e.repeat) useBootDash(); return; }
      if (action === 'jump') { if (!e.repeat) tryJump(); return; }
      if (action === 'sprint' && settings.toggleSprint) {
        if (!e.repeat) input.sprintToggle = !input.sprintToggle;
        return;
      }
      if (action === 'forward' || action === 'back' || action === 'left' || action === 'right' || action === 'sprint') {
        input.keys[code] = true;
        return;
      }
      if (code === 'Tab') { e.preventDefault(); return; }
      // X drops the gun in your hands, unless you have given X to another action.
      if (code === 'KeyX' && !e.repeat) { dropHeld(); return; }
      if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        if (n >= 1 && n <= 4 && !e.repeat) switchWeapon(n - 1);
      }
      return;
    }
    if (state.mode === 'paused') {
      const action = actionForCode(settings.bindings, code);
      if (code === 'Escape' || code === 'Backspace' || action === 'pause') {
        e.preventDefault();
        // Back first cancels the confirm on RESTART RUN or ABANDON RUN.
        if (cancelPauseConfirm()) { syncScreenFocus(true); return; }
        // Browsers will not hand over the mouse from an Esc press, so a click has to.
        input.clickToLook = code === 'Escape';
        resumeGame();
        syncScreenFocus(true);
        return;
      }
      if (action === 'arsenal') { e.preventDefault(); openInventory(); return; }
      if (action === 'mute') { if (!e.repeat) toggleMute(); return; }
      return;
    }
    if (state.mode === 'market') {
      const action = actionForCode(settings.bindings, code);
      if (code === 'Escape' || code === 'Backspace' || (action === 'interact' && !e.repeat)) { e.preventDefault(); closeMarket(); syncScreenFocus(true); }
      return;
    }
    if (state.mode === 'warmap') {
      if (code === 'Escape' || code === 'Backspace') { e.preventDefault(); closeWarMap(); syncScreenFocus(true); }
      return;
    }
    if (state.mode === 'bench') {
      const action = actionForCode(settings.bindings, code);
      if (code === 'Escape' || code === 'Backspace' || (action === 'interact' && !e.repeat)) { e.preventDefault(); closeBench(); syncScreenFocus(true); }
      return;
    }
    if (state.mode === 'inventory') {
      const action = actionForCode(settings.bindings, code);
      if (code === 'Escape' || code === 'Backspace') { e.preventDefault(); closeInventory(); syncScreenFocus(true); return; }
      if (action === 'arsenal') { e.preventDefault(); closeInventory(); syncScreenFocus(true); return; }
      if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        if (n >= 1 && n <= 4 && player.weapons[n - 1]) {
          state.selectedSlot = n - 1;
          renderInventory();
          audio.ui();
        }
      }
      return;
    }
    if (state.mode === 'dead' || state.mode === 'sealed' || state.mode === 'victory') {
      if (code === 'Enter') {
        e.preventDefault();
        const button = activeScreenButton();
        if (button) button.click();
        else if (state.mode === 'victory') continueEndless();
        else restartRun();
        syncScreenFocus(true);
        return;
      }
      if (code === 'KeyR' && state.mode !== 'victory') { e.preventDefault(); restartRun(); syncScreenFocus(true); return; }
      if (code === 'Escape' || code === 'Backspace') { quitToTitle(); syncScreenFocus(true); }
      return;
    }
    // Title screen and field manual.
    if (state.manualOpen) {
      if (code === 'Escape' || code === 'Backspace') { e.preventDefault(); closeManual(); syncScreenFocus(true); return; }
      // Let readers scroll the manual. Space would otherwise click the focused Close button.
      if (els.manualScroll) {
        const page = els.manualScroll.clientHeight * 0.85;
        let delta = 0;
        if (code === 'ArrowDown') delta = 70;
        else if (code === 'ArrowUp') delta = -70;
        else if (code === 'PageDown' || code === 'Space') delta = e.shiftKey ? -page : page;
        else if (code === 'PageUp') delta = -page;
        else if (code === 'Home') delta = -Infinity;
        else if (code === 'End') delta = Infinity;
        if (delta !== 0) {
          e.preventDefault();
          if (delta === -Infinity) els.manualScroll.scrollTop = 0;
          else if (delta === Infinity) els.manualScroll.scrollTop = els.manualScroll.scrollHeight;
          else els.manualScroll.scrollTop += delta;
        }
      }
      return;
    }
    if (code === 'Enter' && state.mode === 'menu' && (document.activeElement === document.body || document.activeElement === els.seedInput)) {
      startGame();
      syncScreenFocus(true);
    }
  }

  function onKeyUp(e) {
    delete input.keys[keyCodeOf(e)];
  }

  return { ensurePadFocus, clearKeys, requestLock, pollGamepad, onKeyDown, onKeyUp, onMouseUp, showPadIndicator, handlePointerLockChange, lockUnavailable, onMouseMove, onMouseDown, onWheel, edgeTurn, forgetCursor };
}
