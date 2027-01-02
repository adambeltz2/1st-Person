// The safe room has no Ash Clock, so a sigil power has nothing to act on there. This card
// says what the power does and shows it on a practice clock.
import { RELIC_CLOCK_STOP, RELIC_HARE_CLOCK } from './relic.js';

export const DEMO_SECONDS = 5;
const START = 20;
const WAIT = 1; // the clock runs a moment first, so the change can be seen

// The practice clock after `t` seconds of the demo.
export function demoClock(id, t) {
  const after = Math.max(0, t - WAIT);
  if (id === 'hare') return START - t + (t >= WAIT ? RELIC_HARE_CLOCK : 0);
  return START - (t - Math.min(after, RELIC_CLOCK_STOP));
}

export function createPowerDemo() {
  const $ = (id) => document.getElementById(id);
  const root = $('power-demo');
  let power = null;
  let t = 0;

  function render() {
    $('pd-time').textContent = demoClock(power.id, t).toFixed(1);
    const on = t >= WAIT && (power.id === 'hare' || t < WAIT + RELIC_CLOCK_STOP);
    root.classList.toggle('is-on', on);
    $('pd-effect').textContent = !on ? '' : power.id === 'hare' ? `+${RELIC_HARE_CLOCK} SECONDS · ENEMIES THROWN BACK` : 'ENEMIES FROZEN · CLOCK STOPPED';
  }

  function show(next, worn) {
    power = next;
    t = 0;
    $('pd-kicker').textContent = worn ? 'YOUR SIGIL POWER' : 'SIGIL POWER · TRY IT';
    $('pd-name').textContent = power.name.toUpperCase();
    $('pd-text').textContent = `${power.desc} In a fight: once every ${power.cooldown}s.${worn ? '' : ' Wear a sigil to get one.'}`;
    root.classList.remove('hidden');
    document.body.classList.add('showing-power'); // the training card steps aside
    render();
  }

  function hide() {
    power = null;
    root.classList.add('hidden');
    document.body.classList.remove('showing-power');
  }

  function update(dt) {
    if (!power) return;
    t += dt;
    if (t >= DEMO_SECONDS) hide();
    else render();
  }

  return { show, hide, update };
}
