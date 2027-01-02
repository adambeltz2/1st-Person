// Headless sanity checks for the parts of the game that do not need a browser:
// floor generation, the Ash Clock and gear rolls. Run with `npm run check`.
import { generateLayout, floorKind, championFor, CHAMPIONS, ashClockLimit, clockGrade, clockCarry, CLOCK_CARRY_CAP, CLOCK_SWIFT_RATIO, CLOCK_STEADY_RATIO, CANTOR_DEPTH } from '../src/dungeon.js';
import { hunted, pointTo } from '../src/hunt.js';
import { laneReach, inLane, wantsAir, LANE_LENGTH } from '../src/dragon.js';
import { glide, leanFor, spread, LEAN_MAX } from '../src/gait.js';
import { knockBack, LEAP_STUN, LEAP_BOSS_STUN } from '../src/powers.js';
import { isBetterGear } from '../src/loot.js';
import { demoClock } from '../src/powerdemo.js';
import { boardName, rankRows, rowsHTML, scoreEntry, SHOWN } from '../src/board.js';
import { cleanBrightness } from '../src/brightness.js';
import { quietLevel, testedLevel, median } from '../src/autoquality.js';
import { levelFor as graphicsLevel } from '../src/quality.js';
import { mergeRun, mergeWar, mergeTrophyDocs, trophyDoc, trophiesFromDoc, DATA_LIMIT } from '../src/cloudextras.js';
import { nearestFires } from '../src/firelight.js';
import { echoEarned, ECHO_TIME_CAP } from '../src/echotime.js';
import { ENEMY_INFO, cantorSlowFactor, CANTOR_SLOW_RADIUS, CANTOR_SLOW } from '../src/enemies.js';
import { generateWeapon, LEGENDARIES, generateGear, activeSets, setPiecesNeeded, setText, setChange, GEAR_SETS, GEAR_ORDER, GEAR_SLOTS, GEAR_LEGENDARIES, GEAR_STAT_INFO, gearStatText, gearStatValue, gearIcon, RARITIES, salvageRefund, salvageNeedsConfirm, bulkSalvageCandidates, SALVAGE_RATE, SALVAGE_LEGENDARY_RATE, upgradePrice, canUpgrade, upgradeItem, UPGRADE_CAP } from '../src/loot.js';
import { BOUNTIES, BOUNTY_IDS, BOUNTY_NO_DAMAGE_SECONDS, WAR_BOUNTY_GLORY, chooseBounty, chooseWarBounty, bountyPool, applyBountyEvent, resolveBountyAtClear, bountyRewardText, bountyProgressText } from '../src/bounties.js';
import { diffText, gearCardHTML } from '../src/ui.js';
import { mergeSave, mergeIntoCloud, localRecordForAccount, mergeDaily, mergeChampion, normalizeSave, syncErrorMessage } from '../src/cloud.js';
import { normalizeSettings } from '../src/settings.js';
import { AudioEngine } from '../src/audio.js';
import { BINDABLE_ACTIONS, DEFAULT_BINDINGS, actionForCode, actionKeyLabel, bindingHint, isActionDown, isBindableCode, keyLabel, normalizeBindings, setBinding } from '../src/keys.js';
import { TUTORIAL_STEPS } from '../src/tutorial.js';
import { CODEX_PAGES, codexPages } from '../src/codex.js';
import { BESTIARY, bestiaryHTML, bestiaryPages, metKinds, foundNames, legendaryHTML, legendaryPages, metLoot, lootPages as kitPages, lootPageHTML } from '../src/bestiary.js';
import { parseSeed, dailySeed, weeklySeed, weekKey, floorSeed, betterDaily, betterWeekly, bufferedClick, FIRE_BUFFER_MS, runSummary, seedLinkText, readSeedLink, localDay, normalizeStreak, updateStreak, currentStreak, streakText, STREAK_REWARDS, streakReward, normalizeDailyBest, normalizeWeeklyBest, mergeDailyBest, mergeWeeklyBest, mergeStreak, secondsText } from '../src/run.js';
import { marketStock } from '../src/market.js';
import { toonMaterial } from '../src/render.js';
import { refreshDot } from '../src/status.js';
import { createRange } from '../src/range.js';
import { createPresets, PRESET_COUNT } from '../src/presets.js';
import { createResume } from '../src/resume.js';
import { echoStats, normalizeEchoes, mergeEchoes, ECHOES_KEY, MAX_ECHOES } from '../src/echoes.js';
import { readPad, applyDeadzone, vibratePad, vibratePhone, PAD_BUTTONS, PAD_ACTIONS, DEFAULT_PAD_BINDINGS, PAD_CANCEL_BUTTON, isPadButton, normalizePadBindings, padButtonLabel, setPadBinding, touchOnlyDevice } from '../src/gamepad.js';
import * as THREE from 'three';
import { mergeStatic } from '../src/merge.js';
import { existsSync, readFileSync } from 'node:fs';
import { RANKS, rankFor, rankLine, gloryFor, rankReward } from '../src/glory.js';
import { addRun, historyReport, historyTotals, depthTotals, normalizeHistory, mergeHistory, runHTML, runCard, HISTORY_CAP, HISTORY_KEY } from '../src/history.js';
import { RULES, RULE_KEYS, TWIST_KEYS, ruleFor, twistFor, weeklyTwistFor, floorRule, applyRule } from '../src/rules.js';
import { clockRunningOut, LAST_SECONDS } from '../src/music.js';
import { slotFor, isBetter, arrange } from '../src/slots.js';
import { deathPose, fallTilt } from '../src/impacts.js';
import { stickInput, dragGain, aimAssist, stickSide } from '../src/touch.js';
import { CAPTIONS } from '../src/captions.js';
import { applyPalette, RARITY_SHAPES } from '../src/palette.js';
import { ELEMENTS } from '../src/loot.js';
import { SIGIL_POWERS, RELIC_CLOCK_STOP, RELIC_BELL_COOLDOWN, RELIC_HARE_CLOCK, RELIC_HARE_SPEED, RELIC_HARE_SPEED_TIME, RELIC_HARE_COOLDOWN, powerForSigil, sigilPowerText, createRelicState, resetRelicState, tickRelicCooldown } from '../src/relic.js';
import { BOOT_DASH_TIME, BOOT_DASH_DISTANCE, BOOT_DASH_SPEED, BOOT_DASH_COOLDOWN, BOOT_DASH_DESC, createDashState, resetDashState } from '../src/dash.js';
import { buildExitPath, exitLineNear, EXIT_LINE_SPEED, EXIT_LINE_REACH } from '../src/exitline.js';
import { shardAreas, SMOKE_SHARDS } from './smoke/shards.mjs';
import { QUALITY, frameStats, graphicsReport } from '../src/showroom/stats.js';
import { QUALITY as LEVEL, levelFor, nextLevel, pixelCap } from '../src/quality.js';
import { createEnemyModel } from '../src/enemies.js';
import { dressEnemy } from '../src/variants.js';
import { SONGS, riffFor } from '../src/music.js';
import { buildWalls } from '../src/walls.js';
import { addToCareer, mergeCareer, CAREER_FIELDS } from '../src/career.js';
import { THEMES, THEME_KEYS, themeFor } from '../src/themes.js';
import { campStores, STORE_PILES, MISSIONS, createWar } from '../src/war.js';
import { createSlowHint, shouldSuggestLowQuality, SLOW_FRAME_MS, SLOW_SECONDS } from '../src/slowframes.js';
import { releaseNotes, shouldShowWhatsNew, PLAYED_KEYS } from '../src/whatsnew.js';
import { createWakeLock } from '../src/wakelock.js';
import { createUpdateNotice, watchForUpdate } from '../src/update.js';
import { TROPHIES, TROPHY_IDS, TROPHY_GOALS, TROPHY_KEY, normalizeTrophies, mergeTrophies, applyTrophyEvent, hasGearSet, rareInAllSlots, trophyCount, trophyCountText, trophyProgress, trophyListHTML, isUnlocked } from '../src/trophies.js';
import { encodeSave, decodeSave, mergeTransfer, normalizeRecord, normalizePractice, mergePractice, normalizeAccess, transferReport, TRANSFER_PREFIX } from '../src/transfer.js';

let failures = 0;
function check(name, condition, detail = '') {
  if (condition) return;
  failures++;
  if (failures <= 25) console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
}

// --- Floors and the Ash Clock ----------------------------------------------
const kinds = { dungeon: 0, arena: 0, boss: 0 };
let limits = { min: Infinity, max: 0, count: 0 };
for (let depth = 1; depth <= 30; depth++) {
  for (let seed = 1; seed <= 25; seed++) {
    const layout = generateLayout({ depth, seed });
    kinds[layout.kind]++;
    const where = `depth ${depth} seed ${seed} (${layout.kind})`;
    check('known floor kind', layout.kind in kinds, where);
    check('boss only on every fifth depth', (layout.kind === 'boss') === (depth % 5 === 0), where);
    check('depth 1 is always a dungeon', depth !== 1 || layout.kind === 'dungeon', where);
    check('floor kind is deterministic', layout.kind === floorKind(depth, seed), where);
    check('clock limit is set', Number.isFinite(layout.clockLimit) && layout.clockLimit > 20, `${where}: ${layout.clockLimit}`);
    check('clock limit is sane', layout.clockLimit <= 400, `${where}: ${layout.clockLimit}`);
    const enemies = layout.waves ? layout.waves.reduce((n, w) => n + w.length, 0) : layout.spawns.length;
    const expected = ashClockLimit(layout.kind, depth, enemies, layout.waves ? layout.waves.length : 0, layout.roomCount, layout.champion || 'plain');
    check('clock limit matches its floor', layout.clockLimit === expected, `${where}: ${layout.clockLimit} vs ${expected}`);
    limits.min = Math.min(limits.min, layout.clockLimit);
    limits.max = Math.max(limits.max, layout.clockLimit);
    limits.count++;
  }
}
check('all floor kinds appear', kinds.dungeon > 0 && kinds.arena > 0 && kinds.boss > 0, JSON.stringify(kinds));
const menuLayout = generateLayout({ depth: 3, seed: 7, menu: true });
check('menu backdrop has no clock', menuLayout.clockLimit === 0, `got ${menuLayout.clockLimit}`);

// Grades and carried time.
check('swift at 40% left', clockGrade(40, 100) === 'swift');
check('steady just below swift', clockGrade(39.9, 100) === 'steady');
check('steady at 15% left', clockGrade(15, 100) === 'steady');
check('scraped below steady', clockGrade(14.9, 100) === 'scraped');
check('scraped at zero', clockGrade(0, 100) === 'scraped');
check('carry is half of what is left', clockCarry(20) === 10);
check('carry is capped', clockCarry(600) === CLOCK_CARRY_CAP && CLOCK_CARRY_CAP === 15);
check('carry never goes negative', clockCarry(-5) === 0);
check('grade ratios stay ordered', CLOCK_SWIFT_RATIO > CLOCK_STEADY_RATIO && CLOCK_STEADY_RATIO > 0);

// --- Gear -------------------------------------------------------------------
const seenIds = new Set();
const affixCount = { common: 0, uncommon: 1, rare: 2, epic: 3 };
for (const slot of GEAR_ORDER) {
  check('slot has a label and names', !!GEAR_SLOTS[slot].label && GEAR_SLOTS[slot].names.length >= 3, slot);
  for (const key of GEAR_SLOTS[slot].statKeys) check('stat has display info', !!GEAR_STAT_INFO[key] && !!gearStatText(key, 3) && !!gearStatValue(key, 3), `${slot}.${key}`);
  for (const rarity of Object.keys(RARITIES)) {
    for (let level = 1; level <= 12; level += 3) {
      const g = generateGear({ slot, rarity, level });
      const where = `${slot} ${rarity} lv${level}`;
      check('gear id is unique', !seenIds.has(g.id), where);
      seenIds.add(g.id);
      check('gear has a name', typeof g.name === 'string' && g.name.length > 3 && !/undefined|NaN/.test(g.name), `${where}: ${g.name}`);
      const primary = GEAR_SLOTS[slot].statKeys[0];
      check('primary stat is positive', g.stats[primary] > 0, `${where}: ${primary}=${g.stats[primary]}`);
      for (const [key, value] of Object.entries(g.stats)) {
        check('stat is a clean number', typeof value === 'number' && Number.isFinite(value) && value >= 0, `${where}: ${key}=${value}`);
      }
      if (rarity !== 'legendary') {
        check('affix count follows rarity', g.affixes.length === affixCount[rarity], `${where}: ${g.affixes.length}`);
        check('value is positive', g.value > 0, where);
      }
      check('icon renders an svg', gearIcon(g).startsWith('<svg') && gearIcon(g).includes('</svg>'), where);
    }
  }
}
for (const def of GEAR_LEGENDARIES) {
  const g = generateGear({ key: def.key, forceLegendary: true, slot: def.slot, level: 6 });
  check('legendary gear rolls its slot item', g.rarity === 'legendary' && g.name === def.name && g.effect === def.effect, def.name);
  check('legendary gear has red text and a desc', !!g.redText && !!g.desc && !!g.legendary, def.name);
  check('legendary plating scales shield', def.slot !== 'plating' || g.stats.shield > 40, def.name);
}

// Gear odds: legendary gear must be reachable from normal rolls (not just forced).
let legendaryRolls = 0;
for (let i = 0; i < 3000; i++) if (generateGear({ level: 10, luck: 5 }).rarity === 'legendary') legendaryRolls++;
check('legendary gear drops from normal rolls', legendaryRolls > 0, `0 in 3000`);

// Salvage refunds: 30% of value rounded to whole credits, 50% for legendary.
check('salvage rates are 30% and 50%', SALVAGE_RATE === 0.3 && SALVAGE_LEGENDARY_RATE === 0.5);
check('salvage refund rounds to whole credits', salvageRefund({ value: 10, rarity: 'common' }) === 3 && salvageRefund({ value: 15, rarity: 'common' }) === 5 && salvageRefund({ value: 11, rarity: 'rare' }) === 3 && salvageRefund({ value: 22, rarity: 'epic' }) === 7);
check('legendary salvage pays 50% rounded', salvageRefund({ value: 15, rarity: 'legendary' }) === 8 && salvageRefund({ value: 10, rarity: 'legendary' }) === 5 && salvageRefund({ value: 1, rarity: 'legendary' }) === 1);
check('junk items have no salvage value', salvageRefund(null) === 0 && salvageRefund({ value: 'x' }) === 0 && salvageRefund({ value: -5 }) === 0);
check('rare and better salvage asks first', !salvageNeedsConfirm({ rarity: 'common' }) && !salvageNeedsConfirm({ rarity: 'uncommon' }) && salvageNeedsConfirm({ rarity: 'rare' }) && salvageNeedsConfirm({ rarity: 'epic' }) && salvageNeedsConfirm({ rarity: 'legendary' }));
const bulkBag = [{ id: 'g1', rarity: 'common' }, { id: 'g2', rarity: 'common', locked: true }, { id: 'g3', rarity: 'uncommon' }];
const bulkGuns = [{ id: 1, rarity: 'common' }, { id: 2, rarity: 'common' }, { id: 3, rarity: 'common', locked: true }, { id: 4, rarity: 'rare' }, null];
const bulkPicked = bulkSalvageCandidates(bulkBag, bulkGuns, 1);
check('bulk salvage takes only unlocked common spares and skips the held gun', bulkPicked.map((c) => `${c.source}:${c.index}`).join() === 'gear:0,gun:0' && bulkSalvageCandidates([], [null], 0).length === 0);

// Bench upgrades: price from level and rarity, cap, and identity kept.
check('the bench upgrade cap is 2 per floor', UPGRADE_CAP === 2);
check('upgrade prices follow level and rarity', upgradePrice({ rarity: 'common', level: 1 }) === 35 && upgradePrice({ rarity: 'uncommon', level: 1 }) === 49 && upgradePrice({ rarity: 'rare', level: 1 }) === 67 && upgradePrice({ rarity: 'epic', level: 1 }) === 88 && upgradePrice({ rarity: 'common', level: 5 }) === 95 && upgradePrice({ rarity: 'rare', level: 5 }) === 181 && upgradePrice({ rarity: 'epic', level: 5 }) === 238, ['common', 'uncommon', 'rare', 'epic'].map((r) => `${r} ${upgradePrice({ rarity: r, level: 1 })}`).join());
check('legendary and junk items cannot be upgraded', upgradePrice({ rarity: 'legendary', level: 5 }) === 0 && !canUpgrade({ rarity: 'legendary', level: 5 }) && upgradePrice(null) === 0 && upgradePrice({ rarity: 'junk', level: 2 }) === 0 && canUpgrade({ rarity: 'rare', level: 1 }));
const upGear = generateGear({ slot: 'mask', rarity: 'rare', level: 2 });
const upGearBefore = { id: upGear.id, name: upGear.name, rarity: upGear.rarity, set: upGear.set, affixKeys: upGear.affixes.map((a) => a.key).join(), reload: upGear.stats.reload, value: upGear.value };
const upGearOut = upgradeItem(upGear);
check('a gear upgrade raises one level and keeps its identity', upGearOut === upGear && upGear.level === 3 && upGear.id === upGearBefore.id && upGear.name === upGearBefore.name && upGear.rarity === upGearBefore.rarity && upGear.set === upGearBefore.set && upGear.affixes.map((a) => a.key).join() === upGearBefore.affixKeys, JSON.stringify({ level: upGear.level, before: upGearBefore }));
check('a gear upgrade recalculates stats and value', upGear.stats.reload > upGearBefore.reload && upGear.value === Math.round((14 + 8 * 3) * RARITIES.rare.value) && upGear.value > upGearBefore.value && upGear.affixes.every((a) => a.text.length > 0 && !/NaN|undefined/.test(a.text)), JSON.stringify({ reload: upGear.stats.reload, value: upGear.value }));
const upGun = generateWeapon({ rarity: 'rare', level: 2 });
const upGunBefore = { id: upGun.id, name: upGun.name, rarity: upGun.rarity, element: upGun.element, type: upGun.type, mfr: upGun.manufacturerKey, affixKeys: upGun.affixes.map((a) => a.key).join(), damage: upGun.stats.damage, dps: upGun.dps, value: upGun.value };
const upGunOut = upgradeItem(upGun);
check('a gun upgrade raises one level and keeps its identity', upGunOut === upGun && upGun.level === 3 && upGun.id === upGunBefore.id && upGun.name === upGunBefore.name && upGun.rarity === upGunBefore.rarity && upGun.element === upGunBefore.element && upGun.type === upGunBefore.type && upGun.manufacturerKey === upGunBefore.mfr && upGun.affixes.map((a) => a.key).join() === upGunBefore.affixKeys, JSON.stringify({ level: upGun.level, before: upGunBefore }));
check('a gun upgrade recalculates damage, DPS and value', upGun.stats.damage > upGunBefore.damage && upGun.dps > upGunBefore.dps && upGun.dps === Math.round(upGun.stats.damage * upGun.stats.pellets * upGun.stats.fireRate * (upGun.stats.pellets > 1 ? 0.82 : 1)) && upGun.value === Math.round((12 + 7 * 3) * RARITIES.rare.value * (upGun.element !== 'none' ? 1.25 : 1)) && upGun.value > upGunBefore.value && upGun.reserveMax >= Math.ceil(upGun.stats.mag * 5 + 10 + 3 * 2), JSON.stringify({ damage: upGun.stats.damage, dps: upGun.dps, value: upGun.value }));
const legGear = generateGear({ forceLegendary: true, level: 2 });
const legGun = generateWeapon({ forceLegendary: true, level: 2 });
check('legendary gear and guns stay fixed', upgradeItem(legGear) === null && legGear.level === 2 && upgradeItem(legGun) === null && legGun.level === 2);

