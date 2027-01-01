// Keep the phone screen on during a run. The Screen Wake Lock API asks the browser to
// leave the screen on. The game holds the lock only while you play and lets it go on
// pause, on the title screen, on the end screens and when the tab is hidden.
// `nav` is a getter so checks can pass a stand-in for the browser.
const RETRY_MS = 1000; // wait this long before asking again after a refusal

export function createWakeLock({ canPlay, nav = () => globalThis.navigator } = {}) {
  let sentinel = null; // the lock the browser handed us
  let asking = false; // a request is in flight
  let wanted = false; // whether the game wants the screen on now
  let lastTry = 0;

  function supported() {
    const n = nav();
    return !!(n && n.wakeLock && typeof n.wakeLock.request === 'function');
  }

  function letGo(lock) {
    if (!lock) return;
    try {
      const result = lock.release();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch (err) { /* the browser already let it go */ }
  }

  function release() {
    const lock = sentinel;
    sentinel = null;
    letGo(lock);
  }

  async function request() {
    if (sentinel || asking || !supported()) return;
    asking = true;
    lastTry = Date.now();
    try {
      const lock = await nav().wakeLock.request('screen');
      asking = false;
      if (!wanted) { letGo(lock); return; }
      sentinel = lock;
      if (lock && typeof lock.addEventListener === 'function') {
        // The browser can drop the lock by itself, for example when the tab hides.
        lock.addEventListener('release', () => { if (sentinel === lock) sentinel = null; });
      }
    } catch (err) {
      asking = false; // refused or not allowed now; try again after a wait
    }
  }

  // Call when the game state or tab visibility changes. It is cheap to call often.
  function sync() {
    const want = !!(canPlay && canPlay());
    if (want !== wanted) lastTry = 0;
    wanted = want;
    if (!want) { release(); return; }
    if (!sentinel && !asking && Date.now() - lastTry >= RETRY_MS) request();
  }

  // The tab is hidden: let go at once and do not ask again until sync() says so.
  function hide() {
    wanted = false;
    release();
  }

  return { sync, hide, release, get held() { return !!sentinel; }, get wanted() { return wanted; } };
}
