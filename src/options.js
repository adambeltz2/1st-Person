// The settings on the pause screen: sliders, switches, key bindings, full screen, text
// size, mute, and the accessibility switches that stay on this device.
import { createCaptions } from './captions.js';
import { applyPalette } from './palette.js';
import { QUALITY, levelFor, nextLevel } from './quality.js';
import { cleanBrightness } from './brightness.js';
import { BINDABLE_ACTIONS, bindingHint, isBindableCode, keyLabel, normalizeBindings, setBinding } from './keys.js';
import { PAD_ACTIONS, PAD_CANCEL_BUTTON, normalizePadBindings, padButtonLabel, setPadBinding } from './gamepad.js';

export const KEYBIND_HELP = 'Click a key, then press the new key. ESC cancels.';
export const PADBIND_HELP = 'Click a button, then press the new controller button. B cancels.';
// Accessibility switches that stay on this device, apart from the synced settings.
export const ACCESS_KEY = 'dust-and-bone-access-v1';

export function createOptions({
  els, state, settings, input, audio, readStorage, writeStorage, saveSettings, updateHudWeapons, applyGraphicsSettings, setBrightness,
}) {
  // Kept apart from the synced settings: these are about this player on this screen.
  let access = { captions: false, colorblind: false };
  const captions = createCaptions({ el: document.getElementById('caption'), enabled: () => access.captions });
  audio.onCue = (cue) => captions.show(cue);
  let muteTimeout = null;

  // Comfort controls on the pause screen: [element id, setting, slider units per 1.0].
  const SETTING_SLIDERS = [['set-sensitivity', 'sensitivity', 100], ['set-fov', 'fov', 1], ['set-ambience', 'ambience', 100], ['set-effects', 'effects', 100], ['set-music', 'music', 100], ['set-deadzone', 'deadzone', 100], ['set-controller-aim', 'controllerAim', 100]];
  const SETTING_TOGGLES = [['set-invert', 'invertY'], ['set-shake', 'reduceShake'], ['set-flash', 'reduceFlash'], ['set-grain', 'grain'], ['set-vibration', 'vibration'], ['set-toggle-aim', 'toggleAim'], ['set-toggle-sprint', 'toggleSprint']];
  const TEXT_SIZES = ['SMALL', 'NORMAL', 'LARGE'];
  const TEXT_SCALE = [0.9, 1, 1.15];

  function registerSettingControls() {
    for (const [id, key, scale] of SETTING_SLIDERS) {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        settings[key] = Number(el.value) / scale;
        audio.setLevels(settings.ambience, settings.effects);
        audio.setMusicLevel(settings.music);
        saveSettings();
        syncSettingsUI(false);
      });
    }
    access = { captions: false, colorblind: false, ...readStorage(ACCESS_KEY, null) };
    const slider = document.getElementById('set-brightness');
    const showBrightness = () => {
      const value = cleanBrightness(access.brightness);
      slider.value = value;
      slider.nextElementSibling.textContent = `${value}%`;
      setBrightness(value);
    };
    slider.addEventListener('input', () => {
      access.brightness = cleanBrightness(slider.value);
      writeStorage(ACCESS_KEY, access);
      showBrightness();
    });
    showBrightness();
    applyPalette(access.colorblind);
    const colorButton = document.getElementById('set-colorblind');
    const showColorSetting = () => { colorButton.textContent = access.colorblind ? 'ON' : 'OFF'; };
    showColorSetting();
    colorButton.addEventListener('click', () => {
      access.colorblind = !access.colorblind;
      applyPalette(access.colorblind);
      writeStorage(ACCESS_KEY, access);
      showColorSetting();
      updateHudWeapons();
      audio.ui();
    });
    const captionButton = document.getElementById('set-captions');
    const showCaptionSetting = () => { captionButton.textContent = access.captions ? 'ON' : 'OFF'; };
    showCaptionSetting();
    captionButton.addEventListener('click', () => {
      access.captions = !access.captions;
      if (!access.captions) captions.hide();
      writeStorage(ACCESS_KEY, access);
      showCaptionSetting();
      audio.ui();
    });
    // Left-handed touch layout: the walking stick moves to the right thumb and the
    // buttons mirror to the left side of the screen.
    const handButton = document.getElementById('set-lefthanded');
    const touchNote = document.getElementById('touch-note');
    const noteRight = touchNote ? touchNote.textContent : '';
    const noteLeft = noteRight.replace('left thumb, drag on the right', 'right thumb, drag on the left');
    const showHandSetting = () => {
      const on = !!access.leftHanded;
      if (handButton) { handButton.textContent = on ? 'ON' : 'OFF'; handButton.setAttribute('aria-pressed', String(on)); }
      const controls = document.getElementById('touch-controls');
      if (controls) controls.classList.toggle('left-handed', on);
      if (touchNote) touchNote.textContent = on ? noteLeft : noteRight;
    };
    showHandSetting();
    handButton?.addEventListener('click', () => {
      access.leftHanded = !access.leftHanded;
      writeStorage(ACCESS_KEY, access);
      showHandSetting();
      audio.ui();
    });
    for (const [id, key] of SETTING_TOGGLES) {
      document.getElementById(id).addEventListener('click', () => {
        settings[key] = !settings[key];
        if (key === 'toggleAim' && !settings.toggleAim) input.mouseAim = false;
        if (key === 'toggleSprint' && !settings.toggleSprint) input.sprintToggle = false;
        if (key === 'toggleAim') renderKeybinds();
        saveSettings();
        syncSettingsUI(false);
        applyGraphicsSettings();
        audio.ui();
      });
    }
    document.getElementById('set-quality').addEventListener('click', () => {
      setQuality(nextLevel(quality()));
      saveSettings();
      syncSettingsUI(false);
      audio.ui();
    });
    const textBtn = document.getElementById('set-textsize');
    if (textBtn) {
      textBtn.addEventListener('click', () => {
        settings.textSize = (Math.round(settings.textSize) + 1) % TEXT_SIZES.length;
        saveSettings();
        syncSettingsUI(false);
        audio.ui();
      });
    }
    if (els.btnFullscreen) els.btnFullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenUI);
  }

  // Fullscreen toggle on the pause screen. The browser keeps the state, so nothing is
  // saved. The row is hidden where the browser has no fullscreen.
  const fullscreenSupported = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  function isFullscreen() {
    return !!document.fullscreenElement;
  }
  function syncFullscreenUI() {
    if (!els.btnFullscreen) return;
    for (const el of [els.fullscreenLabel, els.btnFullscreen, els.hintFullscreen]) {
      if (el) el.classList.toggle('hidden', !fullscreenSupported);
    }
    const on = isFullscreen();
    els.btnFullscreen.textContent = on ? 'ON' : 'OFF';
    els.btnFullscreen.setAttribute('aria-pressed', String(on));
  }
  function toggleFullscreen() {
    if (!fullscreenSupported) return;
    const req = isFullscreen()
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    if (req && req.catch) req.catch(() => {}); // a refused request leaves fullscreen off
    audio.ui();
  }

  // The graphics level in use on this device.
  let previewLevel = null; // the level the Optimize test is timing
  const quality = () => previewLevel || levelFor(access.quality, settings, access.autoQuality);
  function preview(level) {
    previewLevel = level;
    applyGraphicsSettings();
  }
  // What the quiet check found. It never counts as the player's own choice.
  function suggestQuality(level) {
    access.autoQuality = level;
    writeStorage(ACCESS_KEY, access);
  }
  const needsQuietCheck = () => !access.quality && !access.autoQuality && !settings.lowQuality;
  function setQuality(level) {
    access.quality = level;
    settings.lowQuality = level === 'low';
    writeStorage(ACCESS_KEY, access);
  }

  function showQuality() {
    const button = document.getElementById('set-quality');
    button.textContent = QUALITY[quality()].label;
    button.setAttribute('aria-label', `Graphics quality: ${QUALITY[quality()].label}`);
  }

  function applyTextSize() {
    const size = Math.max(0, Math.min(TEXT_SIZES.length - 1, Math.round(settings.textSize)));
    document.documentElement.style.setProperty('--text-scale', String(TEXT_SCALE[size]));
    const btn = document.getElementById('set-textsize');
    if (btn) {
      btn.textContent = TEXT_SIZES[size];
      btn.setAttribute('aria-label', `Text size: ${TEXT_SIZES[size]}`);
    }
  }

  // Key bindings on the pause screen. Click a key, press the new key, and the
  // hints across the HUD and Field Manual update. ESC cancels the change.
  let keyCapture = null;

  function applyKeyLabels() {
    for (const el of document.querySelectorAll('[data-key]')) {
      const text = bindingHint(settings.bindings, el.dataset.key);
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function renderKeybinds() {
    if (!els.keybindGrid) return;
    const rows = BINDABLE_ACTIONS.map(({ id, label }) => {
      const capturing = keyCapture === id;
      return `<div><button type="button" class="keybind-btn${capturing ? ' capturing' : ''}" data-action="${id}" aria-label="Change the key for ${label}">${capturing ? 'PRESS A KEY' : keyLabel(settings.bindings[id])}</button><span>${label}</span></div>`;
    });
    rows.push(
      '<div><kbd>MOUSE</kbd><span>Aim</span></div>',
      '<div><kbd>LMB</kbd><span>Shoot</span></div>',
      `<div><kbd>${settings.toggleAim ? 'RMB' : 'HOLD RMB'}</kbd><span>Aim down sights</span></div>`,
      '<div><kbd>1–4 / WHEEL</kbd><span>Swap gun</span></div>'
    );
    els.keybindGrid.innerHTML = rows.join('');
    renderPadbinds();
  }

  function focusKeybind(action) {
    if (!els.keybindGrid) return;
    const btn = els.keybindGrid.querySelector(`[data-action="${action}"]`);
    if (btn) btn.focus({ preventScroll: true });
  }

  function startKeyCapture(action) {
    keyCapture = action;
    renderKeybinds();
    if (els.keybindNote) els.keybindNote.textContent = 'Press the new key now. ESC cancels.';
    focusKeybind(action);
  }

  function onKeyCapture(e) {
    if (!keyCapture || state.mode !== 'paused') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || e.isComposing) return;
    const code = e.code || '';
    const action = keyCapture;
    if (code === 'Escape') {
      keyCapture = null;
      if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
      renderKeybinds();
      focusKeybind(action);
      return;
    }
    if (!isBindableCode(code)) {
      if (els.keybindNote) els.keybindNote.textContent = 'That key cannot be used. Press another key, or ESC to cancel.';
      return;
    }
    settings.bindings = setBinding(settings.bindings, action, code);
    keyCapture = null;
    if (els.keybindNote) els.keybindNote.textContent = KEYBIND_HELP;
    saveSettings();
    syncSettingsUI(false);
    renderKeybinds();
    updateHudWeapons();
    focusKeybind(action);
    audio.ui();
  }

  function resetKeybindings() {
    settings.bindings = normalizeBindings({});
    keyCapture = null;
    saveSettings();
    syncSettingsUI(false);
    renderKeybinds();
    updateHudWeapons();
    if (els.keybindNote) els.keybindNote.textContent = 'Keys reset to defaults.';
    if (els.btnKeyReset) els.btnKeyReset.focus({ preventScroll: true });
    audio.ui();
  }

  function syncSettingsUI(showIndicator = false) {
    for (const [id, key, scale] of SETTING_SLIDERS) {
      const el = document.getElementById(id);
      el.value = String(Math.round(settings[key] * scale));
      el.nextElementSibling.textContent = key === 'fov' ? `${el.value}°` : `${el.value}%`;
    }
    for (const [id, key] of SETTING_TOGGLES) {
      const el = document.getElementById(id);
      el.textContent = settings[key] ? 'ON' : 'OFF';
      el.setAttribute('aria-pressed', String(settings[key]));
    }
    els.volumeSlider.value = String(Math.round(audio.volume * 100));
    els.btnMuteToggle.textContent = audio.muted ? 'SOUND OFF' : 'SOUND ON';
    if (showIndicator) {
      els.muteIndicator.textContent = audio.muted ? 'SOUND OFF' : 'SOUND ON';
      els.muteIndicator.classList.remove('hidden');
      clearTimeout(muteTimeout);
      muteTimeout = setTimeout(() => els.muteIndicator.classList.add('hidden'), 1300);
    }
    showQuality();
    applyKeyLabels();
    applyPadLabels();
    applyGraphicsSettings();
    applyTextSize();
    syncFullscreenUI();
  }
  function toggleMute() {
    audio.init();
    audio.setMuted(!audio.muted);
    saveSettings();
    syncSettingsUI(true);
  }

  // Controller buttons on the pause screen: pick an action, press the new button.
  // The button that goes back (B) cancels the change.
  let padCapture = null;

  function applyPadLabels() {
    const bindings = normalizePadBindings(settings.padBindings);
    for (const el of document.querySelectorAll('[data-pad]')) {
      const text = padButtonLabel(bindings[el.dataset.pad]);
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function renderPadbinds() {
    applyPadLabels();
    if (!els.padbindGrid) return;
    const bindings = normalizePadBindings(settings.padBindings);
    const rows = PAD_ACTIONS.map(({ id, label }) => {
      const capturing = padCapture === id;
      return `<div><button type="button" class="keybind-btn${capturing ? ' capturing' : ''}" data-pad-action="${id}" aria-label="Change the controller button for ${label}">${capturing ? 'PRESS A BUTTON' : padButtonLabel(bindings[id])}</button><span>${label}</span></div>`;
    });
    els.padbindGrid.innerHTML = rows.join('');
  }

  function focusPadbind(action) {
    if (!els.padbindGrid) return;
    const btn = els.padbindGrid.querySelector(`[data-pad-action="${action}"]`);
    if (btn) btn.focus({ preventScroll: true });
  }

  function startPadCapture(action) {
    padCapture = action;
    renderPadbinds();
    if (els.padbindNote) els.padbindNote.textContent = 'Press the new controller button now. B cancels.';
    focusPadbind(action);
  }

  // Called for a new controller button press. Returns true while a change is waiting.
  function onPadCapturePress(pressed) {
    if (!padCapture || state.mode !== 'paused') return false;
    const action = padCapture;
    if (pressed === PAD_CANCEL_BUTTON) {
      padCapture = null;
      if (els.padbindNote) els.padbindNote.textContent = PADBIND_HELP;
      renderPadbinds();
      focusPadbind(action);
      return true;
    }
    settings.padBindings = setPadBinding(settings.padBindings, action, pressed);
    padCapture = null;
    if (els.padbindNote) els.padbindNote.textContent = PADBIND_HELP;
    saveSettings();
    syncSettingsUI(false);
    renderPadbinds();
    focusPadbind(action);
    audio.ui();
    return true;
  }

  function resetPadbindings() {
    settings.padBindings = normalizePadBindings({});
    padCapture = null;
    saveSettings();
    syncSettingsUI(false);
    renderPadbinds();
    if (els.padbindNote) els.padbindNote.textContent = 'Controller buttons reset to defaults.';
    if (els.btnPadReset) els.btnPadReset.focus({ preventScroll: true });
    audio.ui();
  }

  // Leaving the pause screen forgets a key or controller button that was waiting to be pressed.
  function cancelKeyCapture() {
    keyCapture = null;
    padCapture = null;
  }

  // Apply accessibility switches from an imported save code.
  function applyAccess(patch) {
    if (typeof patch?.colorblind === 'boolean') access.colorblind = patch.colorblind;
    if (typeof patch?.captions === 'boolean') access.captions = patch.captions;
    writeStorage(ACCESS_KEY, access);
    applyPalette(access.colorblind);
    if (!access.captions) captions.hide();
    const colorButton = document.getElementById('set-colorblind');
    if (colorButton) colorButton.textContent = access.colorblind ? 'ON' : 'OFF';
    const captionButton = document.getElementById('set-captions');
    if (captionButton) captionButton.textContent = access.captions ? 'ON' : 'OFF';
    updateHudWeapons();
  }

  return { preview, suggestQuality, needsQuietCheck, registerSettingControls, renderKeybinds, startKeyCapture, onKeyCapture, resetKeybindings, startPadCapture, onPadCapturePress, resetPadbindings, syncSettingsUI, toggleMute, cancelKeyCapture, quality, setQuality, applyAccess };
}