// Floor bounties: deterministic choice, floor fit, progress, reward sizes.
const bountyInput = { seed: 123456, depth: 4, kind: 'dungeon', hasChest: true, clockLimit: 120 };
const bountyA = chooseBounty(bountyInput);
const bountyB = chooseBounty(bountyInput);
check('a floor bounty is the same for the same seed and depth', !!bountyA && bountyA.id === bountyB.id && BOUNTY_IDS.includes(bountyA.id) && chooseBounty({ ...bountyInput, kind: 'arena' }).id === chooseBounty({ ...bountyInput, kind: 'arena' }).id, JSON.stringify({ a: bountyA && bountyA.id, b: bountyB && bountyB.id }));
const bountySeen = new Set();
let noClockBlocked = true, bossNoHunter = true;
for (let seed = 1; seed <= 400; seed++) {
  for (let depth = 1; depth <= 12; depth++) {
    const full = chooseBounty({ seed, depth, kind: 'dungeon', clockLimit: 90 });
    if (full) bountySeen.add(full.id);
    const dry = chooseBounty({ seed, depth, kind: 'dungeon', clockLimit: 0 });
    if (dry && (dry.id === 'untouched' || dry.id === 'clock')) noClockBlocked = false;
    const boss = chooseBounty({ seed, depth: 5, kind: 'boss', clockLimit: 90 });
    if (boss && boss.id === 'hunter') bossNoHunter = false;
  }
}
check('bounty pools fit the floor and cover every kind across seeds', bountySeen.size === BOUNTY_IDS.length && noClockBlocked && bossNoHunter && !bountyPool({ kind: 'dungeon', clockLimit: 0 }).includes('clock'), JSON.stringify({ seen: [...bountySeen].sort(), noClockBlocked, bossNoHunter }));
const hunterB = { ...BOUNTIES.hunter, done: false, failed: false, kills: 0 };
applyBountyEvent(hunterB, { type: 'kill', melee: false });
applyBountyEvent(hunterB, { type: 'kill', melee: false });
const hunterTwo = hunterB.done;
applyBountyEvent(hunterB, { type: 'kill', melee: false });
check('the three-kill bounty needs three kills', hunterTwo === false && hunterB.kills === 3 && hunterB.done === true);
const brawlerB = { ...BOUNTIES.brawler, done: false, failed: false };
applyBountyEvent(brawlerB, { type: 'kill', melee: false });
const brawlerGun = brawlerB.done;
applyBountyEvent(brawlerB, { type: 'kill', melee: true });
check('the melee bounty only counts a melee kill', brawlerGun === false && brawlerB.done === true);
const untouchedB = { ...BOUNTIES.untouched, done: false, failed: false, timer: 0 };
applyBountyEvent(untouchedB, { type: 'tick', dt: 12 });
applyBountyEvent(untouchedB, { type: 'damage' });
const damageReset = untouchedB.timer === 0 && !untouchedB.done;
applyBountyEvent(untouchedB, { type: 'tick', dt: BOUNTY_NO_DAMAGE_SECONDS - 0.5 });
const almost = untouchedB.done;
applyBountyEvent(untouchedB, { type: 'tick', dt: 0.5 });
check('taking no damage for 20 seconds completes the untouched bounty and damage resets its timer', damageReset && almost === false && untouchedB.done === true && BOUNTY_NO_DAMAGE_SECONDS === 20);
const cleanHeal = { ...BOUNTIES.clean, done: false, failed: false, healed: false };
applyBountyEvent(cleanHeal, { type: 'heal' });
const cleanHealFailed = cleanHeal.failed === true && !cleanHeal.done;
const cleanDone = resolveBountyAtClear({ ...BOUNTIES.clean, done: false, failed: false, healed: false }, { left: 50, limit: 100 });
const cleanMissed = resolveBountyAtClear({ ...BOUNTIES.clean, done: false, failed: false, healed: true }, { left: 50, limit: 100 });
check('the no-healing bounty fails on any heal and completes on a clean clear', cleanHealFailed && cleanDone.done === true && !cleanDone.failed && cleanMissed.failed === true && !cleanMissed.done);
const clockGood = resolveBountyAtClear({ ...BOUNTIES.clock, done: false, failed: false }, { left: 50, limit: 100 });
const clockBad = resolveBountyAtClear({ ...BOUNTIES.clock, done: false, failed: false }, { left: 49, limit: 100 });
const clockNone = resolveBountyAtClear({ ...BOUNTIES.clock, done: false, failed: false }, null);
const hunterMissed = resolveBountyAtClear({ ...BOUNTIES.hunter, done: false, failed: false, kills: 2 }, { left: 80, limit: 100 });
check('the half-clock bounty needs half the clock left and open bounties fail at clear', clockGood.done === true && clockBad.failed === true && clockNone.failed === true && hunterMissed.failed === true && !hunterMissed.done);
const rewards = BOUNTY_IDS.map((id) => BOUNTIES[id].reward);
const smallCredits = rewards.every((r) => !r.credits || (r.credits >= 10 && r.credits <= 30));
const smallCarry = rewards.every((r) => !r.carry || (r.carry >= 1 && r.carry <= 5));
check('bounty rewards are small credits or a few carry seconds, never both large', smallCredits && smallCarry && rewards.some((r) => r.credits) && rewards.some((r) => r.carry) && bountyRewardText('hunter') === '+$25' && bountyRewardText('untouched') === '+5s next floor', JSON.stringify(rewards));
const hunterHud = { ...BOUNTIES.hunter, done: false, failed: false, kills: 0 };
const hunterStart = bountyProgressText(hunterHud);
applyBountyEvent(hunterHud, { type: 'kill' });
const hunterOne = bountyProgressText(hunterHud);
applyBountyEvent(hunterHud, { type: 'kill' });
applyBountyEvent(hunterHud, { type: 'kill' });
const untouchedHud = { ...BOUNTIES.untouched, done: false, failed: false, timer: 0 };
const untouchedStart = bountyProgressText(untouchedHud);
applyBountyEvent(untouchedHud, { type: 'tick', dt: 5.2 });
const untouchedFive = bountyProgressText(untouchedHud);
applyBountyEvent(untouchedHud, { type: 'damage' });
const untouchedReset = bountyProgressText(untouchedHud);
applyBountyEvent(untouchedHud, { type: 'tick', dt: BOUNTY_NO_DAMAGE_SECONDS });
check('bounty progress shows kills so far and seconds left, and clears when done', hunterStart === '0/3' && hunterOne === '1/3' && bountyProgressText(hunterHud) === '' && bountyProgressText({ ...BOUNTIES.clean, done: false, failed: false }) === '' && untouchedStart === '20s left' && untouchedFive === '15s left' && untouchedReset === '20s left' && bountyProgressText(untouchedHud) === '', JSON.stringify({ hunterStart, hunterOne, untouchedStart, untouchedFive, untouchedReset }));
const warBountyA = chooseWarBounty(bountyInput);
const warBountyB = chooseWarBounty(bountyInput);
check('war bounties use the mission seed and same pool but pay only small glory', !!warBountyA && warBountyA.id === bountyA.id && warBountyA.id === warBountyB.id && warBountyA.reward.glory === WAR_BOUNTY_GLORY && WAR_BOUNTY_GLORY > 0 && WAR_BOUNTY_GLORY <= 30 && !warBountyA.reward.credits && !warBountyA.reward.carry && bountyRewardText(warBountyA) === `+${WAR_BOUNTY_GLORY} glory` && bountyRewardText('hunter') === '+$25', JSON.stringify({ war: warBountyA && warBountyA.id, reward: warBountyA && warBountyA.reward }));
const warSaved = {};
const warMockState = { war: { mission: 'hunt' }, credits: 0, run: { kills: 2 }, prep: false };
const warMock = createWar({
  els: {}, state: warMockState, player: {}, enemies: [], pickups: [], scene: null, newPickupId: () => 1,
  readStorage: (k, d) => (warSaved[k] ? JSON.parse(warSaved[k]) : d), writeStorage: (k, v) => { warSaved[k] = JSON.stringify(v); },
  loadout: () => ({ party: { ready: true }, credits: 0 }), applyLoadout() {}, enterPrep() {}, beginFloor() {}, clearFloorEntities() {},
  equipWeapon() {}, refreshGearMods() {}, updateHud() {}, releaseControls() {}, requestLock() {}, clearKeys() {}, ensurePadFocus() {},
  audio: {}, showBanner() {}, endScreenReady: () => true, champion: { rankRewards: () => 0, setRankRewards() {} },
});
const warSpoils = warMock.complete('scraped', WAR_BOUNTY_GLORY);
check('a met war bounty adds small glory to the mission payout and save', warSpoils.earned === 100 + 2 * 3 + WAR_BOUNTY_GLORY && warSpoils.total === warSpoils.earned && warMock.glory() === warSpoils.total && JSON.parse(warSaved['dust-and-bone-war-v1']).glory === warSpoils.total, JSON.stringify(warSpoils));

// --- Gamepad mapping ---------------------------------------------------------
const mockPad = (axes = [0, 0, 0, 0], pressed = []) => ({
  connected: true, id: 'Mock Pad (STANDARD GAMEPAD)',
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});
check('pad deadzone ignores small drift', applyDeadzone(0.12) === 0 && applyDeadzone(-0.1) === 0);
check('pad deadzone reaches full tilt', applyDeadzone(1) === 1 && applyDeadzone(-1) === -1);
check('the deadzone setting changes stick response', readPad([mockPad([0.2, 0, 0, 0])], [], { deadzone: 0.3 }).moveX === 0 && readPad([mockPad([0.2, 0, 0, 0])], [], { deadzone: 0.05 }).moveX > 0);
let buzz = null;
const buzzPad = { vibrationActuator: { playEffect: (type, spec) => { buzz = { type, ...spec }; return Promise.resolve('complete'); } } };
check('vibration off does nothing', vibratePad(buzzPad, { vibration: false }, 'hurt') === false && buzz === null);
check('vibration without browser support does nothing', vibratePad({}, { vibration: true }, 'hurt') === false && vibratePad(null, { vibration: true }, 'hurt') === false);
check('vibration failure is ignored', vibratePad({ vibrationActuator: { playEffect: () => { throw new Error('unsupported'); } } }, { vibration: true }, 'hurt') === false);
check('vibration plays when on and supported', vibratePad(buzzPad, { vibration: true }, 'hurt') === true && buzz && buzz.type === 'dual-rumble' && buzz.duration > 0);
const phoneBuzzer = [];
const buzzNav = { vibrate: (pattern) => { phoneBuzzer.push(pattern); return true; } };
check('phone vibration off does nothing', vibratePhone(buzzNav, { vibration: false }, 'hurt') === false && phoneBuzzer.length === 0);
check('phone vibration without browser support does nothing', vibratePhone({}, { vibration: true }, 'hurt') === false && vibratePhone(null, { vibration: true }, 'hurt') === false);
check('phone vibration failure is ignored', vibratePhone({ vibrate: () => { throw new Error('unsupported'); } }, { vibration: true }, 'hurt') === false);
check('phone vibration pulses on hurt and kills, and not on shots', vibratePhone(buzzNav, { vibration: true }, 'hurt') === true && phoneBuzzer[0].length === 3 && vibratePhone(buzzNav, { vibration: true }, 'kill') === true && phoneBuzzer[1].length === 1 && vibratePhone(buzzNav, { vibration: true }, 'shoot') === false && phoneBuzzer.length === 2);
check('no pad gives no input', readPad([null, undefined], []) === null && readPad([], []) === null);
const tilt = readPad([mockPad([0.9, -1, 0.8, 0], [PAD_BUTTONS.LT, PAD_BUTTONS.RT])], []);
check('left stick moves and LT sprints', tilt && tilt.moveX > 0.8 && tilt.moveY < -0.9 && tilt.sprint, JSON.stringify(tilt && { mx: tilt.moveX, my: tilt.moveY }));
check('right stick aims', tilt && tilt.lookX > 0.4 && tilt.lookY === 0, JSON.stringify(tilt && { lx: tilt.lookX, ly: tilt.lookY }));
check('right trigger fires', tilt && tilt.fire && tilt.fireJust && tilt.any);
const stillHeld = readPad([mockPad([0.9, -1, 0.8, 0], [PAD_BUTTONS.LT, PAD_BUTTONS.RT])], tilt.buttons);
check('held trigger is not a new press', stillHeld && stillHeld.fire && !stillHeld.fireJust);
const navDown = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.RIGHT])], []);
check('d-pad right is next gun and menu right', navDown && navDown.next && navDown.navX === 1 && navDown.navY === 0);
const navUp = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.UP])], []);
check('d-pad up moves up in menus', navUp && navUp.navY === -1 && !navUp.next && !navUp.prev);
const faceA = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.A])], []);
check('A jumps and confirms', faceA && faceA.jump && faceA.confirm && !faceA.interact);
const faceB = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.B])], []);
check('B takes loot and goes back', faceB && faceB.interact && faceB.back && !faceB.jump);
const stick = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.R3])], []);
check('R3 toggles aim once per press', stick && stick.aim && !readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.R3])], stick.buttons).aim);
const bumper = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.LB])], []);
check('LB strikes and keeps the gun', bumper && bumper.melee && !bumper.prev && !bumper.next);
const throwPad = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.RB])], []);
check('RB throws and keeps the gun', throwPad && throwPad.bomb && !throwPad.next);
const kindsAt = (depth) => Array.from({ length: 40 }, (_, i) => generateLayout({ depth, seed: i + 1 })).flatMap((l) => (l.waves ? l.waves.flat() : l.spawns).map((e) => e.kind));
check('no Fuse Pilgrims above depth 4', !kindsAt(3).includes('bomber'));
check('Fuse Pilgrims appear from depth 4', kindsAt(4).includes('bomber'));
check('the regular enemies use their new names', ENEMY_INFO.choirman.label === 'Scrap Deacon' && ENEMY_INFO.husk.label === 'Reliquary' && ENEMY_INFO.bomber.label === 'Fuse Pilgrim');
check('no Choir Cantors above depth 6', !kindsAt(5).includes('cantor') && !kindsAt(4).includes('cantor'));
check('Choir Cantors appear from depth 6', kindsAt(CANTOR_DEPTH).includes('cantor'));
const bossKinds = Array.from({ length: 20 }, (_, i) => generateLayout({ depth: 15, seed: i + 1 })).flatMap((l) => l.spawns.map((s) => s.kind));
check('champion floors keep their adds', bossKinds.includes('tyrant') && !bossKinds.includes('cantor'));
check('Choir Cantor stats are set and it does no direct damage', ENEMY_INFO.cantor.label === 'Choir Cantor' && ENEMY_INFO.cantor.hp > 0 && ENEMY_INFO.cantor.damage === 0 && !ENEMY_INFO.cantor.boss);
const cantor = { kind: 'cantor', x: 0, z: 0, dead: false, spawning: false };
check('the Cantor slows the player inside its ring', cantorSlowFactor([cantor], 3, 0) === 1 - CANTOR_SLOW && cantorSlowFactor([cantor], CANTOR_SLOW_RADIUS, 0) === 1 - CANTOR_SLOW);
check('the slow ends outside the ring or when the Cantor is down', cantorSlowFactor([cantor], CANTOR_SLOW_RADIUS + 0.5, 0) === 1 && cantorSlowFactor([{ ...cantor, dead: true }], 1, 0) === 1 && cantorSlowFactor([{ ...cantor, spawning: true }], 1, 0) === 1 && cantorSlowFactor([{ kind: 'stalker', x: 0, z: 0, dead: false, spawning: false }], 1, 0) === 1);
const floors = Array.from({ length: 80 }, (_, i) => generateLayout({ depth: 3, seed: i + 1 }));
const withChest = floors.filter((l) => l.chest);
check('some dungeon floors hold a cursed chest', withChest.length > 0 && withChest.length < floors.length, `${withChest.length}`);
check('chests wait in the exit room, near the gate', withChest.every((l) => l.kind === 'dungeon' && l.chest.room === l.exitIdx && Math.hypot(l.chest.x - l.portal.x, l.chest.z - l.portal.z) >= 3.5)
  && withChest.filter((l) => Math.hypot(l.chest.x - l.portal.x, l.chest.z - l.portal.z) < 10).length / withChest.length > 0.9);
check('a seed places the same chest', withChest.every((l) => JSON.stringify(generateLayout({ depth: 3, seed: l.seed }).chest) === JSON.stringify(l.chest)));
check('echo time banks half of what is left, up to three minutes', echoEarned(0, 60) === 30 && echoEarned(170, 60) === 10 && echoEarned(ECHO_TIME_CAP, 60) === 0 && echoEarned(0, -5) === 0);
const fireRow = [0, 10, 20, 30, 40, 50].map((x) => ({ x, z: 0 }));
check('the fire lights go to the nearest fires and do not swap on a near tie', nearestFires(fireRow, 0, 0, 4).join() === '0,1,2,3' && nearestFires(fireRow, 50, 0, 2).join() === '5,4' && nearestFires(fireRow, 20.5, 0, 2, [1]).join() === '2,1' && nearestFires([], 0, 0, 4).length === 0);
const oldRun = { at: 10, data: '{"wave":2}' }, doneRun = { at: 20, data: '' };
check('the newer saved run wins and a finished run never comes back', mergeRun(oldRun, doneRun).data === '' && mergeRun(doneRun, oldRun).data === '' && mergeRun(oldRun, null).data === oldRun.data && mergeRun({ at: 0, data: '' }, oldRun).data === oldRun.data && mergeRun({ at: 5, data: 'x'.repeat(DATA_LIMIT + 1) }, null).data === '');
const warA = { at: 5, data: JSON.stringify({ version: 1, party: 'a', won: { hunt: 2 }, glory: 50 }) };
const warB = { at: 9, data: JSON.stringify({ version: 1, party: 'b', won: { hold: 1, hunt: 1 }, glory: 30 }) };
const warAB = JSON.parse(mergeWar(warA, warB).data);
check('a merged war party keeps the newer gear and the most wins and glory', warAB.party === 'b' && warAB.won.hunt === 2 && warAB.won.hold === 1 && warAB.glory === 50 && mergeWar({ at: 0, data: '' }, warA).data === warA.data);
const tA = trophyDoc({ unlocked: { 'first-blood': true }, counters: { deaths: 4 } }), tB = trophyDoc({ unlocked: { champion: true }, counters: { scrapped: 7 } });
const tAB = mergeTrophyDocs(tA, tB);
check('trophies from both devices are kept', tAB.ids.join() === 'champion,first-blood' && tAB.deaths === 4 && tAB.scrapped === 7 && trophiesFromDoc(tAB).unlocked.champion === true && mergeTrophyDocs(null, null).ids.length === 0);
check('the quiet check picks Low only for a slow computer and never Max', quietLevel({ gpu: 'Apple M1', cores: 8, frameMs: 17 }) === 'high' && quietLevel({ gpu: 'Google SwiftShader', cores: 8 }) === 'low' && quietLevel({ cores: 2 }) === 'low' && quietLevel({ frameMs: 60 }) === 'low');
check('the Optimize test picks Max only with room to spare', testedLevel({ max: 8, high: 8 }) === 'max' && testedLevel({ max: 30, high: 14 }) === 'high' && testedLevel({ max: 90, high: 60 }) === 'low' && median([5, 1, 9]) === 5);
check('a graphics choice or an older Low setting beats the quiet check', graphicsLevel('max', {}, 'low') === 'max' && graphicsLevel(undefined, { lowQuality: true }, 'high') === 'low' && graphicsLevel(undefined, {}, 'low') === 'low' && graphicsLevel(undefined, {}, undefined) === 'high');
check('brightness stays in range and junk means normal', cleanBrightness(undefined) === 100 && cleanBrightness('junk') === 100 && cleanBrightness(500) === 200 && cleanBrightness(10) === 80 && cleanBrightness('145') === 145);
check('a scoreboard name is random words and numbers, fixed for each account', boardName('abc') === boardName('abc') && boardName('abc') !== boardName('abd') && ['a', 'zz', 'Q9x_long-account-id-000000', ''].every((id) => /^[A-Z][a-z]{2,11} [A-Z][a-z]{2,11} [0-9]{3}$/.test(boardName(id))));
const many = Array.from({ length: 30 }, (_, i) => scoreEntry(`A ${i}`, i % 10, i));
check('the scoreboard ranks by depth then kills, shows the top rows and escapes text', rankRows(many).length === SHOWN && rankRows(many)[0].depth === 9 && rankRows(many)[0].kills === 29 && !rowsHTML([scoreEntry('<img>', 1, 1)], '').includes('<img>') && scoreEntry('x', -4, 'junk').depth === 0);
check('the practice clock adds time for Hare\'s Leap and stops for Hold the Bell', demoClock('hare', 2) === 22 && demoClock('hare', 0.5) === 19.5 && demoClock('bell', 2) === 19 && demoClock('bell', 3.5) === 19 && demoClock('bell', 5) === 18);
const gp = (rarity, level, extra = {}) => ({ kind: 'gear', slot: 'plating', rarity, level, stats: {}, ...extra });
check('better gear goes on by rarity and level, never over a lock or a legendary', isBetterGear(gp('common', 1), null) && isBetterGear(gp('rare', 3), gp('common', 3)) && isBetterGear(gp('common', 9), gp('common', 2)) && !isBetterGear(gp('common', 3), gp('common', 3)) && !isBetterGear(gp('epic', 9), gp('common', 1, { locked: true })) && !isBetterGear(gp('epic', 20), gp('legendary', 1)));
const setWorn = { plating: gp('common', 1, { set: 'bone' }), boots: gp('common', 1, { set: 'bone', slot: 'boots' }) };
check('better gear never breaks an active set bonus by itself', !isBetterGear(gp('rare', 5), setWorn.plating, setWorn) && isBetterGear(gp('rare', 5, { set: 'bone' }), setWorn.plating, setWorn));
check('depth 1 has no chest', Array.from({ length: 40 }, (_, i) => generateLayout({ depth: 1, seed: i + 1 })).every((l) => !l.chest));
const summary = runSummary({ outcome: 'Fell', depth: 7, kills: 41, seed: 'ASH', dailyDate: '2026-01-02', gun: 'Test Gun', seconds: 605.9, grades: { swift: 2 } });
check('run summary lists the run', ['Daily Pit 2026-01-02', 'Fell at depth 7', '10:05', 'Swift 2 / Steady 0 / Scraped 0', 'Test Gun', 'Seed: ASH'].every((t) => summary.includes(t)), summary);
check('run summary has no email', !summary.includes('@'));
const faceX = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.X])], []);
check('X reloads', faceX && faceX.reload);
const viewBtn = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.BACK])], []);
check('View opens the arsenal', viewBtn && viewBtn.arsenal);
const startBtn = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.START])], []);
check('Start pauses', startBtn && startBtn.pause);
const repeatA = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.A])], faceA.buttons);
check('held button is not a new press', repeatA && !repeatA.jump && !repeatA.confirm);
check('every remappable controller action has a label and a unique default button', PAD_ACTIONS.length === 10 && new Set(PAD_ACTIONS.map((a) => a.id)).size === PAD_ACTIONS.length && new Set(Object.values(DEFAULT_PAD_BINDINGS)).size === PAD_ACTIONS.length && PAD_ACTIONS.every((a) => !!a.label && isPadButton(DEFAULT_PAD_BINDINGS[a.id])));
const relicPad = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.DOWN])], []);
check('D-pad down uses the sigil power by default', relicPad && relicPad.relic);
check('controller buttons have short player labels', padButtonLabel(PAD_BUTTONS.A) === 'A' && padButtonLabel(PAD_BUTTONS.B) === 'B' && padButtonLabel(PAD_BUTTONS.LB) === 'LB' && padButtonLabel(PAD_BUTTONS.BACK) === 'VIEW' && padButtonLabel(PAD_BUTTONS.START) === 'START' && padButtonLabel(PAD_BUTTONS.R3) === 'R3' && padButtonLabel(99) === '?' && PAD_CANCEL_BUTTON === PAD_BUTTONS.B);
const padSwap = setPadBinding(DEFAULT_PAD_BINDINGS, 'jump', PAD_BUTTONS.RB);
check('giving a used controller button swaps the two actions', padSwap.jump === PAD_BUTTONS.RB && padSwap.bomb === PAD_BUTTONS.A && new Set(Object.values(padSwap)).size === PAD_ACTIONS.length);
const padRebound = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.RB])], [], { padBindings: padSwap });
check('a remapped controller button does the new action in play', padRebound && padRebound.jump && !padRebound.bomb);
const padOld = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.A])], [], { padBindings: padSwap });
check('the old controller button stops doing the moved action', padOld && !padOld.jump && padOld.bomb && padOld.confirm);
const pauseSwap = setPadBinding(DEFAULT_PAD_BINDINGS, 'pause', PAD_BUTTONS.LB);
const padMenuPause = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.LB])], [], { padBindings: pauseSwap });
const padOldPause = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.START])], [], { padBindings: pauseSwap });
check('a remapped pause button pauses in play and menus', padMenuPause && padMenuPause.pause && !padMenuPause.melee && padOldPause && padOldPause.melee && !padOldPause.pause, JSON.stringify({ padMenuPause, padOldPause }));
const padHeld = readPad([mockPad([0, 0, 0, 0], [PAD_BUTTONS.RB])], padRebound.buttons, { padBindings: padSwap });
check('a held remapped button is not a new press', padHeld && !padHeld.jump);

