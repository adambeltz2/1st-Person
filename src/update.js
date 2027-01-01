// Tell installed and offline players when a new version is ready. The service worker
// keeps the old files on the page until it reloads. A short notice with a reload button
// shows on the title screen and the pause screen only: never during a run, and it never
// reloads the page by itself.

export function createUpdateNotice({ el, button, state, reload = () => location.reload() }) {
  let ready = false; // a new version is waiting
  let shown = false; // the notice is on screen now

  // The title screen and the pause screen have room for it; play does not.
  const visible = () => ready && (state.mode === 'menu' || state.mode === 'paused');

  function sync() {
    const show = visible();
    if (show === shown) return;
    shown = show;
    if (el) el.classList.toggle('hidden', !show);
  }

  function markReady() {
    if (ready) return;
    ready = true;
    sync();
  }

  if (button) {
    button.addEventListener('click', () => { if (ready) reload(); });
  }

  return { sync, markReady, ready: () => ready, isShown: () => shown };
}

// `sw` is navigator.serviceWorker and `register` is the promise from register().
// The first visit claims the page with no notice. After that, a new worker taking over
// means a new version is ready for the next reload.
export function watchForUpdate({ sw, register, onReady }) {
  if (!sw) return;
  let hadController = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (hadController) onReady();
    hadController = true;
  });
  if (!register) return;
  register.then((reg) => {
    if (!reg) return;
    if (reg.waiting && hadController) onReady();
    if (typeof reg.addEventListener !== 'function') return;
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker || typeof worker.addEventListener !== 'function') return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && hadController) onReady();
      });
    });
  }).catch(() => {});
}
