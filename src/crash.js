// The "something broke" screen. Import this first in main.js, so it is already
// listening if the game fails while it starts.
import './crash.css';

const MESSAGES = {
  boot: ['THE GAME COULD NOT START', 'Your browser may not support 3D graphics. Reload the page, or try another browser.'],
  error: ['THE GAME STOPPED', 'Something went wrong. Reload the page to play again. Your records are saved, and a normal run restarts from its floor.'],
  graphics: ['THE GRAPHICS STOPPED', 'Wait a moment for them to come back. If they do not, reload the page. Reloading restarts this floor. A Daily Pit run ends.'],
};
const FAILED_FRAMES = 30; // one bad frame is not a broken game; this many in a row is

let shown = null; // which message is up, if any
let screen = null;
let started = false;
let onStop = () => {};

function show(kind) {
  if (shown && shown !== 'graphics') return; // a final message stays
  shown = kind;
  if (!screen) {
    screen = document.createElement('div');
    screen.id = 'crash';
    screen.setAttribute('role', 'alertdialog');
    screen.setAttribute('aria-labelledby', 'crash-title');
    screen.innerHTML = '<div class="crash-card"><h2 id="crash-title"></h2><p></p><button type="button">RELOAD</button></div>';
    screen.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(screen);
  }
  const [title, text] = MESSAGES[kind];
  screen.querySelector('h2').textContent = title;
  screen.querySelector('p').textContent = text;
  screen.classList.remove('hidden');
  try { onStop(); } catch (err) { console.warn('could not pause the broken game', err); }
  screen.querySelector('button').focus();
}

// Errors while starting are fatal. Later ones only matter if they stop the frame loop.
window.addEventListener('error', (e) => {
  const ours = !e.filename || e.filename.startsWith(location.origin); // not a browser extension
  if (!started && e.error && ours) show('boot');
});

// The browser takes the graphics away after a driver reset or when memory runs out.
// This event does not bubble, so listen on the way down.
document.addEventListener('webglcontextlost', (e) => { e.preventDefault(); show('graphics'); }, true);
document.addEventListener('webglcontextrestored', () => {
  if (shown !== 'graphics') return;
  shown = null;
  screen.classList.add('hidden');
}, true);

// Keys must not drive the game behind the message.
window.addEventListener('keydown', (e) => { if (shown) e.stopImmediatePropagation(); }, true);

// The game is running. `stop` pauses it if the screen has to appear later.
export function gameStarted(stop) {
  started = true;
  onStop = stop;
}

// Wrap the frame function: the game freezes while a message is up, and a frame
// that keeps throwing brings the message up. Errors still reach the console.
export function guardLoop(frame) {
  let failures = 0;
  return function loop(now) {
    if (shown === 'error' || shown === 'boot') return;
    requestAnimationFrame(loop);
    if (shown) return;
    let ok = false;
    try {
      frame(now);
      ok = true;
    } finally {
      failures = ok ? 0 : failures + 1;
      if (failures >= FAILED_FRAMES) show('error');
    }
  };
}
