// Captions: short lines for the sounds that carry game information, for players who
// cannot hear them. The sound engine names a cue; these are the words for it.

export const CAPTIONS = {
  lastBell: '[Last Bell · 10 seconds left]',
  lastFive: '[Bell ringing fast · 5 seconds left]',
  gateSealed: '[Stone grinds · the gate seals]',
  roar: '[A champion roars]',
  fuse: '[A fuse beeps nearby · get clear]',
  sigilPower: '[Sigil power fires]',
  sigilReady: '[Sigil power ready]',
};
export const CAPTION_MS = 2500;

export function createCaptions({ el, enabled }) {
  let timer = null;
  let shown = '';

  function hide() {
    clearTimeout(timer);
    shown = '';
    el.textContent = '';
    el.classList.add('hidden');
  }

  function show(cue) {
    const text = CAPTIONS[cue];
    if (!text || !enabled()) return;
    clearTimeout(timer);
    timer = setTimeout(hide, CAPTION_MS);
    // A repeating sound keeps its line up without being read out again.
    if (text === shown) return;
    shown = text;
    el.textContent = text;
    el.classList.remove('hidden');
  }

  return { show, hide };
}
