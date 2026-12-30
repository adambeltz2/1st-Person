import { RARITIES, rarityOf, elementOf, weaponIcon, statDelta, GEAR_SLOTS, GEAR_STAT_INFO, GEAR_SETS, gearIcon, gearStatValue, setText, setChange } from './loot.js';
import { sigilPowerText } from './relic.js';

const MINUS = '\u2212';

// A small gain or loss beside a stat, e.g. "+7" or "−0.15s". Empty when the stat is equal.
export function diffText(diff, format = (n) => `${n}`) {
  const fmt = typeof format === 'function' ? format : (n) => `${n}`;
  if (!Number.isFinite(diff)) return diff > 0 ? '+∞' : `${MINUS}∞`;
  const abs = Math.abs(diff);
  if (abs < 0.0001) return '';
  const rounded = Math.round(abs * 100) / 100;
  return `${diff > 0 ? '+' : MINUS}${fmt(rounded)}`;
}

function diffMarkup(diff, format) {
  const text = diffText(diff, format);
  return text ? `<span class="cmp">${text}</span>` : '';
}

function lockBtnHTML(item, lockKey) {
  if (!lockKey) return '';
  const locked = !!item.locked;
  return `<button class="lock-btn${locked ? ' on' : ''}" type="button" data-lock="${lockKey}" data-pad-key="lock-${lockKey}" aria-pressed="${locked}" aria-label="${locked ? 'Unlock' : 'Lock'} ${item.name}">${locked ? 'UNLOCK' : 'LOCK'}</button>`;
}

function tagsHTML(w, includeElement = true) {
  const el = elementOf(w);
  const parts = [];
  if (includeElement && w.element !== 'none') {
    parts.push(`<span class="tag elem" style="--ec:${el.color}">${el.label}</span>`);
  }
  parts.push(`<span class="tag">${w.auto ? 'Auto' : 'Semi'}</span>`);
  if (w.legendary) parts.push('<span class="tag legend">Legendary Effect</span>');
  return parts.join('');
}

function deltaMarkup(value, baseValue, lowerIsBetter = false, rawValue = value, baseRaw = baseValue, format = null) {
  if (baseValue === undefined || baseValue === null) return `<b>${value}</b>`;
  const d = statDelta(rawValue, baseRaw, lowerIsBetter);
  if (d.cls === 'neutral') return `<b>${value}</b>`;
  return `<b class="${d.cls}">${value}${diffMarkup(rawValue - baseRaw, format)}</b>`;
}

function statRows(w, compare) {
  const s = w.stats;
  const cw = compare && compare !== w ? compare : null;
  const b = cw ? cw.stats : null;
  const dmgVal = s.pellets > 1 ? `${s.damage}×${s.pellets}` : `${s.damage}`;
  const magVal = w.infinite ? Infinity : s.mag;
  const ammoVal = w.infinite ? Infinity : w.reserve;
  const perSec = (n) => `${n}/s`;
  const seconds = (n) => `${n}s`;
  const rows = [];
  rows.push(`<div class="ls-row"><span>DMG</span>${deltaMarkup(dmgVal, b ? b.damage * b.pellets : null, false, s.damage * s.pellets)}</div>`);
  rows.push(`<div class="ls-row"><span>RATE</span>${deltaMarkup(`${s.fireRate}/s`, b ? b.fireRate : null, false, s.fireRate, b ? b.fireRate : null, perSec)}</div>`);
  rows.push(`<div class="ls-row"><span>MAG</span>${deltaMarkup(w.infinite ? '∞' : s.mag, b ? (cw.infinite ? Infinity : b.mag) : null, false, magVal)}</div>`);
  rows.push(`<div class="ls-row"><span>RELOAD</span>${deltaMarkup(`${s.reload}s`, b ? b.reload : null, true, s.reload, b ? b.reload : null, seconds)}</div>`);
  rows.push(`<div class="ls-row"><span>CRIT</span>${deltaMarkup(`×${s.crit.toFixed(2)}`, b ? b.crit : null, false, s.crit)}</div>`);
  rows.push(`<div class="ls-row"><span>AMMO</span>${deltaMarkup(w.infinite ? '∞' : w.reserve, b ? (cw.infinite ? Infinity : cw.reserve) : null, false, ammoVal)}</div>`);
  rows.push(`<div class="ls-row dps"><span>DPS</span>${deltaMarkup(w.dps, b ? cw.dps : null, false, w.dps)}</div>`);
  return rows.join('');
}

