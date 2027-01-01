// Picks a graphics level for this computer (docs/GRAPHICS.md, "Optimize"). A quiet check
// on the title screen picks Low or High; the Optimize button runs a heavier test that can
// also pick Max. A choice the player made is never replaced, and nothing is sent anywhere.

const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;
export const QUIET_SLOW_MS = 34; // slower than about 29 frames a second on the title screen
// Milliseconds to draw one frame flat out. A fight draws more than a still frame, so
// both leave room under the 16.7 ms a 60 FPS screen allows.
export const MAX_FRAME_MS = 11;
export const HIGH_FRAME_MS = 28;

export function quietLevel({ gpu = '', cores = 0, frameMs = 0 }) {
  if (SOFTWARE_GPU.test(gpu) || (cores > 0 && cores <= 2) || frameMs > QUIET_SLOW_MS) return 'low';
  return 'high';
}

export function testedLevel(ms) {
  if (ms.max <= MAX_FRAME_MS) return 'max';
  return ms.high <= HIGH_FRAME_MS ? 'high' : 'low';
}

export const median = (list) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : 0);

const WARM_FRAMES = 4; // shaders compile on the first frames of a new level
const TEST_FRAMES = 12;

export function createAutoQuality({ button, output, state, renderer, draw, preview, choose, suggest, needsQuietCheck }) {
  const gpuName = () => {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  };

  // Time the title screen's own frames for a few seconds. Starting a run cancels it.
  function quietCheck() {
    if (!needsQuietCheck()) return;
    const gaps = [];
    let started = 0, last = 0;
    const step = (now) => {
      if (state.mode !== 'menu' || document.hidden || !needsQuietCheck()) return;
      started ||= now;
      if (now - started > 1000 && last) gaps.push(now - last); // the first second is loading
      last = now;
      if (now - started < 4000) { requestAnimationFrame(step); return; }
      suggest(quietLevel({ gpu: gpuName(), cores: navigator.hardwareConcurrency || 0, frameMs: median(gaps) }));
    };
    requestAnimationFrame(step);
  }

  // Draw frames as fast as the graphics card allows; reading a pixel waits for each one.
  function timeLevel(level) {
    const gl = renderer.getContext();
    const pixel = new Uint8Array(4);
    const frame = () => { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    preview(level);
    for (let i = 0; i < WARM_FRAMES; i++) frame();
    const times = [];
    for (let i = 0; i < TEST_FRAMES; i++) {
      const start = performance.now();
      frame();
      times.push(performance.now() - start);
      if (times.at(-1) > 150) break; // far too slow already
    }
    return median(times);
  }

  function optimize() {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = 'TESTING…';
    // Let the button repaint before the test holds the page.
    setTimeout(() => {
      let level = null;
      try {
        const max = timeLevel('max');
        level = testedLevel({ max, high: max <= MAX_FRAME_MS ? max : timeLevel('high') });
      } finally {
        preview(null);
        if (level) choose(level);
        button.disabled = false;
        button.textContent = 'OPTIMIZE';
        output.textContent = level ? `SET TO ${level.toUpperCase()}` : '';
        button.focus();
      }
    }, 80);
  }

  button.addEventListener('click', optimize);
  return { quietCheck, optimize };
}