// --- Cloud save merging -------------------------------------------------------
const save = (bestWave, volume, updatedAt) => ({ record: { bestWave }, settings: { volume, muted: false }, updatedAt });
check('records keep the best of both', mergeSave(save(3, 0.5, 2), save(9, 0.2, 1)).record.bestWave === 9);
check('newer cloud settings win', mergeSave(save(1, 0.7, 0), save(1, 0.2, 5)).settings.volume === 0.2);
check('newer local settings win', mergeSave(save(1, 0, 9), save(1, 0.2, 5)).settings.volume === 0);

// A transaction against a document another device has already improved.
let stored = save(12, 0.4, 50);
const fakeStore = {
  runTransaction: (db, run) => run({
    get: async () => ({ exists: () => true, data: () => stored }),
    set: (ref, data) => { stored = data; },
  }),
};
const synced = await mergeIntoCloud(fakeStore, {}, save(4, 0.9, 10));
check('a sync never lowers a cloud record', stored.record.bestWave === 12 && synced.record.bestWave === 12);
check('a sync keeps the newer settings and their time', stored.settings.volume === 0.4 && stored.updatedAt === 50);
check('a sync stores only the game fields, never the email', Object.keys(stored).sort().join(',') === 'champion,daily,record,settings,updatedAt');

const odd = normalizeSettings({ fov: 500, sensitivity: 'x', invertY: 1 });
check('settings stay in range', odd.fov === 100 && odd.sensitivity === 1 && odd.invertY === true && odd.volume === 0.7);
check('old saves gain the new settings', mergeSave(save(1, 0.3, 1), null).settings.fov === 78);
const freshSettings = normalizeSettings({});
check('grain starts on and the low-quality preset starts off', freshSettings.grain === true && freshSettings.lowQuality === false);
check('graphics flags keep stored values', normalizeSettings({ grain: false, lowQuality: true }).grain === false && normalizeSettings({ lowQuality: true }).lowQuality === true);
check('the tutorial starts on and remembers when skipped', freshSettings.tutorialDone === false && normalizeSettings({ tutorialDone: true }).tutorialDone === true);
check('old settings gain controller defaults', freshSettings.deadzone === 0.18 && freshSettings.controllerAim === 1 && freshSettings.vibration === false);
check('a resting thumb does not move', JSON.stringify(stickInput(3, 4)) === JSON.stringify({ moveX: 0, moveY: 0, sprint: false }));
check('a full push forward walks, and further sprints', stickInput(0, -56).moveY === -1 && !stickInput(0, -56).sprint && stickInput(0, -90).sprint && !stickInput(0, 90).sprint);
check('the stick never moves faster than full', Math.abs(Math.hypot(stickInput(200, 200).moveX, stickInput(200, 200).moveY) - 1) < 1e-9);
check('a quick flick turns further than a slow drag', dragGain(4, 16) < 1 && dragGain(60, 16) > 1.4 && dragGain(900, 16) === 1.8);
check('aim assist pulls toward an enemy near the crosshair only', aimAssist(0, 0, -0.5, 0, -10, 0.1).yaw > 0 && aimAssist(0, 0, 0, 0.5, -10, 0.1).pitch > 0 && aimAssist(0, 0, 5, 0, -10, 0.1) === null && aimAssist(Math.PI - 0.01, 0, 0.05, 0, 10, 0.1) !== null);
check('the touch stick starts on the left side normally and the right side left-handed', stickSide(100, 800, false) && !stickSide(650, 800, false) && !stickSide(100, 800, true) && stickSide(650, 800, true) && !stickSide(400, 800, false) && !stickSide(400, 800, true));
const tiltBack = fallTilt(Math.PI, 1), tiltSide = fallTilt(Math.PI / 2, 1);
check('a body tips the way the blow was going', tiltBack.x < -0.99 && Math.abs(tiltBack.z) < 1e-9 && tiltSide.z < -0.99 && Math.abs(tiltSide.x) < 1e-9);
check('a body falls, lies, sinks and is gone; big ones take longer', deathPose(0).tip === 0 && deathPose(1).tip === 1 && deathPose(1).sink === 0 && !deathPose(2.7).done && deathPose(2.9).done && !deathPose(2.9, 1.7).done);
const slotGun = (type, dps, extra = {}) => ({ type, dps, rarity: 'common', ...extra });
check('each kind of gun has its own slot', ['pistol', 'shotgun', 'smg', 'rifle', 'sniper'].map(slotFor).join() === '0,1,2,2,3');
check('a stronger gun takes the slot, a weaker or locked one stays out', isBetter(slotGun('smg', 120), slotGun('rifle', 100)) && !isBetter(slotGun('smg', 101), slotGun('rifle', 100)) && !isBetter(slotGun('smg', 500), slotGun('rifle', 100, { locked: true })));
check('a legendary is not traded away for damage', !isBetter(slotGun('smg', 300), slotGun('smg', 100, { rarity: 'legendary' })) && isBetter(slotGun('smg', 80, { rarity: 'legendary' }), slotGun('smg', 100)));
const sorted = arrange([slotGun('rifle', 10), slotGun('pistol', 5), slotGun('smg', 20)]);
check('a list of guns sorts into slots and stores the rest', sorted.weapons.map((g) => g?.type || '-').join() === 'pistol,-,smg,-' && sorted.extra.length === 1 && sorted.extra[0].type === 'rifle');
check('music starts at 0.6', freshSettings.music === 0.6);
check('music stays between silence and full', normalizeSettings({ music: 9 }).music === 1 && normalizeSettings({ music: -1 }).music === 0 && normalizeSettings({ music: 0.35 }).music === 0.35);
const musicAt = (music, updatedAt) => ({ record: { bestWave: 1 }, settings: { volume: 0.5, muted: false, music }, updatedAt });
check('newer music volume wins and older music stays local', mergeSave(musicAt(0.1, 1), musicAt(0.9, 5)).settings.music === 0.9 && mergeSave(musicAt(0.1, 9), musicAt(0.9, 5)).settings.music === 0.1 && mergeSave(musicAt(0.4, 1), null).settings.music === 0.4);
const controllerHigh = normalizeSettings({ deadzone: 9, controllerAim: 9, vibration: true });
const controllerLow = normalizeSettings({ deadzone: -1, controllerAim: 0, vibration: 0 });
check('controller settings stay in range', controllerHigh.deadzone === 0.35 && controllerHigh.controllerAim === 2 && controllerHigh.vibration === true && controllerLow.deadzone === 0.05 && controllerLow.controllerAim === 0.5 && controllerLow.vibration === false);
check('controller settings keep stored values', normalizeSettings({ deadzone: 0.24, controllerAim: 1.5, vibration: true }).deadzone === 0.24 && normalizeSettings({ controllerAim: 1.5 }).controllerAim === 1.5);
check('old cloud settings gain controller defaults', mergeSave(save(1, 0.3, 1), { record: { bestWave: 1 }, settings: { volume: 0.3 }, updatedAt: 5 }).settings.deadzone === 0.18 && mergeSave(save(1, 0.3, 1), { record: { bestWave: 1 }, settings: { volume: 0.3 }, updatedAt: 5 }).settings.controllerAim === 1 && mergeSave(save(1, 0.3, 1), { record: { bestWave: 1 }, settings: { volume: 0.3 }, updatedAt: 5 }).settings.vibration === false);
check('sights and sprint toggles start off', freshSettings.toggleAim === false && freshSettings.toggleSprint === false);
check('toggle settings keep stored values', normalizeSettings({ toggleAim: true, toggleSprint: 1 }).toggleAim === true && normalizeSettings({ toggleSprint: 1 }).toggleSprint === true);
check('text size starts normal and stays in three steps', freshSettings.textSize === 1 && normalizeSettings({ textSize: 9 }).textSize === 2 && normalizeSettings({ textSize: -3 }).textSize === 0 && normalizeSettings({ textSize: 1.6 }).textSize === 2);

// --- Screen wake lock --------------------------------------------------------
let lockRequests = [];
let lockReleases = 0;
const fakeLock = () => ({ addEventListener() {}, release() { lockReleases += 1; return Promise.resolve(); } });
const lockNav = { wakeLock: { request: async (type) => { lockRequests.push(type); return fakeLock(); } } };
let wantScreen = true;
const wake = createWakeLock({ canPlay: () => wantScreen, nav: () => lockNav });
wake.sync();
await new Promise((done) => setTimeout(done, 0));
check('the screen wake lock asks for the screen while playing', lockRequests.join() === 'screen' && wake.held && wake.wanted, JSON.stringify({ lockRequests, held: wake.held }));
wantScreen = false;
wake.sync();
check('the screen wake lock lets go on pause', !wake.held && lockReleases === 1 && !wake.wanted, `${lockReleases}`);
wantScreen = true;
wake.sync();
await new Promise((done) => setTimeout(done, 0));
check('the screen wake lock asks again after resume', wake.held && lockRequests.length === 2, `${lockRequests.length}`);
wake.hide();
check('hiding the tab lets the screen wake lock go at once', !wake.held && lockReleases === 2 && !wake.wanted, `${lockReleases}`);
const noWake = createWakeLock({ canPlay: () => true, nav: () => ({}) });
noWake.sync();
check('a browser without a screen wake lock is ignored', !noWake.held && noWake.wanted);
const refusedWake = createWakeLock({ canPlay: () => true, nav: () => ({ wakeLock: { request: () => Promise.reject(new Error('denied')) } }) });
refusedWake.sync();
await new Promise((done) => setTimeout(done, 0));
check('a refused screen wake lock does not throw or count as held', !refusedWake.held);

// --- New-version notice ------------------------------------------------------
const noticeState = { mode: 'menu' };
const noticeEl = { hidden: true, classList: { toggle(cls, on) { if (cls === 'hidden') noticeEl.hidden = on; } } };
let noticeClicks = 0;
const noticeButton = { addEventListener(type, fn) { if (type === 'click') noticeButton.click = fn; } };
const notice = createUpdateNotice({ el: noticeEl, button: noticeButton, state: noticeState, reload: () => { noticeClicks += 1; } });
notice.sync();
check('the update notice starts hidden and a click before it is ready does nothing', noticeEl.hidden && !notice.ready() && (noticeButton.click(), noticeClicks === 0));
notice.markReady();
check('the update notice shows on the title screen', notice.ready() && !noticeEl.hidden && notice.isShown());
noticeState.mode = 'playing';
notice.sync();
check('the update notice hides during a run', noticeEl.hidden && !notice.isShown());
noticeState.mode = 'paused';
notice.sync();
check('the update notice shows on the pause screen', !noticeEl.hidden && notice.isShown());
noticeButton.click();
check('the reload button reloads only after a click', noticeClicks === 1);
const swFirst = { controller: null, addEventListener(type, fn) { swFirst[type] = fn; } };
let readyFirst = 0;
watchForUpdate({ sw: swFirst, register: null, onReady: () => { readyFirst += 1; } });
swFirst.controllerchange();
const firstClaim = readyFirst;
swFirst.controllerchange();
check('the first service worker claim shows no notice, a later one does', firstClaim === 0 && readyFirst === 1, `${firstClaim},${readyFirst}`);
const swNext = { controller: {}, addEventListener(type, fn) { swNext[type] = fn; } };
const regNext = { waiting: null, installing: null, addEventListener(type, fn) { regNext[type] = fn; } };
let readyNext = 0;
watchForUpdate({ sw: swNext, register: Promise.resolve(regNext), onReady: () => { readyNext += 1; } });
await new Promise((done) => setTimeout(done, 0));
const workerNext = { state: 'installing', addEventListener(type, fn) { workerNext[type] = fn; } };
regNext.installing = workerNext;
regNext.updatefound();
workerNext.state = 'installed';
workerNext.statechange();
check('an installed service worker also marks the new version ready', readyNext === 1, `${readyNext}`);

// --- Slow-frame low-quality hint ---------------------------------------------
// Frames must stay slow for a few seconds in a row before the hint asks.
const slowHint = createSlowHint();
const slowBlock = () => slowHint.add(0.5, 0.04, true);
check('slow frames must last a few seconds before the hint', SLOW_SECONDS === 3 && [slowBlock(), slowBlock(), slowBlock(), slowBlock(), slowBlock()].every((asked) => asked === false) && slowBlock() === true);
const slowReset = createSlowHint();
slowReset.add(0.5, 0.04, true);
slowReset.add(0.5, 0.04, true);
check('one fast block clears the slow streak', slowReset.add(0.5, 0.012, true) === false && slowReset.slowSeconds === 0);
check('a paused game, menu or stall does not count as slow play', slowReset.add(0.5, 0.04, false) === false && slowReset.slowSeconds === 0 && createSlowHint().add(0, 0.04, true) === false);
check('the slow threshold sits just above 30 frames a second', createSlowHint().add(SLOW_SECONDS, SLOW_FRAME_MS / 1000, true) === false && createSlowHint().add(SLOW_SECONDS, SLOW_FRAME_MS / 1000 + 0.001, true) === true);
check('the hint is offered only when low quality is off and unanswered', shouldSuggestLowQuality({ lowQuality: false, lowQualitySuggested: false }) === true && shouldSuggestLowQuality({ lowQuality: true, lowQualitySuggested: false }) === false && shouldSuggestLowQuality({ lowQuality: false, lowQualitySuggested: true }) === false);
check('the hint starts unanswered and keeps a saved answer', freshSettings.lowQualitySuggested === false && normalizeSettings({ lowQualitySuggested: true }).lowQualitySuggested === true);

