// Endless floor rules, the Daily Pit and Weekly Challenge twists, the last-seconds
// music, captions and colorblind colours.
import { RULE_KEYS } from '../../src/rules.js';

export default async function twists({ page, until, check, startRun }) {
  await startRun();
  // Endless floor rules: none on the story floors, one past depth 10, felt in play.
  const rules = await page((want) => {
    const g = window.__game;
    g.player.hp = g.player.maxHp = 100000;
    g.beginFloor(3, 1, 'arena');
    const early = g.state.layout.rule;
    const seen = {};
    for (let n = 11; n < 200 && Object.keys(seen).length < want; n++) {
      if (n % 5 === 0) continue;
      g.beginFloor(n, 1, 'arena');
      const rule = g.state.layout.rule;
      if (!rule || seen[rule]) continue;
      g.spawnEnemy('choirman', g.player.pos.x + 3, g.player.pos.z);
      const e = g.enemies.at(-1);
      g.updateHudDynamic?.(0);
      seen[rule] = { banner: document.body.textContent.includes('FLOOR RULE'), enemy: !!e };
    }
    return { early, names: Object.keys(seen).sort(), banners: Object.values(seen).every((v) => v.banner && v.enemy) };
  }, RULE_KEYS.length);
  check(`story floors have no floor rule and endless floors announce one of ${RULE_KEYS.length}`, rules.early === null && rules.names.length === RULE_KEYS.length && rules.banners, JSON.stringify(rules));

  // The Daily Pit's twist, and the music as the clock runs out.
  await page(() => window.__game.quitToTitle());
  const title = await page(() => document.querySelector('#daily-best').textContent);
  await page(() => document.querySelector('#btn-daily').click());
  await until(() => window.__game.state.mode === 'playing', 'a Daily Pit run');
  const daily = await page(() => ({ kind: window.__game.state.seed.kind, rule: window.__game.state.layout.rule }));
  check('the Daily Pit shows its twist on the title and applies it from depth 1', title.startsWith('TWIST: ') && daily.kind === 'daily' && !!daily.rule, JSON.stringify({ title, daily }));
  await page(() => { const g = window.__game; g.resumeGame(); g.player.hp = g.player.maxHp = 100000; g.beginFloor(2, 1, 'arena'); g.state.clock.left = 8; });
  await until(() => window.__game.audio.mood === 'last', 'the last-seconds music');
  check('the music changes when the Ash Clock is nearly out', true);
  await page(() => window.__game.resetRun());

  // The Weekly Challenge: one seed and twist for the week, best kept on the device.
  await page(() => window.__game.quitToTitle());
  const weeklyTitle = await page(() => document.querySelector('#weekly-best').textContent);
  await page(() => document.querySelector('#btn-weekly').click());
  await until(() => window.__game.state.mode === 'playing', 'a Weekly Challenge run');
  const weekly = await page(() => ({ kind: window.__game.state.seed.kind, week: window.__game.state.seed.week, rule: window.__game.state.layout.rule }));
  check('the Weekly Challenge shows its twist on the title and applies it from depth 1', weeklyTitle.startsWith('WEEKLY TWIST: ') && weeklyTitle.includes('NOT PLAYED THIS WEEK') && weekly.kind === 'weekly' && typeof weekly.week === 'string' && !!weekly.rule, JSON.stringify({ weeklyTitle, weekly }));
  const weeklyBest = await page(() => {
    const g = window.__game;
    g.state.wave = 2; g.state.run.kills = 4; g.quitToTitle();
    return { best: JSON.parse(localStorage.getItem('dust-and-bone-weekly-v1') || 'null'), title: document.querySelector('#weekly-best').textContent };
  });
  check('the Weekly Challenge keeps the best result on the device', weeklyBest.best && weeklyBest.best.week === weekly.week && weeklyBest.best.depth === 2 && weeklyBest.best.kills === 4 && weeklyBest.title.includes('BEST: DEPTH 2'), JSON.stringify(weeklyBest));
  await page(() => document.querySelector('#btn-start').click());
  await until(() => window.__game.state.mode === 'playing', 'a normal run after the weekly');

  // Captions are off until asked for, then name a warning sound.
  const caption = await page(() => {
    const g = window.__game;
    const line = document.querySelector('#caption');
    g.audio.clockTick(true);
    const off = line.textContent;
    document.querySelector('#set-captions').click();
    g.audio.gateSealed();
    const on = line.textContent;
    document.querySelector('#set-captions').click();
    return { off, on, after: line.textContent };
  });
  check('captions show warning sounds only when turned on', caption.off === '' && caption.on.includes('gate seals') && caption.after === '', JSON.stringify(caption));

  // Colorblind colours: switch on, drop loot, switch off.
  const colors = await page(() => {
    const g = window.__game;
    const button = document.querySelector('#set-colorblind');
    const read = () => getComputedStyle(document.documentElement).getPropertyValue('--legendary').trim();
    const before = read();
    button.click();
    g.beginFloor(2, 1, 'arena');
    g.spawnPickup('health', g.player.pos.x + 2, g.player.pos.z);
    const on = read();
    button.click();
    return { before, on, after: read() };
  });
  check('colorblind colours switch the rarity colours and back', colors.on === '#f0e442' && colors.after === colors.before && colors.on !== colors.before, JSON.stringify(colors));
}