export function lootCardHTML(w, opts = {}) {
  const { slot = 0, selected = false, active = false, compare = null, showSlot = true, keyLabel = '', lockKey = '' } = opts;
  const rc = rarityOf(w);
  const el = elementOf(w);
  const classes = ['loot-card', `r-${w.rarity}`];
  if (selected) classes.push('selected');
  if (w.locked) classes.push('locked');
  const compareWeapon = compare && compare.id !== w.id ? compare : null;
  const red = w.legendary
    ? `<div class="lc-red">“${w.redText}”</div><div class="lc-desc">${w.desc}</div>`
    : '';
  const affixes = w.affixes && w.affixes.length
    ? `<div class="lc-affixes">${w.affixes.map((a) => `<span class="affix">${a.text}</span>`).join('')}</div>`
    : '';
  const flag = active ? '<span class="equipped-flag">EQUIPPED</span>' : `<span>VALUE $${w.value}</span>`;
  return `<article class="${classes.join(' ')}" data-slot="${slot}" style="--rc:${rc.color};--ec:${el.color}" tabindex="0" role="button" aria-label="${w.name}">
    <div class="lc-head">
      <span class="lc-rarity">${rc.label}</span>
      ${lockBtnHTML(w, lockKey)}
      <span class="lc-level">${showSlot ? `<span class="lc-slot">${keyLabel || slot + 1}</span>` : ''}LV ${w.level}</span>
    </div>
    <h3 class="lc-name">${w.name}</h3>
    <div class="lc-sub">${w.manufacturer} · ${w.typeName}</div>
    <div class="lc-icon">${weaponIcon(w)}</div>
    <div class="lc-tags">${tagsHTML(w)}</div>
    ${red}
    <div class="lc-stats">${statRows(w, compareWeapon)}</div>
    ${affixes}
    <div class="lc-foot">${flag}<span>${w.typeName}</span></div>
  </article>`;
}

export function emptyCardHTML(slot) {
  return `<article class="loot-card empty" style="--rc:#463a41">
    <div class="empty-num">0${slot + 1}</div>
    <div class="empty-text">EMPTY HOLSTER</div>
    <div class="empty-sub">Find a gun in the Pit. Walk over it to pick it up.</div>
  </article>`;
}

export function incomingCardHTML(w, compare) {
  const rc = rarityOf(w);
  const el = elementOf(w);
  const cw = compare && compare.stats ? compare : null;
  const b = cw ? cw.stats : null;
  const red = w.legendary ? `<div class="ic-red">“${w.redText}”</div><div class="ic-desc">${w.desc}</div>` : '';
  const stats = [
    ['DPS', w.dps, cw ? cw.dps : null, false, w.dps],
    ['DMG', w.stats.pellets > 1 ? `${w.stats.damage}×${w.stats.pellets}` : `${w.stats.damage}`, b ? b.damage * b.pellets : null, false, w.stats.damage * w.stats.pellets],
    ['RATE', `${w.stats.fireRate}/s`, b ? b.fireRate : null, false, w.stats.fireRate, b ? b.fireRate : null, (n) => `${n}/s`],
    ['MAG', w.infinite ? '∞' : w.stats.mag, cw ? (cw.infinite ? Infinity : b.mag) : null, false, w.infinite ? Infinity : w.stats.mag],
    ['RELOAD', `${w.stats.reload}s`, b ? b.reload : null, true, w.stats.reload, b ? b.reload : null, (n) => `${n}s`],
    ['CRIT', `×${w.stats.crit.toFixed(2)}`, b ? b.crit : null, false, w.stats.crit],
  ];
  const statHTML = stats.map(([label, val, base, lower, raw, rawBase, fmt]) => `<span>${label} ${deltaMarkup(val, base, lower, raw, rawBase === undefined ? base : rawBase, fmt || null)}</span>`).join('');
  return `<div class="incoming-card" style="--rc:${rc.color};--ec:${el.color}">
    <div class="ic-icon">${weaponIcon(w)}</div>
    <div class="ic-body">
      <div class="ic-tag">INCOMING DROP · ${rc.label} ${w.typeName.toUpperCase()} · LV ${w.level}</div>
      <h3 class="ic-name">${w.name}</h3>
      <div class="ic-sub">${w.manufacturer} · ${w.auto ? 'Automatic' : 'Semi-automatic'}${w.element !== 'none' ? ` · ${el.label}` : ''}${w.affixes?.length ? ` · ${w.affixes.map((a) => a.text).join(' · ')}` : ''}</div>
      ${red}
      <div class="ic-stats">${statHTML}</div>
    </div>
  </div>`;
}