// --- Key bindings ------------------------------------------------------------
check('every action has a label and a unique default key', BINDABLE_ACTIONS.length === 15 && new Set(BINDABLE_ACTIONS.map((a) => a.id)).size === BINDABLE_ACTIONS.length && new Set(Object.values(DEFAULT_BINDINGS)).size === BINDABLE_ACTIONS.length && BINDABLE_ACTIONS.every((a) => !!a.label && isBindableCode(DEFAULT_BINDINGS[a.id])));
check('the sigil power starts on Q', DEFAULT_BINDINGS.relic === 'KeyQ' && actionForCode(DEFAULT_BINDINGS, 'KeyQ') === 'relic' && actionKeyLabel(DEFAULT_BINDINGS, 'relic') === 'Q');
check('Spur Dash starts on F and D-pad up with a 10 second cooldown', DEFAULT_BINDINGS.dash === 'KeyF' && actionForCode(DEFAULT_BINDINGS, 'KeyF') === 'dash' && actionKeyLabel(DEFAULT_BINDINGS, 'dash') === 'F' && DEFAULT_PAD_BINDINGS.dash === PAD_BUTTONS.UP && PAD_ACTIONS.some((a) => a.id === 'dash' && a.def === PAD_BUTTONS.UP) && BOOT_DASH_TIME === 0.2 && BOOT_DASH_DISTANCE === 4.5 && Math.abs(BOOT_DASH_SPEED - 22.5) < 1e-9 && BOOT_DASH_COOLDOWN === 10 && BOOT_DASH_DESC.includes('4.5'));
const dashState = createDashState(); dashState.cooldown = 10; dashState.timer = 0.2; dashState.dirX = 1; dashState.dirZ = 1; resetDashState(dashState);
check('resetting Spur Dash readies it and clears its dash', dashState.cooldown === 0 && dashState.timer === 0 && dashState.dirX === 0 && dashState.dirZ === 0 && tickRelicCooldown(dashState.cooldown, 1) === 0);
check('key labels use short player text', keyLabel('KeyW') === 'W' && keyLabel('ShiftRight') === 'SHIFT' && keyLabel('Space') === 'SPACE' && keyLabel('ArrowUp') === 'UP' && keyLabel('Digit5') === '5');
check('old saves gain the default keys', JSON.stringify(freshSettings.bindings) === JSON.stringify(DEFAULT_BINDINGS));
const savedKeys = normalizeSettings({ bindings: { forward: 'KeyI', sprint: 'ShiftRight', jump: 'Escape', interact: 'Digit1', melee: 'not-a-key' } }).bindings;
check('saved keys keep good values and reject bad ones', savedKeys.forward === 'KeyI' && savedKeys.sprint === 'ShiftLeft' && savedKeys.jump === 'Space' && savedKeys.interact === 'KeyE' && savedKeys.melee === 'KeyV');
const swapKeys = setBinding(DEFAULT_BINDINGS, 'forward', 'KeyS');
check('giving a used key swaps the two actions', swapKeys.forward === 'KeyS' && swapKeys.back === 'KeyW' && new Set(Object.values(swapKeys)).size === BINDABLE_ACTIONS.length);
check('reserved keys are rejected', setBinding(DEFAULT_BINDINGS, 'jump', 'Escape').jump === 'Space' && !isBindableCode('Digit2') && !isBindableCode('Escape'));
const dupKeys = normalizeBindings({ forward: 'KeyS', back: 'KeyS', jump: 'not-a-key' });
check('duplicate saved keys still leave one key per action', new Set(Object.values(dupKeys)).size === BINDABLE_ACTIONS.length && isBindableCode(dupKeys.jump) && isBindableCode(dupKeys.forward) && isBindableCode(dupKeys.back));
check('key codes map back to actions', actionForCode(DEFAULT_BINDINGS, 'KeyW') === 'forward' && actionForCode(DEFAULT_BINDINGS, 'ShiftRight') === 'sprint' && actionForCode(DEFAULT_BINDINGS, 'Escape') === null && actionForCode(swapKeys, 'KeyS') === 'forward' && actionForCode(swapKeys, 'KeyW') === 'back');
check('held keys follow the chosen keys', isActionDown({ ShiftRight: true }, DEFAULT_BINDINGS, 'sprint') && !isActionDown({ ArrowUp: true }, DEFAULT_BINDINGS, 'forward') && isActionDown({ KeyS: true }, swapKeys, 'forward'));
check('hints show the chosen keys', bindingHint(DEFAULT_BINDINGS, 'move') === 'W A S D' && bindingHint(DEFAULT_BINDINGS, 'pause') === 'P / ESC' && bindingHint(DEFAULT_BINDINGS, 'pause-key') === 'P' && bindingHint({ ...DEFAULT_BINDINGS, interact: 'KeyF' }, 'interact') === 'F' && actionKeyLabel(swapKeys, 'back') === 'W');
// --- Sigil active powers -----------------------------------------------------
const plainSigil = generateGear({ slot: 'sigil', rarity: 'common', level: 1 });
const hareSigil = generateGear({ slot: 'sigil', key: 'hare', forceLegendary: true, level: 1 });
const tollSigil = generateGear({ slot: 'sigil', key: 'toll', forceLegendary: true, level: 1 });
check('a worn sigil picks its active power', powerForSigil(null) === null && powerForSigil(generateGear({ slot: 'boots' })) === null && powerForSigil(plainSigil).id === 'bell' && powerForSigil(tollSigil).id === 'bell' && powerForSigil(hareSigil).id === 'hare');
const foe = (x, extra = {}) => ({ x, z: 0, info: {}, ...extra });
const crowd = [foe(3), foe(20), foe(2, { info: { boss: true } }), foe(1, { dead: true })];
check('Hare\'s Leap throws back and stuns what is near; a boss only staggers', knockBack(crowd, 0, 0) === 2 && crowd[0].stun === LEAP_STUN && crowd[0].knock.vx > 0 && !crowd[1].stun && crowd[2].stun === LEAP_BOSS_STUN && !crowd[2].knock && !crowd[3].stun);
const mover = {};
const first = glide(mover, 4, 0, 9, 1 / 60);
for (let i = 0; i < 120; i++) glide(mover, 4, 0, 9, 1 / 60);
check('an enemy gathers speed and reaches the same top speed', first > 0 && first < 1 && Math.abs(mover.vx - 4) < 0.01);
const pair = [{ x: 0, z: 0, radius: 0.5, info: {} }, { x: 0, z: 0, radius: 0.5, info: {} }];
for (let i = 0; i < 120; i++) spread(pair, 1 / 60);
const held = [{ x: 0, z: 0, radius: 0.5, info: { boss: true } }, { x: 0.1, z: 0, radius: 0.5, info: {} }];
spread(held, 1);
check('enemies move apart and a boss is never shoved', Math.hypot(pair[0].x - pair[1].x, pair[0].z - pair[1].z) > 1 && held[0].x === 0 && held[1].x === 0.1);
check('the lean into a sidestep stays small', leanFor(100, 0, 0) === -LEAN_MAX && leanFor(0, 5, 0) === 0);
const rock = [{ x: 0, z: 10, r: 1.7 }];
check('a rock stops the dragon\'s fire and shelters what is behind it', laneReach(0, 0, 0, rock) === 10 && laneReach(0, 0, Math.PI, rock) === LANE_LENGTH && inLane(0, 6, 0, 0, 0, 10) && !inLane(0, 14, 0, 0, 0, 10) && !inLane(4, 6, 0, 0, 0, 10));
check('the dragon flies only while hurt, strong enough and winged', !wantsAir(1, true) && wantsAir(0.5, true) && !wantsAir(0.5, false) && !wantsAir(0.2, true));
const huntFoe = (x, z) => ({ x, z, info: {} });
check('the last few are hunted down, waiting ones too, but not a crowd', hunted([huntFoe(1, 1), { ...huntFoe(2, 2), dead: true }], [{ x: 3, z: 3, awake: false }]).length === 2 && hunted([1, 2, 3, 4, 5, 6].map((i) => huntFoe(i, 0)), []).length === 0);
check('the arrow points at the nearest from where you face', pointTo({ x: 0, z: 0 }, 0, [huntFoe(0, -10)]) === '↑ 10m' && pointTo({ x: 0, z: 0 }, 0, [huntFoe(4, 0), huntFoe(0, 30)]) === '→ 4m' && pointTo({ x: 0, z: 0 }, Math.PI, [huntFoe(0, -10)]) === '↓ 10m' && pointTo({ x: 0, z: 0 }, 0, []) === '');
check('sigil cards name the power and cooldown', sigilPowerText(plainSigil) === 'Hold the Bell · 45s cooldown' && sigilPowerText(hareSigil) === "Hare's Leap · 60s cooldown" && sigilPowerText(null) === '' && sigilPowerText(generateGear({ slot: 'boots' })) === '' && gearCardHTML(plainSigil).includes('POWER: Hold the Bell · 45s cooldown') && gearCardHTML(hareSigil).includes("POWER: Hare's Leap · 60s cooldown") && !gearCardHTML(generateGear({ slot: 'boots', rarity: 'common', level: 1 })).includes('POWER:'));
check('sigil power numbers stay modest', SIGIL_POWERS.bell.cooldown === 45 && SIGIL_POWERS.hare.cooldown === 60 && RELIC_CLOCK_STOP === 3 && RELIC_BELL_COOLDOWN === 45 && RELIC_HARE_CLOCK === 4 && RELIC_HARE_SPEED === 0.2 && RELIC_HARE_SPEED_TIME === 2 && RELIC_HARE_COOLDOWN === 60);
check('the cooldown helper counts down and stops at zero', tickRelicCooldown(45, 10) === 35 && tickRelicCooldown(0.5, 1) === 0 && tickRelicCooldown(10, -3) === 10 && tickRelicCooldown(-5, 1) === 0);
const relicState = createRelicState();
relicState.cooldown = 45; relicState.clockStop = 3; relicState.speedTimer = 2;
resetRelicState(relicState);
check('reset readies the sigil power and clears its effects', relicState.cooldown === 0 && relicState.clockStop === 0 && relicState.speedTimer === 0 && createRelicState().cooldown === 0);

const cloudKeys = { ...save(1, 0.8, 5), settings: { ...save(1, 0.8, 5).settings, bindings: swapKeys } };
check('cloud merges keep saved key bindings', mergeSave(save(1, 0.3, 1), cloudKeys).settings.bindings.forward === 'KeyS');
check('old saves gain the default controller buttons', JSON.stringify(freshSettings.padBindings) === JSON.stringify(DEFAULT_PAD_BINDINGS));
const savedPad = normalizeSettings({ padBindings: { jump: PAD_BUTTONS.RB, reload: 'x', melee: 99, pause: null } }).padBindings;
check('saved controller buttons keep good values and reject bad ones', savedPad.jump === PAD_BUTTONS.RB && savedPad.bomb === PAD_BUTTONS.A && savedPad.reload === PAD_BUTTONS.X && savedPad.melee === PAD_BUTTONS.LB && savedPad.pause === PAD_BUTTONS.START);
const dupPad = normalizePadBindings({ jump: PAD_BUTTONS.X, reload: PAD_BUTTONS.X });
check('duplicate saved controller buttons still leave one button per action', new Set(Object.values(dupPad)).size === PAD_ACTIONS.length && dupPad.jump !== dupPad.reload);
const cloudPad = { ...save(1, 0.8, 5), settings: { ...save(1, 0.8, 5).settings, padBindings: padSwap } };
check('cloud merges keep saved controller buttons', mergeSave(save(1, 0.3, 1), cloudPad).settings.padBindings.jump === PAD_BUTTONS.RB);

// --- Audio engine cleanup ----------------------------------------------------
const quietAudio = new AudioEngine();
const clearedTimers = [];
const realClearInterval = globalThis.clearInterval;
globalThis.clearInterval = (id) => { clearedTimers.push(id); realClearInterval(id); };
let closedCtx = 0;
quietAudio.musicTimer = 101;
quietAudio.farTimer = 202;
quietAudio.ctx = { close: () => { closedCtx++; } };
quietAudio.master = {};
quietAudio.sfx = {};
quietAudio.dispose();
globalThis.clearInterval = realClearInterval;
check('stopping the audio engine clears its timers and closes the context', clearedTimers.includes(101) && clearedTimers.includes(202) && closedCtx === 1 && quietAudio.ctx === null && quietAudio.master === null && quietAudio.sfx === null && quietAudio.musicTimer === null && quietAudio.farTimer === null);
// --- Settings stay in step across the game, rules and docs -------------------
const rulesText = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const cloudDoc = readFileSync(new URL('../docs/CLOUD-SAVES.md', import.meta.url), 'utf8');
const settingsKeys = Object.keys(normalizeSettings({})).sort();
const settingsBlock = rulesText.match(/function validSettings\(s\) \{([\s\S]*?)\n      \}/);
const rulesKeys = settingsBlock ? [...settingsBlock[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]).sort() : [];
check('cloud rules allow every settings key the game saves', rulesKeys.join() === settingsKeys.join(), rulesKeys.join() || 'no validSettings block');
const bindingsBlock = rulesText.match(/function validBindings\(b\) \{([\s\S]*?)\n      \}/);
const bindingIds = BINDABLE_ACTIONS.map((a) => a.id).sort();
const ruleBindingIds = bindingsBlock ? [...bindingsBlock[1].match(/hasOnly\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]).sort() : [];
// Firestore refuses a write once a rule passes 1000 expressions, so bindings are checked
// as whole lists. Never go back to one check per binding.
const keyPattern = bindingsBlock?.[1].match(/matches\('(.*)'\)/)?.[1];
const oneKey = keyPattern ? new RegExp(keyPattern) : null;
check('cloud rules allow each bindable action with a key code', ruleBindingIds.join() === bindingIds.join() && !!oneKey && oneKey.test(Object.values(DEFAULT_BINDINGS).join(' ')) && !oneKey.test('') && !bindingsBlock[1].includes('b.get('), ruleBindingIds.join());
const padBindingsBlock = rulesText.match(/function validPadBindings\(b\) \{([\s\S]*?)\n      \}/);
const padActionIds = PAD_ACTIONS.map((a) => a.id).sort();
const rulePadIds = padBindingsBlock ? [...padBindingsBlock[1].match(/hasOnly\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]).sort() : [];
const padValues = padBindingsBlock?.[1].match(/values\(\)\.hasOnly\(\[([0-9, ]+)\]\)/)?.[1].split(',').map(Number) || [];
check('cloud rules allow each remappable controller action with a button number', rulePadIds.join() === padActionIds.join() && padValues.length === 16 && padValues.every((v, i) => v === i) && !padBindingsBlock[1].includes('b.get('), rulePadIds.join());
const docSettingsRow = cloudDoc.split('\n').find((line) => line.startsWith('| `settings` |')) || '';
check('cloud docs list every settings key', settingsKeys.every((k) => docSettingsRow.includes('`' + k + '`')), docSettingsRow);
check('cloud docs describe the saved key bindings', cloudDoc.includes('| `settings.bindings` |'));
check('cloud docs describe the saved controller buttons', cloudDoc.includes('| `settings.padBindings` |') && cloudDoc.includes('`jump`') && cloudDoc.includes('`pause`'));
const validSaveBlock = rulesText.match(/function validSave\(d\) \{([\s\S]*?)\n      \}/);
const saveRuleKeys = validSaveBlock ? [...validSaveBlock[1].match(/hasOnly\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]).sort() : [];
const saveKeys = Object.keys(normalizeSave({})).sort();
check('cloud rules allow every save field the game writes', saveRuleKeys.join() === saveKeys.join(), `${saveRuleKeys.join()} / ${saveKeys.join()}`);
const championBlock = rulesText.match(/function validChampion\(c\) \{([\s\S]*?)\n      \}/);
const championRuleKeys = championBlock ? [...championBlock[1].match(/hasOnly\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]).sort() : [];
const championKeys = Object.keys(normalizeSave({ champion: { since: '2026-12-29T10:00:00.000Z', gun: null, seed: '', kills: 0 } }).champion).sort();
check('cloud rules allow every champion profile key', championRuleKeys.join() === championKeys.join(), championRuleKeys.join() || 'no validChampion block');
check('cloud rules keep the champion field optional and checked', !!validSaveBlock && validSaveBlock[1].includes("('champion' in d) || validChampion(d.champion)"));
const docChampionRow = cloudDoc.split('\n').find((line) => line.startsWith('| `champion` |')) || '';
check('cloud docs describe the champion profile fields', championKeys.every((k) => docChampionRow.includes('`' + k + '`')), docChampionRow);
const manualHTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manualBlock = manualHTML.slice(manualHTML.indexOf('id="manual"'), manualHTML.indexOf('id="loading"'));
check('the Field Manual lists the sigil power control and powers', manualBlock.includes('data-key="relic"') && manualBlock.includes('data-pad="relic"') && manualBlock.includes('Use sigil power') && manualBlock.includes('Hold the Bell') && manualBlock.includes("Hare's Leap"));
check('the Field Manual lists the boot dash control and effect', manualBlock.includes('data-key="dash"') && manualBlock.includes('data-pad="dash"') && manualBlock.includes('Use boot dash') && manualBlock.includes('Spur Dash'));

// Every enemy that can be met has a codex page; props do not.
check('every enemy has one codex page', BESTIARY.map((b) => b.kind).sort().join() === Object.keys(ENEMY_INFO).filter((k) => !ENEMY_INFO[k].prop).sort().join());
const foePages = bestiaryPages(metKinds(['husk', 'nonsense']));
check('enemy pages hide the name until met', foePages.filter((p) => p.unlocked).map((p) => p.kind).join() === 'husk' && foePages.every((p) => bestiaryHTML(p).includes(p.name.toUpperCase()) === p.unlocked) && metKinds('broken').size === 0);
const huskPage = foePages.find((p) => p.kind === 'husk'), stalkerPage = foePages.find((p) => p.kind === 'stalker');
check('met enemy pages hold a picture frame and unmet pages stay text only', bestiaryHTML(huskPage).includes('class="codex-art" data-art="husk"') && !bestiaryHTML(stalkerPage).includes('codex-art') && foePages.filter((p) => p.unlocked).every((p) => bestiaryHTML(p).includes(`data-art="${p.kind}"`)));

const lootPages = legendaryPages(foundNames(['Leech', 'Windstep', 'nonsense']));
check('every legendary has a codex page that hides its name until found', lootPages.length === 17 && lootPages.filter((p) => p.unlocked).map((p) => p.name).join() === 'Leech,Windstep' && lootPages.every((p) => p.desc && p.quote && p.kind && legendaryHTML(p).includes(p.name.toUpperCase()) === p.unlocked));
const legGunPage = lootPages.find((p) => p.name === 'Leech'), legGearPage = lootPages.find((p) => p.name === 'Windstep'), legLockedPage = lootPages.find((p) => p.name === 'Bonefather');
check('found legendary gun and gear pages show a picture and locked pages stay text only', legendaryHTML(legGunPage).includes('codex-gun-art') && legendaryHTML(legGearPage).includes('codex-gear-art') && !legendaryHTML(legLockedPage).includes('codex-art'));

// Gun and gear pages: one per gun type and gear slot, unlocked by picking one up.
const kitLocked = kitPages(metLoot([]));
const kitSome = kitPages(metLoot(['gun:pistol', 'gear:mask', 'nonsense']));
check('every gun type and gear slot has a codex page', kitLocked.length === 9 && kitLocked.every((p) => !p.unlocked && p.name && p.note && p.stats && p.hint) && kitLocked.map((p) => p.key).join() === 'gun:pistol,gun:smg,gun:shotgun,gun:rifle,gun:sniper,gear:plating,gear:boots,gear:mask,gear:sigil');
check('picking up a gun or gear unlocks only its own page', kitSome.filter((p) => p.unlocked).map((p) => p.key).join() === 'gun:pistol,gear:mask' && metLoot('broken').size === 0);
check('met gun and gear pages show a picture and locked pages stay text only', kitSome.filter((p) => p.unlocked).every((p) => lootPageHTML(p).includes('class="codex-art codex-') && lootPageHTML(p).includes('<svg')) && kitSome.filter((p) => !p.unlocked).every((p) => !lootPageHTML(p).includes('codex-art')));

// --- Field codex: Warlands story pages unlock as their people are met ---------
const codexLocked = codexPages({});
const codexVey = codexPages({ champion: true });
const codexHunt = codexPages({ champion: true, won: { hunt: 1, hold: 0 } });
const codexBoth = codexPages({ champion: true, won: { hunt: 1, hold: 1 } });
check('codex pages start locked and each one has a land, a name, text and a hint', CODEX_PAGES.length === 4 && codexLocked.every((p) => !p.unlocked && p.land && p.name && p.text && p.hint) && CODEX_PAGES.map((p) => p.id).join() === 'vey,ironmother,titheking,cinder');
check('becoming champion unlocks only the Marshal Vey page', codexVey.filter((p) => p.unlocked).map((p) => p.id).join() === 'vey');
check('the Iron Mother page unlocks only when both camp missions are won', codexHunt.filter((p) => p.unlocked).map((p) => p.id).join() === 'vey' && codexBoth.filter((p) => p.unlocked).map((p) => p.id).join() === 'vey,ironmother');
check('the later warlords stay locked with a hint even after the Iron Mother', codexBoth.filter((p) => !p.unlocked).length === 2 && codexBoth.filter((p) => !p.unlocked).every((p) => p.hint.length > 10));

// --- First-run tutorial -----------------------------------------------------
const tip = (id) => TUTORIAL_STEPS.find((s) => s.id === id);
const tipCtx = (moved = 0) => ({ moved, elapsed: 0 });
const noTipEvents = new Set();
check('the tutorial covers each main action in order', ['move', 'gear', 'shoot', 'reload', 'fight', 'clock', 'gate', 'arsenal'].every((id, i) => TUTORIAL_STEPS[i] && TUTORIAL_STEPS[i].id === id) && TUTORIAL_STEPS.every((s) => !!s.title && !!s.text && s.min > 0 && s.auto >= s.min && typeof s.trigger === 'function' && typeof s.done === 'function'));
check('the move tip ends when the player walks', tip('move').trigger({}) && tip('move').done({}, tipCtx(1.6)) && !tip('move').done({}, tipCtx(0.4)));
check('the gear tip comes near starter gear and ends when worn', tip('gear').trigger({ nearGear: true }) && !tip('gear').trigger({ wave: 1 }) && tip('gear').done({ hasGear: true }) && !tip('gear').done({ hasGear: false }));
check('the shoot tip waits for an enemy and ends on a shot', tip('shoot').trigger({ enemyAwake: true }) && !tip('shoot').trigger({ enemyAwake: false }) && tip('shoot').done({}, tipCtx(), new Set(['shoot'])) && !tip('shoot').done({}, tipCtx(), noTipEvents));
check('the reload tip waits for a low magazine and ends on reload', tip('reload').trigger({ magLow: true }) && !tip('reload').trigger({ magLow: false }) && tip('reload').done({}, tipCtx(), new Set(['reload'])) && !tip('reload').done({}, tipCtx(), noTipEvents));
check('the fight tip comes with the first fight and ends on melee or bomb', tip('fight').trigger({ enemyNear: true }) && tip('fight').trigger({ enemyAwake: true }) && !tip('fight').trigger({ enemyNear: false, enemyAwake: false }) && tip('fight').done({}, tipCtx(), new Set(['melee'])) && tip('fight').done({}, tipCtx(), new Set(['bomb'])) && !tip('fight').done({}, tipCtx(), noTipEvents));
check('the clock, gate and arsenal tips follow progress', tip('clock').trigger({ clockStarted: true }) && tip('gate').trigger({ gateOpen: true, prep: false }) && !tip('gate').trigger({ gateOpen: true, prep: true }) && tip('gate').done({ prep: true }) && tip('arsenal').trigger({ prep: true }) && tip('arsenal').done({}, tipCtx(), new Set(['arsenal'])));
check('records from another account stay behind', localRecordForAccount(save(8, 0.5, 1), 'acct-a', 'acct-b').record.bestWave === 0);
check('records stay local for the same account', localRecordForAccount(save(8, 0.5, 1), 'acct-a', 'acct-a').record.bestWave === 8);
check('guest records can join the first account', localRecordForAccount(save(8, 0.5, 1), '', 'acct-a').record.bestWave === 8);
check('a browser with no cloud user keeps its records', localRecordForAccount(save(8, 0.5, 1), 'acct-a', '').record.bestWave === 8);

