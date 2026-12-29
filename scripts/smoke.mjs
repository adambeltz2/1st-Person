// Browser smoke test: plays scripted moments in a headless Chrome and fails on any
// page error. Each file in scripts/smoke/ is one area and gets a fresh browser
// profile, so areas do not depend on each other.
//   npm run smoke                  every area
//   npm run smoke -- loot bosses   only these
// It talks to Chrome over the DevTools protocol, so it needs no extra packages.
// Set CHROME_BIN if Chrome or Chromium is not found on its own.
import { launch } from './smoke/harness.mjs';

const AREAS = ['start', 'combat', 'floors', 'controls', 'keyboard', 'hint', 'loot', 'endings', 'reload', 'bosses', 'war', 'practice', 'resume', 'crash', 'build'];

const wanted = process.argv.slice(2);
const unknown = wanted.filter((n) => !AREAS.includes(n));
if (unknown.length) { console.error(`Unknown area: ${unknown.join(', ')}. Areas: ${AREAS.join(', ')}`); process.exit(1); }

const browser = await launch();
const began = Date.now();
let checks = 0, failures = 0;
function check(name, ok, detail = '') {
  checks++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : ` — ${detail}`}`);
  if (!ok) failures++;
}

try {
  for (const name of wanted.length ? wanted : AREAS) {
    const area = await import(`./smoke/${name}.mjs`);
    const why = area.skip?.();
    if (why) { console.log(`--- ${name}: skipped, ${why}`); continue; }
    console.log(`--- ${name}`);
    const started = Date.now();
    let tab;
    try {
      // The tips would sit over other areas; `start` is the area that tests them.
      tab = await browser.open({ production: area.production, tips: name === 'start' });
      await area.default({ ...tab, check });
      // `crash` breaks the game on purpose, so its errors are expected.
      if (name !== 'crash') check(`no page errors in ${name}`, tab.errors.length === 0, tab.errors.slice(0, 3).join(' | '));
    } catch (err) {
      check(`the ${name} area finishes`, false, `${err.message}${tab?.errors.length ? ` | page: ${tab.errors[0]}` : ''}`);
    } finally {
      await tab?.close();
    }
    console.log(`    ${name} took ${((Date.now() - started) / 1000).toFixed(1)}s`);
  }
} finally {
  await browser.close();
}
const took = `${checks} checks in ${Math.round((Date.now() - began) / 1000)}s`;
console.log(failures ? `smoke test failed: ${failures} problem(s), ${took}` : `smoke test passed: ${took}`);
process.exit(failures ? 1 : 0);
