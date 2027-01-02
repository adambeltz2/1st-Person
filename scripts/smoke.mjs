// Browser smoke test: plays scripted moments in a headless Chrome and fails on any
// page error. Each file in scripts/smoke/ is one area and gets a fresh browser
// profile, so areas do not depend on each other.
//   npm run smoke                  every area
//   npm run smoke -- loot bosses   only these
//   npm run smoke -- --shard=2/6   one of six groups, as CI runs them
// It talks to Chrome over the DevTools protocol, so it needs no extra packages.
// Set CHROME_BIN if Chrome or Chromium is not found on its own.
import { launch } from './smoke/harness.mjs';
import { shardAreas, SMOKE_SHARDS } from './smoke/shards.mjs';

const AREAS = ['start', 'combat', 'floors', 'enemies', 'twists', 'codex', 'controls', 'keyboard', 'hint', 'loot', 'endings', 'reload', 'bosses', 'war', 'practice', 'resume', 'budget', 'crash', 'build'];

const args = process.argv.slice(2);
const shard = args.find((a) => a.startsWith('--shard='));
let wanted = args.filter((a) => a !== shard);
if (shard) {
  const [index, count] = shard.slice('--shard='.length).split('/').map(Number);
  if (wanted.length || !(Number.isInteger(count) && index >= 1 && index <= count)) { console.error(`Use --shard=1/${SMOKE_SHARDS} on its own.`); process.exit(1); }
  wanted = shardAreas(AREAS, count)[index - 1];
}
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