// The Daily Pit best syncs with the cloud save.
const daily = (date, depth, kills) => ({ date, depth, kills });
const withDaily = (d, best = 5, updatedAt = 1) => ({ ...save(best, 0.5, updatedAt), daily: d });
check('daily best keeps the deeper score for the same day', mergeSave(withDaily(daily('2026-12-28', 4, 20)), withDaily(daily('2026-12-28', 6, 3))).daily.depth === 6);
check('daily best keeps more kills on the same depth and day', mergeSave(withDaily(daily('2026-12-28', 6, 10)), withDaily(daily('2026-12-28', 6, 8))).daily.kills === 10);
check('daily best takes the cloud score when the device has none', mergeSave(save(1, 0.3, 1), withDaily(daily('2026-12-28', 3, 4))).daily.depth === 3);
check('daily best stays local when the cloud has none', mergeSave(withDaily(daily('2026-12-28', 3, 4)), save(1, 0.3, 1)).daily.depth === 3);
check('the later day wins for a stale cloud daily best', mergeDaily(daily('2026-12-28', 2, 5), daily('2026-12-27', 9, 40)).date === '2026-12-28');
check('the later day wins for a stale local daily best', mergeDaily(daily('2026-12-27', 9, 40), daily('2026-12-28', 2, 5)).date === '2026-12-28');
check('a junk daily best is dropped', mergeSave(withDaily(daily('yesterday', 3, 4)), null).daily === null);
check('daily bests from another account stay behind', localRecordForAccount(withDaily(daily('2026-12-28', 3, 4)), 'acct-a', 'acct-b').daily === null);
stored = withDaily(daily('2026-12-28', 9, 30), 12, 50);
const syncedDaily = await mergeIntoCloud(fakeStore, {}, withDaily(daily('2026-12-28', 5, 12), 4, 10));
check('a sync writes the merged daily best and never lowers it', stored.daily.depth === 9 && syncedDaily.daily.depth === 9 && syncedDaily.daily.kills === 30);

// The champion profile syncs with the cloud save and belongs to the same account as records.
const champion = (since, gun = 'Pistol', seed = '42', kills = 3, rankRewards = 0) => ({ since, gun, seed, kills, rankRewards });
const withChampion = (p, best = 5, updatedAt = 1) => ({ ...save(best, 0.5, updatedAt), champion: p });
check('champion profile keeps the earliest first win', mergeChampion(champion('2026-12-29T10:00:00.000Z'), champion('2026-12-28T09:00:00.000Z', 'SMG', '7', 9)).since === '2026-12-28T09:00:00.000Z' && mergeSave(withChampion(champion('2026-12-29T10:00:00.000Z')), withChampion(champion('2026-12-28T09:00:00.000Z', 'SMG', '7', 9))).champion.gun === 'SMG');
check('champion profile takes the cloud copy when the device has none', mergeSave(save(1, 0.3, 1), withChampion(champion('2026-12-28T09:00:00.000Z'))).champion.gun === 'Pistol');
check('champion profile stays local when the cloud has none', mergeSave(withChampion(champion('2026-12-28T09:00:00.000Z')), save(1, 0.3, 1)).champion.kills === 3);
check('a junk champion profile is dropped', mergeSave(withChampion({ since: 'yesterday', kills: 3 }), null).champion === null && mergeSave({ ...save(1, 0.2, 1), champion: 'yes' }, null).champion === null);
check('champion profile keeps only known safe fields', JSON.stringify(normalizeSave({ champion: { since: '2026-12-28T09:00:00.000Z', gun: 7, seed: 'x'.repeat(60), kills: -4, rankRewards: 99, owner: 'me' } }).champion) === JSON.stringify({ since: '2026-12-28T09:00:00.000Z', gun: null, seed: 'x'.repeat(40), kills: 0, rankRewards: 4 }));
check('champion profile keeps the higher paid reward count and the earliest first win', mergeChampion(champion('2026-12-29T10:00:00.000Z', 'Pistol', '42', 3, 2), champion('2026-12-28T09:00:00.000Z', 'SMG', '7', 9, 1)).rankRewards === 2 && mergeChampion(champion('2026-12-29T10:00:00.000Z', 'Pistol', '42', 3, 2), champion('2026-12-28T09:00:00.000Z', 'SMG', '7', 9, 1)).since === '2026-12-28T09:00:00.000Z' && mergeSave(withChampion(champion('2026-12-29T10:00:00.000Z', 'Pistol', '42', 3, 1)), withChampion(champion('2026-12-28T09:00:00.000Z', 'SMG', '7', 9, 3))).champion.rankRewards === 3);
check('champion profiles from another account stay behind', localRecordForAccount(withChampion(champion('2026-12-28T09:00:00.000Z')), 'acct-a', 'acct-b').champion === null && localRecordForAccount(withChampion(champion('2026-12-28T09:00:00.000Z')), '', 'acct-a').champion.since === '2026-12-28T09:00:00.000Z');
stored = withChampion(champion('2026-12-28T09:00:00.000Z', 'Shotgun', '7', 9), 12, 50);
const syncedChampion = await mergeIntoCloud(fakeStore, {}, withChampion(champion('2026-12-29T10:00:00.000Z'), 4, 10));
check('a sync writes the merged champion profile and never lowers it', stored.champion.since === '2026-12-28T09:00:00.000Z' && stored.champion.gun === 'Shotgun' && syncedChampion.champion.kills === 9);

// Ground soot belongs to level geometry; creatures, hands, guns and loot turn it off.
const levelMat = toonMaterial(0xffffff);
const cleanMat = toonMaterial(0xffffff, { soot: false });
check('level materials keep ground soot', levelMat.soot === true);
check('creature, viewmodel and loot materials turn soot off', cleanMat.soot === false);
check('cloning a material keeps its soot setting', levelMat.clone().soot === true && cleanMat.clone().soot === false);

check('a click just before the gun is ready fires within the buffer', bufferedClick(1050, 1000, false) && bufferedClick(1000 + FIRE_BUFFER_MS, 1000, false));
check('an old click is not buffered', !bufferedClick(1000 + FIRE_BUFFER_MS + 1, 1000, false));
check('a fresh click always fires', bufferedClick(5000, 1000, true));
check('no click at all does not fire', !bufferedClick(5000, -1e9, false));

check('seeds ignore case and spaces', parseSeed('  Ash  Pit ').seed === parseSeed('ash pit').seed && parseSeed('  ') === null);
check('number seeds are kept', parseSeed('12345').seed === 12345);
const day = dailySeed(new Date('2030-01-02T23:00:00Z'));
check('the daily seed can be typed back', day.date === '2030-01-02' && parseSeed(day.label).seed === day.seed);
const sameFloor = () => JSON.stringify(generateLayout({ depth: 4, seed: floorSeed(day.seed, 4) }).spawns);
check('a seed replays its floors', sameFloor() === sameFloor() && floorSeed(1, 2) !== floorSeed(1, 3));
const seedUrl = seedLinkText('  ash  pit ', 'https://example.test/play/?old=1#frag');
check('a seed link keeps the page and sets the seed', seedUrl === 'https://example.test/play/?seed=ASH+PIT', seedUrl);
const seedRead = readSeedLink(new URL(seedUrl).search);
check('a seed link reads back', seedRead && seedRead.ok && seedRead.label === 'ASH PIT');
check('a seed link replays the typed seed', parseSeed(seedRead.label).seed === parseSeed('ash pit').seed);
check('the default seed link points at the live game', seedLinkText('12345') === 'https://adambeltz2.github.io/1st-Person/?seed=12345');
check('a page without a seed link is left alone', readSeedLink('') === null && readSeedLink('?x=1') === null);
check('empty and very long seed links are rejected', readSeedLink('?seed=').ok === false && readSeedLink(`?seed=${'A'.repeat(33)}`).ok === false);
const a1 = { date: 'd', depth: 4, kills: 9 };
check('daily best keeps the deeper run', betterDaily(a1, { date: 'd', depth: 3, kills: 50 }) === a1 && betterDaily(a1, { date: 'e', depth: 1, kills: 0 }).date === 'e');
const weekMon = new Date('2026-12-28T00:00:00Z'), weekSun = new Date('2027-01-03T23:59:59Z'), weekNext = new Date('2027-01-04T00:00:00Z');
const weeklyA = weeklySeed(weekMon), weeklyB = weeklySeed(weekSun), weeklyC = weeklySeed(weekNext);
check('the weekly challenge uses one seed for the same UTC week', weekKey(weekMon) === '2026-12-28' && weekKey(weekSun) === '2026-12-28' && weekKey(weekNext) === '2027-01-04' && weeklyA.seed === weeklyB.seed && weeklyA.label === 'WEEKLY 2026-12-28' && parseSeed(weeklyA.label).seed === weeklyA.seed && weeklyA.seed !== weeklyC.seed && weeklyA.seed !== dailySeed(weekMon).seed, JSON.stringify({ weeklyA, weeklyC }));
const weeklyTwists = new Set(Array.from({ length: 40 }, (_, i) => weeklyTwistFor(weekKey(new Date(Date.UTC(2027, 0, 4 + i * 7))))));
check('the weekly twist is fixed for the week and reuses the Daily Pit rule pool', TWIST_KEYS.includes(weeklyTwistFor(weeklyA.week)) && weeklyTwistFor(weeklyA.week) === weeklyTwistFor(weeklyB.week) && weeklyTwists.size > 1 && floorRule(1, { kind: 'weekly', week: weeklyA.week, seed: weeklyA.seed }) === weeklyTwistFor(weeklyA.week) && floorRule(1, { kind: 'weekly', week: weeklyC.week, seed: weeklyC.seed }) === weeklyTwistFor(weeklyC.week) && floorRule(1, { kind: 'seeded', seed: weeklyA.seed }) === null, JSON.stringify({ twist: weeklyTwistFor(weeklyA.week), weeks: weeklyTwists.size }));
const wb = { week: '2026-12-28', depth: 4, kills: 9 };
check('weekly best keeps the deeper run and starts over in a new week', betterWeekly(wb, { week: '2026-12-28', depth: 3, kills: 50 }) === wb && betterWeekly(wb, { week: '2026-12-28', depth: 4, kills: 12 }).kills === 12 && betterWeekly(wb, { week: '2027-01-04', depth: 1, kills: 0 }).week === '2027-01-04');
check('the weekly best stays out of the cloud save shape', !('weekly' in normalizeSave({ record: {}, settings: {}, weekly: wb })) && normalizeSave({ record: {}, settings: {}, weekly: wb }).daily === null);
const weeklySummary = runSummary({ outcome: 'Fell', depth: 2, kills: 3, seed: weeklyA.label, weeklyWeek: weeklyA.week, twist: 'LONG BELL', gun: 'Pistol', seconds: 61, grades: {} });
check('the run summary names the Weekly Challenge and its twist', weeklySummary.includes('Weekly Challenge 2026-12-28 · LONG BELL') && weeklySummary.includes('Seed: WEEKLY 2026-12-28'), weeklySummary);
check('the streak day uses the player local date', localDay(new Date(2026, 11, 30, 23, 30)) === '2026-12-30');
check('the first Daily Pit floor starts a streak at one', JSON.stringify(updateStreak(null, '2026-12-30')) === JSON.stringify({ last: '2026-12-30', count: 1 }));
const sameDayStreak = updateStreak({ last: '2026-12-30', count: 3 }, '2026-12-30');
check('clearing again on the same day keeps the streak', sameDayStreak.count === 3 && sameDayStreak.last === '2026-12-30');
check('clearing on the next day raises the streak by one', updateStreak({ last: '2026-12-29', count: 2 }, '2026-12-30').count === 3);
check('a missed day resets the streak to one', updateStreak({ last: '2026-12-28', count: 9 }, '2026-12-30').count === 1);
check('a streak carries across the new year', updateStreak({ last: '2026-12-31', count: 4 }, '2027-01-01').count === 5);
check('the title shows a streak from today or yesterday only', currentStreak({ last: '2026-12-30', count: 3 }, '2026-12-30') === 3 && currentStreak({ last: '2026-12-29', count: 3 }, '2026-12-30') === 3 && currentStreak({ last: '2026-12-28', count: 3 }, '2026-12-30') === 0);
check('junk streaks are ignored and one day reads as one day', normalizeStreak({ last: 'yesterday', count: 4 }) === null && normalizeStreak({ last: '2026-12-30', count: 0 }) === null && streakText(1) === 'Daily streak: 1 day' && streakText(3) === 'Daily streak: 3 days' && streakText(0) === '');
check('streak rewards pay once at 3, 7 and 30 days', STREAK_REWARDS.length === 3 && streakReward(0, 2).credits === 0 && streakReward(0, 2).paid === 0 && streakReward(0, 3).credits === 50 && streakReward(0, 3).paid === 3 && streakReward(3, 6).credits === 0 && streakReward(3, 7).credits === 150 && streakReward(3, 7).paid === 7 && streakReward(7, 30).credits === 500 && streakReward(7, 30).paid === 30 && streakReward(30, 40).credits === 0 && streakReward(0, 30).credits === 700, JSON.stringify(STREAK_REWARDS));
check('daily and weekly bests are cleaned and merged by date', normalizeDailyBest({ date: '2026-12-30', depth: 9, kills: 3.8 }).kills === 3 && normalizeDailyBest({ date: 'bad', depth: 1, kills: 1 }) === null && normalizeWeeklyBest({ week: '2026-12-28', depth: 4, kills: 8 }).depth === 4 && normalizeWeeklyBest({ week: 'nope', depth: 4, kills: 8 }) === null && mergeDailyBest(null, { date: '2026-12-29', depth: 2, kills: 1 }).depth === 2 && mergeDailyBest({ date: '2026-12-30', depth: 3, kills: 1 }, { date: '2026-12-29', depth: 9, kills: 9 }).date === '2026-12-30' && mergeDailyBest({ date: '2026-12-30', depth: 3, kills: 1 }, { date: '2026-12-30', depth: 4, kills: 1 }).depth === 4 && mergeDailyBest({ date: '2026-12-29', depth: 3, kills: 1 }, { date: '2026-12-30', depth: 1, kills: 1 }).date === '2026-12-30' && mergeWeeklyBest({ week: '2026-12-21', depth: 5, kills: 1 }, { week: '2026-12-28', depth: 1, kills: 1 }).week === '2026-12-28' && mergeWeeklyBest({ week: '2026-12-28', depth: 5, kills: 1 }, { week: '2026-12-28', depth: 5, kills: 9 }).kills === 9);
check('streaks merge by the newer day and keep the longer on the same day', mergeStreak(null, null) === null && mergeStreak({ last: '2026-12-29', count: 4 }, null).count === 4 && mergeStreak({ last: '2026-12-29', count: 4 }, { last: '2026-12-30', count: 1 }).count === 1 && mergeStreak({ last: '2026-12-30', count: 2 }, { last: '2026-12-30', count: 5 }).count === 5 && mergeStreak({ last: '2026-12-30', count: 5 }, { last: '2026-12-30', count: 2 }).count === 5);
check('practice times read as minutes and seconds', secondsText(65) === '1:05' && secondsText(0) === '0:00' && secondsText(-5) === '0:00' && secondsText(59.6) === '1:00');

const champions = new Set();
for (let depth = 5; depth <= 60; depth += 5) for (let seed = 0; seed < 3; seed++) champions.add(championFor(depth, seed));
check('every champion variant appears', Object.keys(CHAMPIONS).every((k) => champions.has(k)));
check('story champions stay the same', championFor(5, 1) === 'plain' && championFor(10, 2) === 'plain');

check('market prices rise with depth', marketStock(8).every((item, i) => item.price > marketStock(1)[i].price));
check('a discount lowers every price', marketStock(3, 0.3).every((item, i) => item.price < marketStock(3)[i].price));

check('two of a set activate it', activeSets({ a: { set: 'ash' }, b: { set: 'ash' }, c: { set: 'bone' } }).join() === 'ash');
check('one piece is not a set', activeSets({ a: { set: 'choir' }, b: null }).length === 0);
check('three pieces of a two-piece set still activate it once', activeSets({ a: { set: 'ash' }, b: { set: 'ash' }, c: { set: 'ash' } }).join() === 'ash');
check('the Aegis set needs all four pieces', activeSets({ a: { set: 'aegis' }, b: { set: 'aegis' }, c: { set: 'aegis' } }).length === 0 && activeSets({ a: { set: 'aegis' }, b: { set: 'aegis' }, c: { set: 'aegis' }, d: { set: 'aegis' } }).join() === 'aegis');
const oldSetStats = new Set(['ash', 'bone', 'choir'].flatMap((k) => Object.keys(GEAR_SETS[k].stats)));
check('the new two-piece sets use new stats', ['gale', 'lodestone', 'toll'].every((k) => Object.keys(GEAR_SETS[k].stats).some((s) => !oldSetStats.has(s))));
check('every set has a name, known stats and a piece count', Object.keys(GEAR_SETS).length === 7 && Object.keys(GEAR_SETS).every((k) => !!GEAR_SETS[k].name && setPiecesNeeded(k) >= 2 && setPiecesNeeded(k) <= GEAR_ORDER.length && Object.keys(GEAR_SETS[k].stats).every((s) => s in GEAR_STAT_INFO) && setText(k).includes(`(${setPiecesNeeded(k)})`)));
check('only Aegis needs four pieces', Object.keys(GEAR_SETS).every((k) => setPiecesNeeded(k) === (k === 'aegis' ? 4 : 2)));
const wornForSets = {
  plating: { kind: 'gear', slot: 'plating', set: 'bone' },
  boots: { kind: 'gear', slot: 'boots', set: 'ash' },
  mask: { kind: 'gear', slot: 'mask', set: 'choir' },
  sigil: { kind: 'gear', slot: 'sigil', set: 'choir' },
};
const swapChange = setChange(wornForSets, { kind: 'gear', slot: 'mask', set: 'bone' });
const dropChange = setChange(wornForSets, { kind: 'gear', slot: 'mask', set: null });
const sameChange = setChange(wornForSets, wornForSets.mask);
check('a swap can start one set and break another', swapChange.starts.join() === 'bone' && swapChange.breaks.join() === 'choir');
check('a plain piece breaks a set and starts none', dropChange.starts.length === 0 && dropChange.breaks.join() === 'choir');
check('a worn piece and a gun change no set', sameChange.starts.length === 0 && sameChange.breaks.length === 0 && setChange(wornForSets, { kind: 'weapon', id: 1 }).starts.length === 0);
check('a piece can start a set for an empty slot', setChange({ sigil: { kind: 'gear', slot: 'sigil', set: 'gale' } }, { kind: 'gear', slot: 'boots', set: 'gale' }).starts.join() === 'gale');
check('stat changes use a plus or a minus sign', diffText(7) === '+7' && diffText(-2) === '−2' && diffText(0.123) === '+0.12' && diffText(-0.15, (n) => `${n}s`) === '−0.15s' && diffText(12, (n) => `${n}%`) === '+12%' && diffText(0) === '' && diffText(Infinity) === '+∞' && diffText(-Infinity) === '−∞' && diffText(5, null) === '+5');
for (let i = 0; i < 60; i++) {
  const g = generateGear({ level: 4, rarity: i % 2 ? 'rare' : 'common' });
  check('only better gear has a set', g.rarity === 'common' ? g.set === null : !!GEAR_SETS[g.set], `${g.rarity} ${g.set}`);
}
const slotSets = Object.fromEntries(GEAR_ORDER.map((slot) => [slot, new Set()]));
for (let i = 0; i < 1600; i++) {
  const slot = GEAR_ORDER[i % GEAR_ORDER.length];
  const g = generateGear({ slot, level: 4, rarity: 'rare' });
  if (g.set) slotSets[slot].add(g.set);
}
check('every slot can roll every set', GEAR_ORDER.every((slot) => Object.keys(GEAR_SETS).every((k) => slotSets[slot].has(k))), JSON.stringify(Object.fromEntries(Object.entries(slotSets).map(([s, v]) => [s, v.size]))));
check('legendary and common gear never join a set', generateGear({ rarity: 'common', forceLegendary: false }).set === null && [0, 1, 2, 3].every(() => generateGear({ rarity: 'legendary', forceLegendary: true }).set === null));