// ---- Gear cards (field arsenal): one per gear slot, compared to the equipped piece ----
function gearStatRows(g, compare) {
  const info = GEAR_SLOTS[g.slot];
  const c = compare && compare.id !== g.id ? compare : null;
  const rows = [];
  for (const key of info.statKeys) {
    const value = g.stats[key] || 0;
    const base = c ? (c.stats[key] || 0) : 0;
    if (!value && !base) continue;
    const meta = GEAR_STAT_INFO[key];
    let mark = '';
    let cls = 'neutral';
    if (c) {
      const d = statDelta(value, base, false);
      cls = d.cls;
      if (cls !== 'neutral') mark = diffMarkup(value - base, (n) => gearStatValue(key, n));
    }
    rows.push(`<div class="ls-row"><span>${meta.label}</span><b class="${cls}">${gearStatValue(key, value)}${mark}</b></div>`);
  }
  return rows.join('');
}

function setChangeHTML(worn, g) {
  if (!worn) return '';
  const change = setChange(worn, g);
  const lines = [
    ...change.starts.map((key) => `<span class="set-up">Starts the ${GEAR_SETS[key].name} set bonus</span>`),
    ...change.breaks.map((key) => `<span class="set-down">Breaks the ${GEAR_SETS[key].name} set bonus</span>`),
  ];
  return lines.length ? `<div class="lc-set-change">${lines.join('')}</div>` : '';
}

export function gearCardHTML(g, opts = {}) {
  const { compare = null, active = false, worn = null, lockKey = '' } = opts;
  const rc = rarityOf(g);
  const info = GEAR_SLOTS[g.slot];
  const red = g.legendary
    ? `<div class="lc-red">“${g.redText}”</div><div class="lc-desc">${g.desc}</div>`
    : '';
  const flag = active ? '<span class="equipped-flag">WORN</span>' : `<span>VALUE $${g.value}</span>`;
  const setNote = active ? '' : setChangeHTML(worn, g);
  const power = g.slot === 'sigil' ? `<div class="lc-power">POWER: ${sigilPowerText(g)}</div>` : '';
  return `<article class="loot-card gear-card r-${g.rarity}${g.locked ? ' locked' : ''}" data-gear-slot="${g.slot}" style="--rc:${rc.color};--ec:${rc.color}" aria-label="${g.name}">
    <div class="lc-head">
      <span class="lc-rarity">${rc.label}</span>
      ${lockBtnHTML(g, lockKey)}
      <span class="lc-level"><span class="lc-slot">${info.label}</span>LV ${g.level}</span>
    </div>
    <h3 class="lc-name">${g.name}</h3>
    <div class="lc-sub">${info.name}${g.legendary ? ' · Legendary Gear' : ''}</div>
    <div class="lc-icon gc-icon">${gearIcon(g)}</div>
    ${red}
    ${power}
    <div class="lc-stats">${gearStatRows(g, compare)}</div>
    ${g.set ? `<div class="lc-set">${setText(g.set)}</div>` : ''}
    ${setNote}
    <div class="lc-foot">${flag}<span>${info.label}</span></div>
  </article>`;
}

export function emptyGearCardHTML(slot) {
  const info = GEAR_SLOTS[slot];
  const hint = slot === 'plating' ? 'No shield. Find plating in the Pit.'
    : slot === 'boots' ? 'Bare feet. Find boots to move faster.'
      : slot === 'mask' ? 'Find a mask for faster hands.'
        : 'Find a sigil for more time.';
  return `<article class="loot-card gear-card empty" data-gear-slot="${slot}" style="--rc:#463a41">
    <div class="empty-num gear">${info.label}</div>
    <div class="empty-text">EMPTY SLOT</div>
    <div class="empty-sub">${hint}</div>
  </article>`;
}

export function menuCardHTML(w) {
  const rc = rarityOf(w);
  const el = elementOf(w);
  return `<div class="menu-loot-card" style="--rc:${rc.color};--ec:${el.color}">
    <div class="mlc-head"><span>${rc.label} ${w.typeName.toUpperCase()}</span><span>LV ${w.level}</span></div>
    <div class="mlc-name">${w.name}</div>
    <div class="mlc-sub">${w.manufacturer} · ${el.label}${w.affixes?.length ? ` · ${w.affixes[0].text}` : ''}</div>
    <div class="mlc-icon">${weaponIcon(w)}</div>
    <div class="mlc-red">“${w.redText}”</div>
    <div class="mlc-desc">${w.desc}</div>
    <div class="mlc-stats">
      <span>DMG <b>${w.stats.pellets > 1 ? `${w.stats.damage}×${w.stats.pellets}` : w.stats.damage}</b></span>
      <span>RATE <b>${w.stats.fireRate}/s</b></span>
      <span>MAG <b>${w.stats.mag}</b></span>
      <span>DPS <b>${w.dps}</b></span>
    </div>
  </div>`;
}