const prep = generateLayout({ depth: 3, seed: 1, prep: true });
const prepRoom = prep.rooms[0];
const inPrepRoom = (q) => q.x > prepRoom.minX && q.x < prepRoom.maxX && q.z > prepRoom.minZ && q.z < prepRoom.maxZ;
check('prep room has no enemies or clock', prep.kind === 'prep' && prep.spawns.length === 0 && !prep.waves && prep.rooms.length === 1 && prep.clockLimit === 0);
check('prep room gate and entry are inside the room', inPrepRoom(prep.portal) && inPrepRoom(prep.entry));

const dot = { time: 0, dps: 0, weapon: null };
const strongGun = { name: 'strong' };
const weakGun = { name: 'weak' };
refreshDot(dot, 40, strongGun, 3.2);
refreshDot(dot, 5, weakGun, 3.2);
check('a weaker effect keeps the stronger gun', dot.weapon === strongGun && dot.dps === 40 && dot.time === 3.2);
refreshDot(dot, 50, weakGun, 3.2);
check('a stronger effect takes over', dot.weapon === weakGun && dot.dps === 50);
dot.time = 0;
refreshDot(dot, 5, strongGun, 3.2);
check('an ended effect starts fresh', dot.weapon === strongGun && dot.dps === 5);

// Practice-range readout: total damage and damage per second, reset on a new target or idle.
const range = createRange();
range.hit('a', 100, 1000);
check('the range readout starts on the first hit', range.read(1000)?.total === 100 && range.read(1000)?.dps === 250);
range.hit('a', 100, 1400);
check('the range readout adds hits and averages over the window', range.read(1400)?.total === 200 && range.read(1400)?.dps === 500);
range.hit('b', 50, 1500);
check('a new target resets the range readout', range.read(1500)?.total === 50);
check('an idle range readout clears', range.read(5000) === null);

// Echoes: the fight scales with depth and with the gun the echo holds.
const e2 = echoStats(2, 'common'), e10 = echoStats(10, 'rare'), e20 = echoStats(20, 'legendary');
check('echo stats grow with depth', e10.hp > e2.hp && e20.hp > e10.hp && e10.damage > e2.damage && e20.damage > e10.damage, `${e2.hp}/${e10.hp}/${e20.hp}`);
check('echo stats grow with gun rarity', echoStats(2, 'legendary').hp > e2.hp && echoStats(2, 'legendary').damage > e2.damage && echoStats(10, 'rare').hp > echoStats(10, 'common').hp, JSON.stringify(e2));
check('shallow echo is not a wall', e2.hp <= 220 && e2.damage <= 8, JSON.stringify(e2));
check('deep echo scales up', e20.hp >= 1200 && e20.damage >= 12, JSON.stringify(e20));

const makeParts = (...materials) => {
  const group = new THREE.Group();
  materials.forEach((mat, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    m.position.y = i;
    group.add(m);
  });
  return group;
};
{
  const group = makeParts(new THREE.MeshBasicMaterial({ color: 0x804020 }), new THREE.MeshBasicMaterial({ color: 0x804020 }));
  const res = mergeStatic(group);
  check('same-material parts merge', group.children.length === 1 && res[0].parts.length === 2);
}
{
  const group = makeParts(
    new THREE.MeshBasicMaterial({ color: 0x804020 }),
    new THREE.MeshBasicMaterial({ color: 0x804020, transparent: true, opacity: 0.4 }),
    new THREE.MeshBasicMaterial({ color: 0x804020, blending: THREE.AdditiveBlending }),
  );
  mergeStatic(group);
  check('parts with different opacity or blending stay apart', group.children.length === 3);
}
{
  const group = makeParts(new THREE.MeshBasicMaterial({ color: 0x804020 }), new THREE.MeshBasicMaterial({ color: 0x804020, map: new THREE.Texture() }));
  const textured = group.children[1];
  mergeStatic(group);
  check('a textured part is not merged and keeps its UVs', group.children.length === 2 && textured.parent === group && !!textured.geometry.attributes.uv);
}

// --- Loadout presets ---------------------------------------------------------
const gearPiece = (slot, name, id) => ({ kind: 'gear', id, slot, name, rarity: 'rare', level: 1, stats: {} });
const pLog = [];
let pCombat = false;
const pPlayer = { gear: { plating: null, boots: null, mask: null, sigil: null }, bag: [], presets: [null, null, null], pos: { x: 0, z: 0 }, yaw: 0, shield: 0, maxShield: 0 };
const pPickups = [];
const pSpawn = [];
const pPresets = createPresets({
  player: pPlayer, gearOrder: GEAR_ORDER, bagSize: 4, pickups: pPickups,
  refreshGearMods: () => {}, updateVitalsHud: () => {}, saveRun: () => pLog.push('save'),
  audio: { ui() {} }, showToast: (m) => pLog.push(m),
  spawnGearPickup: (g) => { pSpawn.push(g); pPickups.push({ kind: 'gear', gear: g }); },
  inCombat: () => pCombat, render: () => {},
});
const pa = gearPiece('plating', 'Plate A', 1), pb = gearPiece('boots', 'Boot A', 2);
const pc = gearPiece('plating', 'Plate B', 3), pd = gearPiece('boots', 'Boot B', 4);
pPlayer.gear.plating = pa; pPlayer.gear.boots = pb;
check('saving a preset keeps the worn gear', pPresets.save(0) === true && pPlayer.presets[0].plating === pa && pPlayer.presets[0].boots === pb && pPlayer.presets[0].mask === null && pLog.includes('Preset 1 saved.'));
const beforeEmpty = pPlayer.presets[1];
pPlayer.gear = { plating: null, boots: null, mask: null, sigil: null };
check('saving with nothing worn is refused', pPresets.save(1) === false && pPlayer.presets[1] === beforeEmpty && pLog.includes('Wear some gear first.'));
pPlayer.gear.plating = pc; pPlayer.gear.boots = pd; pPlayer.bag = [pa, pb];
check('a second preset saves the other gear', pPresets.save(1) === true && pPlayer.presets[1].plating === pc && pPlayer.presets[1].boots === pd);
check('presets outside the three slots are ignored', pPresets.save(PRESET_COUNT) === false && pPresets.save(-1) === false);
pCombat = true;
check('presets cannot be worn during a fight', pPresets.wear(0) === false && pPlayer.gear.plating === pc && pLog.includes('Clear the fight to swap presets in.'));
pCombat = false;
check('wearing a preset swaps worn gear and takes its pieces from the bag', pPresets.wear(0) === true && pPlayer.gear.plating === pa && pPlayer.gear.boots === pb && pPlayer.bag.length === 2 && pPlayer.bag.includes(pc) && pPlayer.bag.includes(pd));
check('wearing the same preset again does nothing', pPresets.wear(0) === false && pLog.includes('Preset 1 is already worn.'));
pPlayer.bag = [gearPiece('mask', 'M1', 5), gearPiece('mask', 'M2', 6), gearPiece('mask', 'M3', 7), gearPiece('mask', 'M4', 8)];
pSpawn.length = 0; pPickups.length = 0;
pPickups.push({ kind: 'gear', gear: pc }, { kind: 'gear', gear: pd }); // the preset pieces wait on the floor
check('old gear drops when the bag is full', pPresets.wear(1) === true && pPlayer.gear.plating === pc && pPlayer.gear.boots === pd && pSpawn.length === 2 && pPlayer.bag.length === 4 && pLog.includes('Preset 2 worn. Bag full: 2 dropped.'));
pPlayer.bag = [];
pPlayer.gear.plating = pa;
pPlayer.presets[1] = { plating: gearPiece('plating', 'Gone', 99), boots: pb, mask: null, sigil: null };
check('missing preset gear is skipped and never recreated', pPresets.wear(1) === true && pPlayer.gear.plating === null && pPlayer.gear.boots === pb && pPlayer.presets[1].plating === null && pSpawn.length === 2);
check('deleting a preset clears only that preset', pPresets.remove(1) === true && pPlayer.presets[1] === null && pPlayer.presets[0] !== null && pPresets.remove(1) === false);

// Presets save with the run and survive Continue.
const runStore = new Map();
const rRead = (k, f) => (runStore.has(k) ? JSON.parse(runStore.get(k)) : f);
const rWrite = (k, v) => runStore.set(k, JSON.stringify(v));
const rRemove = (k) => runStore.delete(k);
const rEls = { btnContinue: { classList: { toggle() {} } }, btnStart: { classList: { toggle() {} }, querySelector: () => ({}) } };
const rState = { seed: { kind: 'random', label: '42' }, wave: 2, prep: true, clock: { carryNext: 1, carry: 2, bought: 3 }, boughtTime: 0, credits: 10, victoryShown: false, mode: 'playing', kills: 0, run: { kills: 2, startedAt: 1, legendarySeen: new WeakSet() }, runRecorded: false };
const savedGear = gearPiece('plating', 'Saved Plate', 21);
const savedSpare = gearPiece('boots', 'Saved Boots', 22);
const rPlayer = { hp: 100, shield: 0, level: 1, xp: 0, xpNext: 70, weapons: [null, null, null, null], slot: 0, gear: { plating: savedGear, boots: null, mask: null, sigil: null }, bag: [savedSpare], presets: [{ plating: savedGear, boots: savedSpare, mask: null, sigil: null }, null, null], pos: { x: 0, z: 0 } };
let idCounter = 500;
const resumeOpts = (player, state) => ({
  els: rEls, state, player, pickups: [], readStorage: rRead, writeStorage: rWrite, removeStorage: rRemove,
  claimItemId: (item) => { item.id = `r${idCounter++}`; return item; },
  refreshGearMods: () => {}, equipWeapon: () => {}, beginFloor: () => {}, enterPrep: () => {}, clearFloorEntities: () => {},
  spawnWeaponPickup: () => {}, spawnGearPickup: () => {}, updateVitalsHud: () => {}, updateCreditsHud: () => {}, updateKillsHud: () => {}, showToast: () => {},
});
createResume(resumeOpts(rPlayer, rState)).save();
const savedRun = rRead('dust-and-bone-run-v1', null);
const reloadedPlayer = { hp: 100, shield: 0, level: 1, xp: 0, xpNext: 70, weapons: [null, null, null, null], slot: 0, gear: { plating: null, boots: null, mask: null, sigil: null }, bag: [], presets: [null, null, null], pos: { x: 0, z: 0 } };
createResume(resumeOpts(reloadedPlayer, { ...rState, clock: { carryNext: 0, carry: 0, bought: 0 }, run: { kills: 0, startedAt: 1, legendarySeen: new WeakSet() } })).restore(savedRun);
check('presets save with the run and stay linked to the same gear after Continue', reloadedPlayer.presets.length === 3 && reloadedPlayer.presets[0].plating === reloadedPlayer.gear.plating && reloadedPlayer.presets[0].boots === reloadedPlayer.bag[0] && reloadedPlayer.presets[1] === null && reloadedPlayer.gear.plating.name === 'Saved Plate');

console.log(`floors: ${limits.count} checked — dungeon ${kinds.dungeon}, arena ${kinds.arena}, boss ${kinds.boss}; clocks ${limits.min}s..${limits.max}s`);
console.log(`gear: ${seenIds.size} pieces checked — ${GEAR_ORDER.length} slots, ${GEAR_LEGENDARIES.length} legendaries, ${legendaryRolls}/3000 natural legendary rolls`);
check('ranks start at Pit-Born and rise with glory', rankFor(0).name === 'PIT-BORN' && rankFor(299).name === 'PIT-BORN' && rankFor(300).name === 'BLADE' && rankFor(1e6).name === 'WARBRINGER' && !rankFor(1e6).next);
check('ranks are listed from lowest to highest', RANKS.every((r, i) => !i || r.at > RANKS[i - 1].at));
check('the rank line says how far the next rank is', rankLine(100) === 'PIT-BORN · 100 GLORY · 200 TO BLADE');
let runs = [];
for (let i = 1; i <= 25; i++) runs = addRun(runs, { id: i, outcome: 'fell', depth: i % 9, kills: 2, seed: 's', grades: { swift: 1 } });
check('run history keeps the newest 20 runs', runs.length === HISTORY_CAP && runs[0].id === 25 && runs.at(-1).id === 6);
runs = addRun(addRun([], { id: 1, outcome: 'won', depth: 10 }), { id: 1, outcome: 'fell', depth: 14 });
check('a run that goes on after winning stays one won run', runs.length === 1 && runs[0].won && runs[0].depth === 14 && runs[0].outcome === 'fell');
check('broken history loads as empty or skips bad lines', normalizeHistory('junk').length === 0 && normalizeHistory([null, { outcome: 'nope' }, { outcome: 'quit' }]).length === 1 && historyTotals(null).runs === 0);
check('a seed typed by a player is shown as text, not markup', !runHTML({ id: 1, outcome: 'quit', seed: '<img src=x>' }).includes('<img'));
const ruled = Array.from({ length: 600 }, (_, i) => ruleFor(i + 11, 77));
check('depths 1 to 10 and champion floors never have a floor rule', Array.from({ length: 10 }, (_, i) => ruleFor(i + 1, 77)).every((r) => r === null) && [15, 20, 25].every((d) => ruleFor(d, 77) === null));
check('every endless floor rule turns up, fixed by seed and depth', RULE_KEYS.length >= 6 && RULE_KEYS.every((k) => ruled.includes(k)) && ruleFor(12, 'abc') === ruleFor(12, 'abc') && ruled.join() !== Array.from({ length: 600 }, (_, i) => ruleFor(i + 11, 78)).join());
for (const key of RULE_KEYS) {
  const floor = (kind) => generateLayout({ depth: 13, seed: 5, kind });
  for (const kind of ['dungeon', 'arena']) {
    const plain = floor(kind), changed = applyRule(floor(kind), key), rule = RULES[key];
    const foes = (l) => (l.waves ? l.waves.flat() : l.spawns);
    check(`floor rule ${key} changes only what it says (${kind})`, changed.rule === key && rule.text.length > 20
      && changed.clockLimit === Math.round(plain.clockLimit * (rule.clock || 1)) && changed.walls.length === plain.walls.length && changed.obstacles.length === plain.obstacles.length
      && foes(changed).length === foes(plain).length
      && (rule.powder ? changed.barrels.every((b) => b.kind === 0) && foes(changed).filter((s) => s.kind === 'bomber').length > foes(plain).filter((s) => s.kind === 'bomber').length
        : foes(changed).map((s) => s.kind).join() === foes(plain).map((s) => s.kind).join()));
  }
}
const days = Array.from({ length: 200 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
check('every Daily Pit twist turns up and is fixed by the date', TWIST_KEYS.every((k) => RULES[k] && days.some((d) => twistFor(d) === k)) && days.every((d) => twistFor(d) === twistFor(d)));
const newRules = ['brittle', 'bulwark', 'quickfeet'];
const newerRules = ['shortfuse', 'norecharge', 'sidearm'];
check('the new twists are in both pools with a clear cost and reward', [...newRules, ...newerRules].every((k) => RULE_KEYS.includes(k) && TWIST_KEYS.includes(k) && RULES[k].name && RULES[k].text.length > 20) && RULES.brittle.clock === 0.85 && RULES.brittle.hp === 0.8 && RULES.bulwark.hp === 1.25 && RULES.bulwark.credits === 1.4 && RULES.quickfeet.speed === 1.2 && RULES.quickfeet.fullHeal === true && RULES.shortfuse.clock === 0.65 && RULES.shortfuse.xp === 1.5 && RULES.norecharge.noRecharge === true && RULES.norecharge.credits === 1.3 && RULES.sidearm.pistolOnly === true && RULES.sidearm.xp === 1.4 && new Set(TWIST_KEYS).size === TWIST_KEYS.length, JSON.stringify([...newRules, ...newerRules].map((k) => RULES[k])));
const weeklyAll = Array.from({ length: 300 }, (_, i) => weeklyTwistFor(weekKey(new Date(Date.UTC(2027, 0, 4 + i * 7)))));
check('the new rules keep seeded and weekly picks fixed', RULE_KEYS.length === 12 && TWIST_KEYS.length === 11 && RULE_KEYS.every((k) => RULES[k].text.length > 20) && [...newRules, ...newerRules].every((k) => days.some((d) => twistFor(d) === k)) && [...newRules, ...newerRules].every((k) => weeklyAll.includes(k)) && TWIST_KEYS.every((k) => weeklyAll.includes(k)) && ruleFor(12, 'abc') === ruleFor(12, 'abc') && weeklyTwistFor(weeklyA.week) === weeklyTwistFor(weeklyA.week));
check('a daily run uses the twist from depth 1; other runs keep the endless rules', floorRule(1, { kind: 'daily', date: days[0], seed: 1 }) === twistFor(days[0]) && floorRule(1, { kind: 'seeded', seed: 1 }) === null && floorRule(12, { kind: 'random', seed: 77 }) === ruleFor(12, 77) && !RULE_KEYS.includes('longbell'));
const clock = { active: true, limit: 90, left: LAST_SECONDS, sealed: false };
check('the music changes only when a running clock is nearly out', clockRunningOut(clock, true) && !clockRunningOut(clock, false) && !clockRunningOut({ ...clock, left: LAST_SECONDS + 1 }, true) && !clockRunningOut({ ...clock, active: false }, true) && !clockRunningOut({ ...clock, left: 0 }, true) && !clockRunningOut(null, true));
const report = historyReport([{ id: 1, outcome: 'fell', depth: 4, kills: 9, seconds: 125, seed: 'abc', floors: [{ d: 1, s: 40, g: 'swift' }] }], '9.9.9');
check('the run report lists each run with its floor times', report.startsWith('DUST & BONE v9.9.9') && report.includes('seed abc · fell at depth 4') && report.includes('floors 1:0:40 swift') && !historyReport([], '1').includes('floors'));
const depthReport = historyReport([
  { id: 1, outcome: 'fell', depth: 2, kills: 9, seconds: 125, seed: 'abc', floors: [{ d: 1, s: 40, g: 'swift' }, { d: 2, s: 50, g: 'steady' }] },
  { id: 2, outcome: 'sealed', depth: 1, kills: 4, seconds: 30, seed: 'def', floors: [{ d: 1, s: 20, g: 'scraped' }] },
], '9.9.9');
const depthRows = depthTotals([
  { id: 1, outcome: 'fell', depth: 2, floors: [{ d: 1, s: 40, g: 'swift' }, { d: 2, s: 50, g: 'steady' }] },
  { id: 2, outcome: 'sealed', depth: 1, floors: [{ d: 1, s: 20, g: 'scraped' }] },
]);
check('the run report adds short totals per depth and no player details', depthRows.map((t) => `${t.depth}:${t.floors}:${t.seconds}:${t.swift}/${t.steady}/${t.scraped}:${t.ended}`).join('|') === '1:2:60:1/0/1:1|2:1:50:0/1/0:1' && depthReport.includes('depth totals\n  depth 1: 2 floors · clear time 1:00 · avg 0:30 · swift 1 / steady 0 / scraped 1 · 1 run ended here\n  depth 2: 1 floor · clear time 0:50 · avg 0:50 · swift 0 / steady 1 / scraped 0 · 1 run ended here') && !/player|email|account|uid/i.test(depthReport.slice(depthReport.indexOf('depth totals'))) && historyReport([{ id: 3, outcome: 'quit', depth: 3, kills: 0, seconds: 5, seed: 'x' }], '1').includes('depth 3: 0 floors · clear time 0:00 · avg — · swift 0 / steady 0 / scraped 0 · 1 run ended here'), depthReport);
const card = runCard({ id: 7, outcome: 'fell', depth: 4, kills: 9, seconds: 125, seed: 'ABC', gun: 'RUSTBORE', grades: { swift: 2, steady: 1, scraped: 0 } });
const cardKeys = Object.keys(card).sort().join();
check('a run share card holds depth, time, kills and best gun and no player details', !!card && card.filename === 'dust-and-bone-run-7.png' && card.title === 'FELL AT DEPTH 4' && card.kicker === 'SEED ABC' && card.stats.map((s) => `${s.label}:${s.value}`).join('|') === 'DEPTH:4|KILLS:9|TIME:2:05|BEST GUN:RUSTBORE' && card.grades === '2 SWIFT · 1 STEADY · 0 SCRAPED' && cardKeys === 'filename,footer,grades,id,kicker,stats,title' && !/earned|player|email|account|uid/i.test(JSON.stringify(card)) && runCard(null) === null, JSON.stringify(card));
const audioSource = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
check('every caption has a sound that raises it', Object.keys(CAPTIONS).every((cue) => audioSource.includes(`'${cue}'`)) && Object.values(CAPTIONS).every((t) => t.startsWith('[') && t.length < 60));
const sigilAudio = new AudioEngine();
const sigilCues = [], sigilTones = [];
sigilAudio.onCue = (cue) => sigilCues.push(cue);
sigilAudio.tone = (opts) => sigilTones.push(opts);
sigilAudio.noise = () => {};
sigilAudio.sigilPower('bell');
const bellTones = sigilTones.length;
sigilAudio.sigilPower('hare');
sigilAudio.sigilReady();
check('sigil power and cooldown end play effects-bus sounds and raise captions', sigilCues.join() === 'sigilPower,sigilPower,sigilReady' && bellTones >= 2 && sigilTones.length > bellTones && CAPTIONS.sigilPower.startsWith('[Sigil power') && CAPTIONS.sigilReady.startsWith('[Sigil power'), JSON.stringify({ sigilCues, tones: sigilTones.length }));
const colorsOf = () => JSON.stringify([Object.values(RARITIES).map((r) => [r.color, r.label]), Object.values(ELEMENTS).map((e) => e.color)]);
const normal = colorsOf();
applyPalette(true);
check('colorblind colours give every rarity its own colour and shape', new Set(Object.values(RARITIES).map((r) => r.color)).size === 5 && new Set(Object.values(RARITY_SHAPES)).size === 5 && Object.entries(RARITIES).every(([k, r]) => r.label.startsWith(RARITY_SHAPES[k])) && colorsOf() !== normal);
applyPalette(false);
check('turning colorblind colours off restores the old ones exactly', colorsOf() === normal);
const smokeAreas = [...readFileSync(new URL('./smoke.mjs', import.meta.url), 'utf8').match(/const AREAS = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const shards = shardAreas(smokeAreas, SMOKE_SHARDS);
check('the six smoke groups run every area exactly once', SMOKE_SHARDS === 6 && smokeAreas.length >= 19 && shards.length === SMOKE_SHARDS && shards.flat().sort().join() === [...smokeAreas].sort().join() && shards.every((g) => g.length));
const smooth = frameStats([...Array(99).fill(10), 50]);
check('the test room reports average and slowest frame rate', smooth.fps === 96 && smooth.low === 20 && frameStats([]).fps === 0 && QUALITY.low.shadows.size === 0 && QUALITY.max.shadows.size > QUALITY.high.shadows.size);
check('the graphics report names the quality and card', graphicsReport({ quality: 'MAX', fps: 60, low: 40, width: 1, height: 1, calls: 2, triangles: 3, gpu: 'Test GPU' }, '1.0').includes('Test GPU'));
check('a player who had low quality on starts on Low, others on High, and a device choice wins', levelFor(undefined, { lowQuality: true }) === 'low' && levelFor(undefined, {}) === 'high' && levelFor('max', { lowQuality: true }) === 'max' && levelFor('nonsense', {}) === 'high');
check('the quality button cycles Low, High, Max and only Low drops effects and shadows', nextLevel('low') === 'high' && nextLevel('high') === 'max' && nextLevel('max') === 'low' && !LEVEL.low.effects && LEVEL.low.shadows === 0 && LEVEL.max.shadows > LEVEL.high.shadows && pixelCap('low', 2) === 1 && pixelCap('high', 2) === 1.75 && pixelCap('max', 3) === 2 && pixelCap('max', 1) === 1);
// Enemies are merged into few meshes to keep draw calls down, and hits must still flash them.
for (const kind of Object.keys(ENEMY_INFO).filter((k) => k !== 'shade')) {
  const enemy = createEnemyModel(kind);
  let meshes = 0, flashing = 0;
  enemy.group.traverse((o) => {
    if (!o.isMesh || o.userData.outline) return;
    meshes++;
    if (enemy.flashMats.includes(o.material)) flashing++;
  });
  check(`${kind} is built from few meshes and its hit flash reaches them`, meshes <= 20 && flashing > 0, `${meshes} meshes, ${flashing} flashing`);
}
// Enemy looks vary and never touch what a shot can hit.
const rolls = (list) => { let i = 0; return () => list[i++ % list.length]; };
const plain = createEnemyModel('stalker'), worn = createEnemyModel('stalker');
const look = dressEnemy(worn, rolls([0.2, 0.2, 0.3]));
const other = dressEnemy(createEnemyModel('stalker'), rolls([0.9, 0.9, 0.9]));
check('enemies get their own dye and trophies, hits are unchanged and bosses stay as they are', !!look && !!other && JSON.stringify(look) !== JSON.stringify(other) && worn.hitProxies.length === plain.hitProxies.length && dressEnemy(createEnemyModel('tyrant')) === null);
check('fights, bosses and cleared floors each have more than one song', ['fight', 'boss', 'cleared'].every((m) => SONGS[m].length > 1 && SONGS[m].every((song) => song.length === 4 && song.every((bar) => bar.length === 16)) && riffFor(m, 0, 0) !== riffFor(m, 1, 0)));
// Lifetime play stats count each run once, even when a champion ends it twice.
const finished = { id: 1, outcome: 'won', won: true, depth: 10, kills: 50, seconds: 600, grades: { swift: 6, steady: 3, scraped: 1 } };
const once = addToCareer({}, finished, 7);
const twice = addToCareer(once, { ...finished, outcome: 'fell', depth: 13, kills: 70, seconds: 800, grades: { swift: 8, steady: 4, scraped: 1 } }, 9);
check('play stats count runs, deaths, wins and floors once each', once.runs === 1 && once.deaths === 0 && twice.runs === 1 && twice.deaths === 1 && twice.wins === 1 && twice.floors === 13 && twice.kills === 70 && twice.deepest === 13 && twice.level === 9 && addToCareer(twice, { ...finished, id: 2, outcome: 'quit', won: false }).runs === 2, JSON.stringify(twice));
check('two copies of the play stats keep the higher numbers, and the rules name every field', mergeCareer({ runs: 3, deaths: 1 }, { runs: 2, deaths: 5 }).runs === 3 && mergeCareer({ runs: 3, deaths: 1 }, { runs: 2, deaths: 5 }).deaths === 5 && CAREER_FIELDS.every((k) => readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').includes(`count(d.${k})`)));
// Most packs have a barrel close to them, so there is something worth shooting.
let packs = 0, armed = 0;
for (let seed = 1; seed <= 80; seed++) {
  const floor = generateLayout({ depth: 3, seed, kind: 'dungeon' });
  for (let ri = 0; ri < floor.rooms.length; ri++) {
    const pack = floor.spawns.filter((s) => s.room === ri);
    if (pack.length < 2) continue;
    packs++;
    if (floor.barrels.some((b) => pack.some((s) => Math.hypot(s.x - b.x, s.z - b.z) < 4.5))) armed++;
  }
}
check('at least half of all packs stand near a barrel', armed / packs >= 0.5, `${armed} of ${packs}`);
// Each depth theme has its own walls, and every wall still stops shots along its length.
const wallMats = Object.fromEntries(['stone', 'stoneTop', 'dark', 'trim', 'iron'].map((k) => [k, new THREE.MeshBasicMaterial()]));
const wallLayout = generateLayout({ depth: 3, seed: 11, kind: 'dungeon' });
const caster = new THREE.Raycaster();
const holes = Object.values(THEMES).map((theme) => {
  const hits = [];
  let n = 0;
  buildWalls({ style: theme.walls, layout: wallLayout, rnd: () => (n = (n * 997 + 0.137) % 1), group: new THREE.Group(), hits, mats: wallMats });
  let missed = 0;
  for (const w of wallLayout.walls) {
    const alongX = w.w >= w.d, span = alongX ? w.w : w.d;
    for (let o = -span / 2 + 0.05; o < span / 2; o += 0.4) {
      const x = w.x + (alongX ? o : 0), z = w.z + (alongX ? 0 : o);
      caster.set(new THREE.Vector3(x + (alongX ? 0 : -3), 1.7, z + (alongX ? -3 : 0)), new THREE.Vector3(alongX ? 0 : 1, 0, alongX ? 1 : 0));
      if (!caster.intersectObjects(hits, false).length) missed++;
    }
  }
  return missed;
});
check('the three depth themes have different walls with no gaps at eye height', new Set(Object.values(THEMES).map((t) => t.walls)).size === 3 && holes.every((n) => n === 0), JSON.stringify(holes));
const blocks = (seed) => Array.from({ length: 30 }, (_, b) => themeFor(b * 5 + 1, seed));
check('each block of five depths has one theme, and the first three are fixed', [1, 5].every((d) => themeFor(d, 7) === 'ash') && [6, 10].every((d) => themeFor(d, 7) === 'ember') && [11, 15].every((d) => themeFor(d, 7) === 'bone') && themeFor(16, 7) === themeFor(20, 7));
check('endless themes follow the seed, never repeat back to back and use every theme', blocks(1234).join() === blocks(1234).join() && blocks(1234).join() !== blocks(99).join() && blocks(1234).every((k, i, a) => !i || k !== a[i - 1]) && new Set(blocks(1234)).size === THEME_KEYS.length && THEME_KEYS.every((k) => THEMES[k]));
const camps = [];
for (let seed = 1; seed <= 300; seed++) {
  const layout = generateLayout({ depth: 8 + (seed % 2), seed, kind: 'dungeon' });
  const piles = campStores(layout);
  camps.push(piles.length === STORE_PILES && piles.every((p) => layout.floorAt(...layout.cellOf(p.x, p.z))
    && Math.hypot(p.x - layout.entry.x, p.z - layout.entry.z) > 8
    && Math.hypot(p.x - layout.portal.x, p.z - layout.portal.z) > 4.5
    && layout.obstacles.every((o) => o === p || Math.hypot(o.x - p.x, o.z - p.z) > o.r + p.r)) ? '' : seed);
}
check('every raid camp fits its supply piles clear of walls, props, the way in and the gate', camps.every((c) => !c), camps.filter(Boolean).slice(0, 8).join());
check('the raid opens after the hunt and the hold', MISSIONS.raid.needs.join() === 'hunt,hold' && gloryFor('raid', 0, 'scraped') === 150);
check('glory pays for the mission, kills and speed', gloryFor('hunt', 10, 'swift') === 190 && gloryFor('mother', 0, 'scraped') === 400 && gloryFor('hold', -3, undefined) === 100);
check('each new rank pays its credit reward once', rankReward(0, 200).credits === 0 && rankReward(0, 300).credits === 100 && rankReward(0, 300).paid === 1 && rankReward(1, 1000).credits === 250 && rankReward(1, 1000).paid === 2 && rankReward(2, 3200).credits === 1500 && rankReward(2, 3200).paid === 4);
check('a paid rank pays nothing again and crossing two ranks pays both', rankReward(4, 5000).credits === 0 && rankReward(4, 5000).paid === 4 && rankReward(0, 1700).credits === 850 && rankReward(0, 1700).paid === 3 && rankReward(1, 799).credits === 0 && rankReward(1, 800).credits === 250);
const ram = generateWeapon({ relic: 'Mother’s Ram', level: 9 });
check('asking for a relic gives that gun', ram.name === 'Mother’s Ram' && ram.effect === 'ram' && ram.rarity === 'legendary' && ram.type === 'shotgun');
const relicNames = new Set(LEGENDARIES.filter((l) => l.relic).map((l) => l.name));
check('relics never come from a random roll', Array.from({ length: 600 }, (_, i) => generateWeapon({ forceLegendary: true, type: i % 2 ? 'shotgun' : undefined })).every((w) => !relicNames.has(w.name)));
check('a refused save says the database rules are out of date', syncErrorMessage({ code: 'permission-denied' }).includes('rules') && !syncErrorMessage({ code: 'unavailable' }).includes('rules') && syncErrorMessage(null).startsWith('Sync failed'));
const device = (pointer, fine, hover) => (q) => (q === '(pointer: coarse)' ? pointer : q === '(any-pointer: fine)' ? fine : hover);
check('a phone gets the keyboard notice', touchOnlyDevice(device(true, false, false)));
check('a desktop does not get the keyboard notice', !touchOnlyDevice(device(false, true, true)));
check('a touch laptop with a mouse does not get the keyboard notice', !touchOnlyDevice(device(true, true, true)));
check('a tablet with a mouse does not get the keyboard notice', !touchOnlyDevice(device(true, true, false)));
const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
check('the web app manifest is complete and installable', manifest.name === 'DUST & BONE' && manifest.short_name === 'DUST & BONE' && manifest.start_url === '/1st-Person/' && manifest.scope === '/1st-Person/' && manifest.display === 'standalone' && manifest.theme_color === '#0b070c' && manifest.icons.some((i) => i.sizes === '192x192') && manifest.icons.some((i) => i.sizes === '512x512' && i.purpose.includes('maskable')) && manifest.icons.every((i) => existsSync(new URL(`../public/${i.src}`, import.meta.url))), JSON.stringify(manifest));
const pageSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
check('the page links the manifest and touch icon', pageSource.includes('rel="manifest"') && pageSource.includes('manifest.webmanifest') && pageSource.includes('rel="apple-touch-icon"'));
check('the service worker is generated into the build with the game version', readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8').includes('dust-and-bone-v${pkg.version}') && readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes("import.meta.env.PROD") && readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes('sw.js'));
const transferSettings = { ...normalizeSettings({}), volume: 0.2, sensitivity: 2, invertY: true, bindings: { ...normalizeSettings({}).bindings, forward: 'KeyI' }, padBindings: padSwap };
const transferGun = generateWeapon({ type: 'pistol', rarity: 'rare', level: 2 });
const transferEcho = { depth: 3, gun: transferGun, at: 1760000000000 };
const transferRun = { id: 1760000000001, seed: 'SMOKE LINK', outcome: 'fell', depth: 3, kills: 12, seconds: 100, grades: { swift: 1, steady: 0, scraped: 0 }, gun: 'Test Gun', floors: [{ d: 1, s: 42, g: 'swift' }] };
const transferSave = {
  record: { bestWave: 4, totalKills: 120, legendaries: 2 }, settings: transferSettings,
  trophies: { unlocked: { 'first-blood': true, 'second-wind': true }, counters: { scrapped: 7, deaths: 2 } },
  echoes: [transferEcho], history: [transferRun],
  daily: { date: '2026-12-30', depth: 9, kills: 99 }, streak: { last: '2026-12-30', count: 5 },
  weekly: { week: '2026-12-28', depth: 6, kills: 40 }, practice: { tyrant: 42.5, pulpit: 88 },
  access: { colorblind: true, captions: true },
};
const saveCode = encodeSave(transferSave);
const decodedSave = decodeSave(saveCode);
check('a save code starts with its prefix and stays reasonable', saveCode.startsWith(TRANSFER_PREFIX) && saveCode.length < 40000, `${saveCode.length} chars`);
check('a save code carries records and settings', decodedSave.ok && decodedSave.record.bestWave === 4 && decodedSave.record.totalKills === 120 && decodedSave.record.legendaries === 2 && decodedSave.settings.volume === 0.2 && decodedSave.settings.sensitivity === 2 && decodedSave.settings.invertY === true && decodedSave.settings.bindings.forward === 'KeyI' && decodedSave.settings.padBindings.jump === PAD_BUTTONS.RB, JSON.stringify(decodedSave));
check('a save code carries trophies, echoes and run history', decodedSave.trophies.unlocked['first-blood'] === true && decodedSave.trophies.unlocked['second-wind'] === true && decodedSave.trophies.counters.scrapped === 7 && decodedSave.trophies.counters.deaths === 2 && decodedSave.echoes.length === 1 && decodedSave.echoes[0].depth === 3 && decodedSave.echoes[0].gun.name === transferGun.name && decodedSave.echoes[0].gun.rarity === 'rare' && decodedSave.echoes[0].gun.stats.damage === transferGun.stats.damage && decodedSave.history.length === 1 && decodedSave.history[0].id === transferRun.id && decodedSave.history[0].floors[0].s === 42, JSON.stringify({ trophies: decodedSave.trophies, echoes: decodedSave.echoes.length, history: decodedSave.history.length }));
check('a save code carries the Daily Pit and Weekly Challenge bests, the streak, practice times and access switches', decodedSave.daily?.date === '2026-12-30' && decodedSave.daily.depth === 9 && decodedSave.daily.kills === 99 && decodedSave.weekly?.week === '2026-12-28' && decodedSave.weekly.depth === 6 && decodedSave.weekly.kills === 40 && decodedSave.streak?.count === 5 && decodedSave.streak.last === '2026-12-30' && decodedSave.practice.tyrant === 42.5 && decodedSave.practice.pulpit === 88 && decodedSave.access.colorblind === true && decodedSave.access.captions === true, JSON.stringify({ daily: decodedSave.daily, weekly: decodedSave.weekly, streak: decodedSave.streak, practice: decodedSave.practice, access: decodedSave.access }));
const shortSave = encodeSave({ record: {}, settings: {}, daily: { date: 'bad' }, streak: null, practice: { 'Bad Id': 5 }, access: { colorblind: false } });
const shortDecoded = decodeSave(shortSave);
check('a save code with defaults stays very short and drops junk extras', shortSave.length < 60 && shortDecoded.ok && shortDecoded.daily === null && shortDecoded.weekly === null && shortDecoded.streak === null && Object.keys(shortDecoded.practice).length === 0 && shortDecoded.access.colorblind === false && shortDecoded.access.captions === false, `${shortSave.length} chars`);
const fakeCode = (obj) => TRANSFER_PREFIX + Buffer.from(JSON.stringify(obj)).toString('base64url');
check('empty and unknown save codes are rejected with a reason', !decodeSave('').ok && decodeSave('').error.includes('Paste') && !decodeSave('hello').ok && decodeSave('hello').error.includes('not a DUST') && !decodeSave('DB1-%%%%').ok && !decodeSave(TRANSFER_PREFIX + Buffer.from('not json').toString('base64url')).ok);
check('a save code from a newer game version is rejected', !decodeSave(fakeCode({ v: 2, r: [1, 2, 3], s: {} })).ok && decodeSave(fakeCode({ v: 2, r: [1, 2, 3], s: {} })).error.includes('newer version'));
check('a save code missing records or settings is rejected', !decodeSave(fakeCode({ v: 1, r: [1, 2], s: {} })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: null })).ok && !decodeSave(fakeCode({ v: 1, r: ['x', 1, 2], s: {} })).ok && decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {} })).ok);
const oldCode = decodeSave(fakeCode({ v: 1, r: [3, 40, 1], s: {} }));
check('old save codes still import, with empty defaults for the newer fields', oldCode.ok && oldCode.record.bestWave === 3 && Object.keys(oldCode.trophies.unlocked).length === 0 && oldCode.trophies.counters.scrapped === 0 && oldCode.echoes.length === 0 && oldCode.history.length === 0 && oldCode.daily === null && oldCode.weekly === null && oldCode.streak === null && Object.keys(oldCode.practice).length === 0 && oldCode.access.colorblind === false && oldCode.access.captions === false, JSON.stringify(oldCode));
check('a save code with damaged trophies, echoes, history or extras is rejected', !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, t: 'bad' })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, e: [{ depth: 3, gun: null, at: 1 }] })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, h: 'bad' })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, d: ['bad', 1, 1] })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, w: 'bad' })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, k: ['2026-12-30', 0] })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, p: { tyrant: 'fast' } })).ok && !decodeSave(fakeCode({ v: 1, r: [1, 2, 3], s: {}, a: [1, 0] })).ok);
check('practice bests keep only clean times and the faster copy', normalizePractice({ tyrant: 12, 'Bad Id': 3, longrun: 999999, pulpit: 'x' }).tyrant === 12 && Object.keys(normalizePractice({ tyrant: 12, 'Bad Id': 3, longrun: 999999, pulpit: 'x' })).length === 1 && mergePractice({ tyrant: 30 }, { tyrant: 25, pulpit: 40 }).tyrant === 25 && mergePractice({ tyrant: 30 }, { tyrant: 25, pulpit: 40 }).pulpit === 40 && mergePractice({ tyrant: 30 }, { tyrant: 35 }).tyrant === 30 && normalizeAccess({ colorblind: 1, captions: 'yes' }).colorblind === true && normalizeAccess({ colorblind: 1, captions: 'yes' }).captions === true && normalizeAccess(null).captions === false && normalizeAccess(undefined).colorblind === false);
const currentGun = generateWeapon({ type: 'pistol', rarity: 'common', level: 1 });
const currentRun = { id: 1760000000002, seed: 'OTHER', outcome: 'sealed', depth: 2, kills: 5, seconds: 60, grades: { swift: 0, steady: 0, scraped: 1 }, gun: 'Gun', floors: [] };
const mergedTransfer = mergeTransfer({
  record: { bestWave: 7, totalKills: 10, legendaries: 5 }, settings: normalizeSettings({}),
  trophies: { unlocked: { champion: true }, counters: { scrapped: 80, deaths: 1 } },
  echoes: [{ depth: 3, gun: currentGun, at: 1750000000000 }], history: [currentRun],
  daily: { date: '2026-12-29', depth: 20, kills: 1 }, weekly: { week: '2026-12-28', depth: 9, kills: 1 },
  streak: { last: '2026-12-29', count: 9 }, practice: { tyrant: 50, mother: 70 },
  access: { colorblind: false, captions: true },
}, decodedSave);
check('importing a code keeps the best records and takes the code settings', mergedTransfer.record.bestWave === 7 && mergedTransfer.record.totalKills === 120 && mergedTransfer.record.legendaries === 5 && mergedTransfer.settings.volume === 0.2 && mergedTransfer.settings.bindings.forward === 'KeyI' && mergedTransfer.settings.padBindings.jump === PAD_BUTTONS.RB);
check('importing a code merges bests, streak and practice times by date and takes its switches', mergedTransfer.daily.date === '2026-12-30' && mergedTransfer.daily.depth === 9 && mergedTransfer.weekly.week === '2026-12-28' && mergedTransfer.weekly.depth === 9 && mergedTransfer.streak.last === '2026-12-30' && mergedTransfer.streak.count === 5 && mergedTransfer.practice.tyrant === 42.5 && mergedTransfer.practice.mother === 70 && mergedTransfer.practice.pulpit === 88 && mergedTransfer.access.colorblind === true && mergedTransfer.access.captions === true, JSON.stringify({ daily: mergedTransfer.daily, weekly: mergedTransfer.weekly, streak: mergedTransfer.streak, practice: mergedTransfer.practice, access: mergedTransfer.access }));
check('importing a code merges trophies, echoes and run history', mergedTransfer.trophies.unlocked.champion === true && mergedTransfer.trophies.unlocked['first-blood'] === true && mergedTransfer.trophies.counters.scrapped === 80 && mergedTransfer.trophies.counters.deaths === 2 && mergedTransfer.echoes.length === 1 && mergedTransfer.echoes[0].gun.rarity === 'rare' && mergedTransfer.echoes[0].gun.name === transferGun.name && mergedTransfer.history.length === 2 && mergedTransfer.history[0].id === currentRun.id && mergedTransfer.history[1].id === transferRun.id, JSON.stringify({ trophies: mergedTransfer.trophies, echoes: mergedTransfer.echoes.length, history: mergedTransfer.history.map((r) => r.id) }));
check('trophy merge keeps every trophy and the higher counters', mergeTrophies({ unlocked: { champion: true }, counters: { scrapped: 3, deaths: 9 } }, { unlocked: { 'first-blood': true }, counters: { scrapped: 50, deaths: 1 } }).counters.scrapped === 50 && mergeTrophies({ unlocked: { champion: true }, counters: { scrapped: 3, deaths: 9 } }, { unlocked: { 'first-blood': true }, counters: { scrapped: 50, deaths: 1 } }).counters.deaths === 9 && mergeTrophies({ unlocked: { champion: true } }, { unlocked: { 'first-blood': true } }).unlocked['first-blood'] === true);
const betterGun = generateWeapon({ type: 'pistol', rarity: 'legendary', level: 1 });
const echoMerge = mergeEchoes([{ depth: 3, gun: currentGun, at: 1 }], [{ depth: 3, gun: betterGun, at: 2 }, { depth: 4, gun: transferGun, at: 3 }]);
check('echo merge keeps one echo per depth and the better gun', echoMerge.length === 2 && echoMerge.find((e) => e.depth === 3).gun.rarity === 'legendary' && echoMerge.find((e) => e.depth === 4).gun.name === transferGun.name, JSON.stringify(echoMerge.map((e) => [e.depth, e.gun.rarity])));
const manyEchoes = Array.from({ length: MAX_ECHOES + 2 }, (_, i) => ({ depth: i + 1, gun: currentGun, at: i + 1 }));
check('echo merge keeps at most five echoes, newest first', mergeEchoes([], manyEchoes).length === MAX_ECHOES && mergeEchoes([], manyEchoes)[0].depth === MAX_ECHOES + 2);
check('bad echo entries are dropped when echoes load', normalizeEchoes([null, { depth: 0, gun: transferGun, at: 1 }, { depth: 2, gun: null, at: 1 }, transferEcho]).length === 1);
const wonRun = { ...transferRun, outcome: 'won', won: true };
const mergedHistory = mergeHistory([transferRun], [wonRun, { ...transferRun, id: 1760000000003, outcome: 'quit' }]);
check('run history merge keeps one entry per run, a win over a loss and the newest first', mergedHistory.length === 2 && mergedHistory[0].id === 1760000000003 && mergedHistory.find((r) => r.id === transferRun.id).won === true && HISTORY_KEY === 'dust-and-bone-history-v1' && ECHOES_KEY === 'dust-and-bone-echoes-v1' && TROPHY_KEY === 'dust-and-bone-trophies-v1', JSON.stringify(mergedHistory.map((r) => [r.id, r.won])));
check('junk records are clamped and never negative', normalizeRecord({ bestWave: -3, totalKills: 'abc', legendaries: 1e12 }).bestWave === 0 && normalizeRecord({ bestWave: -3, totalKills: 'abc', legendaries: 1e12 }).totalKills === 0 && normalizeRecord({ bestWave: 1e6, totalKills: 5, legendaries: 1e12 }).bestWave === 9999 && normalizeRecord({ bestWave: 1e6, totalKills: 5, legendaries: 1e12 }).legendaries === 1e9);
check('the import report lists what was restored', transferReport(mergedTransfer.record) === 'Imported. Best depth 7, 120 kills, 5 legendaries. Settings restored.');
const sampleNews = `# Changelog\n\n## [Unreleased]\n\n- Not released yet (#1).\n\n## [9.9.9] - 2026-12-30\n\n### Added\n\n- A **bold** line with \`code\` (#2).\n- A second line (#3, #4).\n- Three.\n- Four.\n- Five.\n`;
const parsedNews = releaseNotes('9.9.9', sampleNews);
check('the title-screen note takes every plain line from the current changelog version', parsedNews.length === 5 && parsedNews[0] === 'A bold line with code.' && parsedNews[1] === 'A second line.' && parsedNews[2] === 'Three.' && parsedNews[3] === 'Four.' && parsedNews[4] === 'Five.' && !parsedNews.join(' ').includes('#2') && releaseNotes('1.0.0', sampleNews).length === 0);
check('the what-is-new note shows once per version and never to a first-time player', !shouldShowWhatsNew({ lastVersion: null, version: '1.2.0', returning: false }) && shouldShowWhatsNew({ lastVersion: null, version: '1.2.0', returning: true }) && shouldShowWhatsNew({ lastVersion: '1.1.0', version: '1.2.0', returning: true }) && !shouldShowWhatsNew({ lastVersion: '1.2.0', version: '1.2.0', returning: true }) && !shouldShowWhatsNew({ lastVersion: '1.1.0', version: 'dev', returning: true }) && !PLAYED_KEYS.includes('dust-and-bone-settings-v1'));
// --- Trophies: 28 awards, rules kept in this browser only ---------------------
check('there are 28 trophies with unique ids and names', TROPHIES.length === 28 && new Set(TROPHY_IDS).size === 28 && TROPHIES.every((t) => t.id && t.name && t.desc) && TROPHY_KEY === 'dust-and-bone-trophies-v1', TROPHIES.map((t) => t.id).join());
check('the trophy names keep issue 369 order and add the mission, streak and board awards', TROPHIES.slice(0, 21).map((t) => t.name).join() === 'First Blood,Through the Gate,Silence the Bell,End of Sermon,Wreck the Rig,Deep Delver,The Long Dark,Quick on Your Feet,Not a Scratch,Dead Eye,Powder Keg,Up Close,Orange Glow,Matched Set,Fully Armed,Scrap Lord,Heavy Purse,Champion,Face Yourself,Back Again,Second Wind' && TROPHIES.slice(21).map((t) => t.name).join() === 'War Party,Blade,Warbringer,Three Days Running,Full Week,Month of Dust,On the Board');
const t0 = normalizeTrophies(null);
check('junk trophy saves become a clean empty save', t0.unlocked && Object.keys(t0.unlocked).length === 0 && t0.counters.scrapped === 0 && t0.counters.deaths === 0 && trophyCount(t0) === 0 && trophyCountText(t0) === '0 / 28 EARNED');
check('junk trophy saves keep only known ids and clean counters', JSON.stringify(normalizeTrophies({ unlocked: { 'first-blood': true, bogus: true, champion: 0 }, counters: { scrapped: -4, deaths: 'x' } })) === JSON.stringify({ unlocked: { 'first-blood': true }, counters: { scrapped: 0, deaths: 0 } }));
const k1 = applyTrophyEvent(t0, { type: 'kill', kind: 'stalker' });
const k1again = applyTrophyEvent(k1.save, { type: 'kill', kind: 'stalker' });
check('the first kill unlocks First Blood once', k1.unlocked.join() === 'first-blood' && isUnlocked(k1.save, 'first-blood') && k1again.unlocked.length === 0 && trophyCount(k1.save) === 1, JSON.stringify(k1.unlocked));
const bossT = applyTrophyEvent(t0, { type: 'kill', kind: 'tyrant' });
const pulpitT = applyTrophyEvent(bossT.save, { type: 'kill', kind: 'pulpit' });
const rigT = applyTrophyEvent(pulpitT.save, { type: 'kill', kind: 'ironmother' });
const echoT = applyTrophyEvent(rigT.save, { type: 'kill', kind: 'shade' });
check('the three champions and your echo unlock their trophies', bossT.unlocked.includes('silence-the-bell') && pulpitT.unlocked.join() === 'end-of-sermon' && rigT.unlocked.join() === 'wreck-the-rig' && echoT.unlocked.join() === 'face-yourself', JSON.stringify([bossT.unlocked, pulpitT.unlocked, rigT.unlocked, echoT.unlocked]));
check('reaching depth 10 and 20 unlocks Deep Delver and The Long Dark', applyTrophyEvent(t0, { type: 'depth', depth: 9 }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'depth', depth: 10 }).unlocked.join() === 'deep-delver' && applyTrophyEvent(t0, { type: 'depth', depth: 19 }).unlocked.join() === 'deep-delver' && applyTrophyEvent(t0, { type: 'depth', depth: 20 }).unlocked.join() === 'deep-delver,the-long-dark' && TROPHY_GOALS.deep === 10 && TROPHY_GOALS.deepest === 20);
check('clearing depth 1 unlocks Through the Gate, and a clean clear unlocks Not a Scratch', applyTrophyEvent(t0, { type: 'floor', depth: 2, clean: false, swiftFloors: 1 }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'floor', depth: 1, clean: false, swiftFloors: 1 }).unlocked.join() === 'through-the-gate' && applyTrophyEvent(t0, { type: 'floor', depth: 3, clean: true, swiftFloors: 1 }).unlocked.join() === 'not-a-scratch');
check('five Swift floors in one run unlock Quick on Your Feet', applyTrophyEvent(t0, { type: 'floor', depth: 4, clean: false, swiftFloors: 4 }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'floor', depth: 5, clean: false, swiftFloors: 5 }).unlocked.join() === 'quick-on-your-feet' && TROPHY_GOALS.swiftFloors === 5);
check('headshot, melee and barrel counts unlock at their limits', applyTrophyEvent(t0, { type: 'kill', headshots: 24, meleeKills: 9, barrelKills: 2 }).unlocked.join() === 'first-blood' && applyTrophyEvent(t0, { type: 'kill', headshots: 25 }).unlocked.includes('dead-eye') && applyTrophyEvent(t0, { type: 'kill', meleeKills: 10 }).unlocked.includes('up-close') && applyTrophyEvent(t0, { type: 'kill', barrelKills: 3 }).unlocked.includes('powder-keg') && TROPHY_GOALS.headshotKills === 25 && TROPHY_GOALS.meleeKills === 10 && TROPHY_GOALS.barrelKills === 3);
const setGear = generateGear({ slot: 'plating', level: 3 });
setGear.set = 'gale';
const setGear2 = generateGear({ slot: 'boots', level: 3 });
setGear2.set = 'gale';
check('a complete gear set unlocks Matched Set', !hasGearSet({ plating: setGear }) && hasGearSet({ plating: setGear, boots: setGear2 }) && applyTrophyEvent(t0, { type: 'loadout', worn: { plating: setGear }, weapons: [] }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'loadout', worn: {}, weapons: [] }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'loadout', worn: { plating: setGear, boots: setGear2 }, weapons: [] }).unlocked.join() === 'matched-set');
const rareGun = { rarity: 'rare' }, epicGun = { rarity: 'epic' }, legRareGun = { rarity: 'legendary' }, commonGun = { rarity: 'common' }, uncommonGun = { rarity: 'uncommon' };
const loadoutArmed = applyTrophyEvent(t0, { type: 'loadout', worn: {}, weapons: [rareGun, epicGun, legRareGun, { rarity: 'epic' }] });
check('a rare or better gun in all four slots unlocks Fully Armed', rareInAllSlots([rareGun, epicGun, legRareGun, rareGun]) && !rareInAllSlots([rareGun, epicGun, legRareGun, commonGun]) && !rareInAllSlots([rareGun, epicGun, legRareGun]) && !rareInAllSlots([rareGun, uncommonGun, legRareGun, rareGun]) && loadoutArmed.unlocked.join() === 'fully-armed');
check('rising with echo time unlocks Second Wind', applyTrophyEvent(t0, { type: 'rise' }).unlocked.join() === 'second-wind');
const legT = applyTrophyEvent(t0, { type: 'legendary' });
check('picking up a legendary unlocks Orange Glow', legT.unlocked.join() === 'orange-glow' && applyTrophyEvent(legT.save, { type: 'legendary' }).unlocked.length === 0);
let scrapT = normalizeTrophies(null);
for (let i = 0; i < 49; i++) scrapT = applyTrophyEvent(scrapT, { type: 'scrap', count: 1 }).save;
const scrapHalf = trophyProgress(scrapT, 'scrap-lord');
const scrapLast = applyTrophyEvent(scrapT, { type: 'scrap', count: 1 });
const scrapBulk = applyTrophyEvent(t0, { type: 'scrap', count: 50 });
check('Scrap Lord counts 50 scraps across runs and shows progress', scrapT.counters.scrapped === 49 && scrapHalf.current === 49 && scrapHalf.goal === 50 && scrapLast.unlocked.join() === 'scrap-lord' && scrapBulk.unlocked.join() === 'scrap-lord' && TROPHY_GOALS.scraps === 50);
check('Heavy Purse unlocks at 1,000 credits and not before', applyTrophyEvent(t0, { type: 'credits', amount: 999 }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'credits', amount: 1000 }).unlocked.join() === 'heavy-purse');
let deathT = normalizeTrophies(null);
for (let i = 0; i < 9; i++) deathT = applyTrophyEvent(deathT, { type: 'death' }).save;
const deathLast = applyTrophyEvent(deathT, { type: 'death' });
check('Back Again unlocks on the tenth death and counts progress', deathT.counters.deaths === 9 && trophyProgress(deathT, 'back-again').current === 9 && deathLast.unlocked.join() === 'back-again' && deathLast.save.counters.deaths === 10 && TROPHY_GOALS.deaths === 10);
check('Champion unlocks by becoming champion', applyTrophyEvent(t0, { type: 'champion' }).unlocked.join() === 'champion');
check('winning a war mission unlocks War Party once', applyTrophyEvent(t0, { type: 'mission', mission: 'hunt' }).unlocked.join() === 'war-party' && applyTrophyEvent(applyTrophyEvent(t0, { type: 'mission', mission: 'hunt' }).save, { type: 'mission', mission: 'hold' }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'mission', mission: 'bad' }).unlocked.length === 0);
check('rank events unlock Blade and Warbringer at those ranks', applyTrophyEvent(t0, { type: 'rank', rank: 'PIT-BORN' }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'rank', rank: 'BLADE' }).unlocked.join() === 'blade' && applyTrophyEvent(t0, { type: 'rank', rank: 'WARDEN' }).unlocked.length === 0 && applyTrophyEvent(applyTrophyEvent(t0, { type: 'rank', rank: 'BLADE' }).save, { type: 'rank', rank: 'WARBRINGER' }).unlocked.join() === 'warbringer');
check('streak events unlock the 3, 7 and 30 day trophies', applyTrophyEvent(t0, { type: 'streak', days: 2 }).unlocked.length === 0 && applyTrophyEvent(t0, { type: 'streak', days: 3 }).unlocked.join() === 'three-days' && applyTrophyEvent(t0, { type: 'streak', days: 7 }).unlocked.join() === 'three-days,full-week' && applyTrophyEvent(t0, { type: 'streak', days: 30 }).unlocked.join() === 'three-days,full-week,month-of-dust' && TROPHY_GOALS.streakShort === 3 && TROPHY_GOALS.streakWeek === 7 && TROPHY_GOALS.streakMonth === 30);
check('joining the Scoreboard unlocks On the Board', applyTrophyEvent(t0, { type: 'board' }).unlocked.join() === 'on-the-board');
const allT = TROPHY_IDS.reduce((s, id) => ({ ...s, unlocked: { ...s.unlocked, [id]: true } }), normalizeTrophies(null));
const allHTML = trophyListHTML(allT);
check('the trophy screen shows every trophy, its state and escaped text', allHTML.includes('First Blood') && allHTML.includes('Back Again') && allHTML.includes('On the Board') && (allHTML.match(/class="codex-page trophy-card unlocked"/g) || []).length === 28 && trophyListHTML(null).includes('Locked') === false && (trophyListHTML(null).match(/trophy-card locked/g) || []).length === 28 && trophyListHTML(t0).includes('0 / 50') && trophyListHTML(t0).includes('0 / 10') && allHTML.includes('A rare or better gun in all four slots.'), allHTML.length + ' chars');
check('the page offers a left-handed touch switch', pageSource.includes('id="set-lefthanded"') && pageSource.includes('LEFT-HANDED TOUCH'));
// Exit line: once a floor is clear, the line runs from the player to the gate on the floor.
let exitLineLayouts = 0;
for (let depth = 1; depth <= 12; depth++) {
  for (let seed = 1; seed <= 8; seed++) {
    const layout = generateLayout({ depth, seed });
    const from = layout.entry;
    const path = buildExitPath(layout, from.x, from.z);
    const where = `depth ${depth} seed ${seed} (${layout.kind})`;
    const last = path[path.length - 1];
    const onFloor = path.every((p) => layout.floorAt(...layout.cellOf(p.x, p.z)));
    let segmentsClear = path.length >= 2;
    for (let i = 1; i < path.length && segmentsClear; i++) {
      const a = path[i - 1], b = path[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4));
      for (let k = 1; k < steps; k++) {
        const x = a.x + (b.x - a.x) * (k / steps), z = a.z + (b.z - a.z) * (k / steps);
        if (!layout.floorAt(...layout.cellOf(x, z)) || layout.obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.2)) { segmentsClear = false; break; }
      }
    }
    const mid = path.length >= 2 ? { x: (path[0].x + path[1].x) / 2, z: (path[0].z + path[1].z) / 2 } : from;
    check('the exit line runs from the player to the gate on open floor',
      path.length >= 2 && path.length <= layout.grid * layout.grid
      && Math.hypot(path[0].x - from.x, path[0].z - from.z) < 1e-6
      && !!last && Math.hypot(last.x - layout.portal.x, last.z - layout.portal.z) < 1e-6
      && onFloor && segmentsClear
      && exitLineNear(path, mid.x, mid.z) && !exitLineNear(path, layout.portal.x + 50, layout.portal.z + 50),
      `${where}: ${path.length} points`);
    if (path.length >= 2 && onFloor && segmentsClear) exitLineLayouts++;
  }
}
check('every floor kind gets an exit line and it speeds you up', exitLineLayouts === 12 * 8 && EXIT_LINE_SPEED > 1 && EXIT_LINE_REACH > 0 && EXIT_LINE_REACH < 2, `${exitLineLayouts} layouts`);
console.log('exit line: path follows open floor to the gate, clear of props, and the on-line reach checked');
console.log('save transfer: code round trip, merge and reject paths checked');
console.log('whats-new: note lines and once-per-version rules checked');
console.log('trophies: 28 unlock rules, counters and list markup checked');
console.log('sigil powers: power by sigil, cooldown helper and Field Manual control checked');
console.log('gamepad: stick, trigger, face buttons, shoulders, d-pad mapping and touch-only detection checked');
if (failures) {
  console.error(`check failed: ${failures} problem(s)`);
  process.exit(1);
}
console.log('codex: Warlands story pages and unlock rules checked');
console.log('slow frames: low-quality hint timer and offer rules checked');
console.log('cloud: record and settings merging checked');
console.log('check passed');
