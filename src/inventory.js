// The Arsenal (inventory) screen and the bench: comparing, swapping, dropping and salvage.
import { rarityOf, RARITIES, GEAR_ORDER, GEAR_SLOTS, GEAR_SETS, activeSets, setText, salvageRefund, salvageNeedsConfirm, bulkSalvageCandidates, upgradePrice, upgradeItem, UPGRADE_CAP } from './loot.js';
import { actionKeyLabel } from './keys.js';
import { slotFor, GUN_SLOTS } from './slots.js';
import { lootCardHTML, emptyCardHTML, gearCardHTML, emptyGearCardHTML } from './ui.js';
import { PRESET_COUNT } from './presets.js';
import { sigilPowerText } from './relic.js';

export function createInventory({
  state, tutorial, player, input, clearKeys, els, ensurePadFocus, audio, requestLock, settings, inCombat,
  GEAR_BAG_SIZE, ownedCount, spawnWeaponPickup, cancelReload, equipWeapon, updateHudWeapons, showToast,
  removePickupAt, lendAmmo, onWeaponPicked, updateCreditsHud, releaseControls, saveRun = null, pickups = [], onScrap = null,
}) {
  // ---------------------------------------------------------------------------
  // Field arsenal and backpack swaps
  // ---------------------------------------------------------------------------
  function openInventory() {
    if (state.mode !== 'playing' && state.mode !== 'paused') return;
    tutorial.note('arsenal');
    state.salvageConfirm = null;
    state.selectedSlot = player.slot;
    input.fireHeld = false;
    input.mouseFireHeld = false;
    input.fireJustPressed = false;
    clearKeys();
    if (state.mode === 'playing') {
      state.inventoryReturn = 'playing';
      state.mode = 'inventory';
      state.pointerFallback = false;
      state.prevHadLock = false;
      els.lookNote.classList.add('hidden');
      if (document.pointerLockElement === els.canvas) {
        try { document.exitPointerLock(); } catch (err) { /* ignore */ }
      }
      state.locked = false;
      document.body.classList.remove('playing-cursor');
    } else {
      state.inventoryReturn = 'paused';
      state.mode = 'inventory';
      els.pause.classList.add('hidden');
    }
    els.interactPrompt.classList.add('hidden');
    els.ammoWarning.classList.add('hidden');
    els.reloadCue.classList.add('hidden');
    els.inventory.classList.remove('hidden');
    els.inventory.scrollTop = 0;
    renderInventory();
    ensurePadFocus();
    audio.ui();
  }

  function closeInventory() {
    if (state.mode !== 'inventory') return;
    state.salvageConfirm = null;
    state.promptKey = '';
    els.inventory.classList.add('hidden');
    if (state.inventoryReturn === 'paused') {
      state.mode = 'paused';
      els.pause.classList.remove('hidden');
    } else {
      state.mode = 'playing';
      state.fireGuardUntil = state.time + 0.25;
      input.fireHeld = false;
    input.mouseFireHeld = false;
      input.fireJustPressed = false;
      requestLock();
    }
    // Closing back to pause: the focus ring goes back to the button that opened the arsenal.
    audio.ui();
  }

  function renderInventory() {
    const selected = state.selectedSlot;
    els.invKicker.textContent = 'FIELD ARSENAL';
    els.invTitle.textContent = 'YOUR LOADOUT';
    els.invSub.textContent = state.touch ? 'Tap a gun, then equip or drop it. Gear is below.' : `Click a gun, then equip or drop it. On the ground, ${actionKeyLabel(settings, 'interact')} swaps a gun with the one in your hands. Gear is below.${state.prep ? ' Spare guns and bag gear can be upgraded for credits here.' : ''}`;
    els.invStats.innerHTML = `<span>DEPTH<b>${state.wave}</b></span><span>KILLS<b>${state.run.kills}</b></span><span>CREDITS<b>${state.credits}</b></span><span>LEVEL<b>${player.level}</b></span>`;
    if (els.invGear) {
      els.invGear.innerHTML = GEAR_ORDER.map((slot) => (player.gear[slot] ? gearCardHTML(player.gear[slot], { active: true, lockKey: `worn:${slot}` }) : emptyGearCardHTML(slot))).join('');
    }
    const sets = activeSets(player.gear);
    els.invSets.textContent = sets.length ? `ACTIVE: ${sets.map(setText).join(' · ')}` : 'Wear two pieces from one set for a bonus, or four for Aegis.';
    const locked = inCombat();
    els.invBag.innerHTML = player.bag.map((g, i) => {
      const refund = salvageRefund(g);
      const confirming = state.salvageConfirm === salvageKey(g);
      const salvageBtns = g.locked
        ? `<button class="chip-btn" type="button" data-salvage="${i}" data-pad-key="bag-salvage-${i}" disabled>SALVAGE $${refund}</button>`
        : confirming
          ? `<button class="chip-btn" type="button" data-salvage="${i}" data-pad-key="bag-salvage-${i}">CONFIRM SALVAGE $${refund}</button><button class="chip-btn" type="button" data-salvage-cancel="1" data-pad-key="bag-salvage-${i}">CANCEL</button>`
          : `<button class="chip-btn" type="button" data-salvage="${i}" data-pad-key="bag-salvage-${i}">SALVAGE $${refund}</button>`;
      const upgradeBtn = state.prep ? upgradeButtonHTML(g, `data-upgrade="${i}" data-pad-key="bag-upgrade-${i}"`, 'chip-btn') : '';
      return `<div class="bag-item">${gearCardHTML(g, { compare: player.gear[g.slot], worn: player.gear, lockKey: `bag:${i}` })}<div class="bag-actions"><button class="chip-btn" type="button" data-wear="${i}" data-pad-key="bag-wear-${i}"${locked ? ' disabled' : ''}>WEAR</button><button class="chip-btn" type="button" data-drop="${i}" data-pad-key="bag-drop-${i}">DROP</button>${upgradeBtn}${salvageBtns}</div></div>`;
    }).join('');
    els.invBagHint.textContent = `GEAR BAG ${player.bag.length}/${GEAR_BAG_SIZE} · ${locked ? 'Clear the fight to swap spares in.' : 'Spares you can swap in now.'}`;
    if (els.invPresets) {
      const presetLocked = locked;
      els.invPresets.innerHTML = Array.from({ length: PRESET_COUNT }, (_, i) => {
        const p = player.presets[i];
        const pieces = p ? GEAR_ORDER.filter((slot) => p[slot]).length : 0;
        const presetSets = p ? activeSets(p) : [];
        const desc = p
          ? `${pieces} ${pieces === 1 ? 'PIECE' : 'PIECES'}${presetSets.length ? ` · ${presetSets.map((k) => `${GEAR_SETS[k].name} SET`).join(' · ')}` : ''}`
          : 'EMPTY';
        return `<div class="preset-row"><span class="preset-label">PRESET ${i + 1}</span><span class="preset-desc">${desc}</span><span class="preset-actions"><button class="chip-btn" type="button" data-preset-save="${i}" data-pad-key="preset-save-${i}"${presetLocked ? ' disabled' : ''}>SAVE</button><button class="chip-btn" type="button" data-preset-wear="${i}" data-pad-key="preset-wear-${i}"${presetLocked || !p ? ' disabled' : ''}>WEAR</button><button class="chip-btn" type="button" data-preset-delete="${i}" data-pad-key="preset-delete-${i}"${presetLocked || !p ? ' disabled' : ''}>DELETE</button></span></div>`;
      }).join('');
    }
    renderCage();
    els.invGrid.innerHTML = player.weapons.map((w, i) => {
      if (!w) return emptyCardHTML(i, GUN_SLOTS[i].label);
      return lootCardHTML(w, { slot: i, selected: i === selected, active: i === player.slot, lockKey: `gun:${i}` });
    }).join('');

    const selW = player.weapons[selected];
    const isActive = selected === player.slot;
    const n = ownedCount();
    const confirming = selW && state.salvageConfirm === salvageKey(selW);
    const salvageBtn = selW && !isActive ? (selW.locked
      ? `<button id="inv-salvage" class="btn btn-ghost" type="button" disabled>SALVAGE $${salvageRefund(selW)}</button>`
      : confirming
        ? `<button id="inv-salvage" class="btn btn-ghost danger" type="button">CONFIRM SALVAGE $${salvageRefund(selW)}</button><button id="inv-salvage-cancel" class="btn btn-ghost" type="button">CANCEL</button>`
        : `<button id="inv-salvage" class="btn btn-ghost" type="button">SALVAGE $${salvageRefund(selW)}</button>`) : '';
    const upgradeBtn = state.prep && selW && !isActive ? upgradeButtonHTML(selW, 'id="inv-upgrade"', 'btn btn-ghost') : '';
    els.invActions.innerHTML = `<span class="inv-hint">One gun per slot. Gun Cage cards compare with the slot they would take.</span><button id="inv-equip" class="btn btn-primary" ${(!selW || isActive) ? 'disabled' : ''}>${isActive ? 'EQUIPPED' : 'EQUIP SELECTED'}</button>${upgradeBtn}${salvageBtn}<button id="inv-drop" class="btn btn-ghost danger" ${(!selW || n <= 1) ? 'disabled' : ''}>DROP</button><button id="inv-close" class="btn btn-ghost">${state.touch ? 'CLOSE' : 'CLOSE [ESC]'}</button>`;
  }

  // In the safe room the arsenal also lists every gun lying there: the gun cage.
  const cageGuns = () => (state.prep ? pickups.filter((p) => p.kind === 'weapon') : []);

  function renderCage() {
    if (!els.invCage) return;
    const guns = cageGuns();
    els.invCageBlock.classList.toggle('hidden', !state.prep);
    if (!state.prep) return;
    // The cheat sheet: rarities from best to worst in their own colours.
    els.invKey.innerHTML = `<span class="rk-title">BEST</span>${Object.values(RARITIES).sort((a, b) => b.tier - a.tier).map((r) => `<span class="rk-chip" style="--rk:${r.color}">${r.label.toUpperCase()}</span>`).join('<span class="rk-sep">›</span>')}<span class="rk-title">WORST</span><span class="rk-note">Colour is for guns and gear. LV: higher is stronger. For guns, DPS decides: <b class="rk-up">green</b> beats yours, <b class="rk-down">red</b> is weaker.</span>`;
    els.invCageHint.textContent = !guns.length
      ? 'Empty. Guns you find that are not your best are stored here.'
      : 'Take swaps it into its own slot. Scrap turns a gun into credits.';
    const spare = guns.filter((p) => !p.weapon.locked && p.weapon.rarity !== 'legendary');
    const all = spare.length > 1 ? `<div class="bag-item cage-all"><button class="chip-btn" type="button" data-scrap="all" data-pad-key="cage-scrap-all">SCRAP ALL · $${spare.reduce((n, p) => n + salvageRefund(p.weapon), 0)}</button></div>` : '';
    els.invCage.innerHTML = all + guns.map((p, i) => {
      // Not one of your four, so the card is not clickable and has no slot.
      const card = lootCardHTML(p.weapon, { showSlot: false, compare: player.weapons[slotFor(p.weapon.type)] }).replace(/ data-slot="[^"]*"/, '').replace(' tabindex="0" role="button"', '');
      return `<div class="bag-item">${card}<div class="bag-actions"><button class="chip-btn" type="button" data-take="${i}" data-pad-key="cage-${i}">TAKE</button><button class="chip-btn" type="button" data-scrap="${i}" data-pad-key="cage-scrap-${i}"${p.weapon.locked ? ' disabled' : ''}>SCRAP $${salvageRefund(p.weapon)}</button></div></div>`;
    }).join('');
  }

  // Taking a gun puts it in its own slot and stores the one that was there.
  function takeFromCage(i) {
    const p = cageGuns()[i];
    if (state.mode !== 'inventory' || !p) return;
    const idx = slotFor(p.weapon.type);
    const old = player.weapons[idx];
    const { x, z } = p;
    removePickupAt(p);
    player.weapons[idx] = p.weapon;
    lendAmmo(p.weapon);
    equipWeapon(idx, false);
    onWeaponPicked(p.weapon);
    if (old) spawnWeaponPickup(old, x, z, { arc: false, silent: true, manual: true });
    state.selectedSlot = idx;
    state.salvageConfirm = null;
    state.promptKey = '';
    if (saveRun) saveRun();
    renderInventory();
    ensurePadFocus();
  }

  // Scrap stored guns for credits: one, or all that are not locked.
  function scrapFromCage(which) {
    if (state.mode !== 'inventory') return;
    const guns = which === 'all' ? cageGuns().filter((p) => !p.weapon.locked && p.weapon.rarity !== 'legendary') : [cageGuns()[which]];
    let earned = 0, scrapped = 0;
    for (const p of guns) {
      if (!p || p.weapon.locked) continue;
      earned += salvageRefund(p.weapon);
      scrapped++;
      removePickupAt(p);
    }
    if (!earned) return;
    state.credits += earned;
    updateCreditsHud();
    if (onScrap) onScrap(scrapped);
    if (saveRun) saveRun();
    renderInventory();
    ensurePadFocus();
    showToast(`Scrapped for $${earned}.`, 1500);
  }

  // Throw down the gun in your hands, without opening the menu.
  function dropHeld() {
    if (state.mode !== 'playing' || !player.weapons[player.slot]) return;
    if (ownedCount() <= 1) { showToast('You need at least one gun.', 1500); return; }
    state.selectedSlot = player.slot;
    dropSelectedFromInventory();
  }

  function dropSelectedFromInventory() {
    const idx = state.selectedSlot;
    const w = player.weapons[idx];
    if (!w || ownedCount() <= 1) return;
    player.weapons[idx] = null;
    const dx = -Math.sin(player.yaw) * 2.0 + Math.cos(player.yaw) * 0.9;
    const dz = -Math.cos(player.yaw) * 2.0 - Math.sin(player.yaw) * 0.9;
    spawnWeaponPickup(w, player.pos.x + dx, player.pos.z + dz, { arc: true, silent: true, manual: true });
    if (idx === player.slot) {
      cancelReload();
      const next = player.weapons.findIndex((x) => x);
      if (next >= 0) equipWeapon(next, false);
      else { player.slot = 0; updateHudWeapons(); }
    } else {
      updateHudWeapons();
    }
    state.selectedSlot = player.slot;
    state.promptKey = '';
    if (state.mode === 'inventory') renderInventory();
    showToast(state.prep ? `Stored ${w.name} in the Gun Cage.` : `Dropped ${w.name}. It is on the ground in front of you.`, 1800);
    audio.ui();
  }

  function handleInventoryAction(id) {
    if (state.mode !== 'inventory') return;
    if (id === 'inv-close') closeInventory();
    else if (id === 'inv-equip') {
      if (state.selectedSlot !== player.slot && player.weapons[state.selectedSlot]) {
        equipWeapon(state.selectedSlot, true);
        closeInventory();
      }
    } else if (id === 'inv-drop') dropSelectedFromInventory();
    else if (id === 'inv-upgrade') upgradeGun(state.selectedSlot);
    else if (id === 'inv-salvage') salvageGun(state.selectedSlot);
    else if (id === 'inv-salvage-cancel') cancelSalvage();
  }

  // Salvage spare gear and spare guns for credits. Worn gear and the held gun are never offered.
  function salvageKey(item) {
    return `${item.kind === 'gear' ? 'gear' : 'weapon'}:${item.id}`;
  }
  function upgradesLeft() {
    return Math.max(0, UPGRADE_CAP - (Number(state.upgradesFloor) || 0));
  }
  function upgradeButtonHTML(item, attrs, cls) {
    const price = upgradePrice(item);
    const left = upgradesLeft();
    const reason = !price ? 'Legendary items cannot be upgraded.' : left <= 0 ? 'No upgrades left this floor.' : state.credits < price ? 'Not enough credits.' : '';
    const label = price ? `UPGRADE $${price}` : 'NO UPGRADE';
    return `<button class="${cls}" type="button" ${attrs}${reason ? ` disabled title="${reason}"` : ''}>${label}</button>`;
  }
  function payForUpgrade(item) {
    const price = upgradePrice(item);
    if (!price) { showToast('Legendary items cannot be upgraded.', 1700); audio.ui(); return false; }
    if (upgradesLeft() <= 0) { showToast(`No upgrades left this floor (${UPGRADE_CAP} per floor).`, 1900); audio.ui(); return false; }
    if (state.credits < price) { showToast(`You need $${price} to upgrade ${item.name}.`, 1800); audio.ui(); return false; }
    if (!upgradeItem(item)) return false;
    state.credits -= price;
    state.upgradesFloor = (Number(state.upgradesFloor) || 0) + 1;
    state.salvageConfirm = null;
    if (saveRun) saveRun();
    updateCreditsHud();
    audio.coin();
    showToast(`Upgraded ${item.name} to level ${item.level} for $${price}.`, 2000);
    return true;
  }
  function upgradeBagGear(i) {
    if (!state.prep) return;
    const g = player.bag[i];
    if (!g) return;
    payForUpgrade(g);
    refreshSalvageScreens();
  }
  function upgradeGun(slot) {
    if (!state.prep || slot === player.slot) return;
    const w = player.weapons[slot];
    if (!w) return;
    if (payForUpgrade(w)) updateHudWeapons();
    refreshSalvageScreens();
  }
  function refreshSalvageScreens() {
    if (state.mode === 'inventory') renderInventory();
    else if (state.mode === 'bench') renderBench();
  }
  function cancelSalvage() {
    state.salvageConfirm = null;
    refreshSalvageScreens();
    audio.ui();
  }
  function grantSalvage(item) {
    const refund = salvageRefund(item);
    state.credits += refund;
    updateCreditsHud();
    if (onScrap) onScrap(1);
    state.promptKey = '';
    audio.coin();
    showToast(`Salvaged ${item.name} for $${refund}.`, 1900);
    return refund;
  }
  // Locked items stay with you and are skipped by every salvage action.
  function lockTarget(key) {
    const [where, arg] = String(key || '').split(':');
    if (where === 'worn') return player.gear[arg] || null;
    if (where === 'bag') return player.bag[Number(arg)] || null;
    if (where === 'gun') return player.weapons[Number(arg)] || null;
    return null;
  }
  function toggleItemLock(key) {
    const item = lockTarget(key);
    if (!item) return;
    if (item.locked) delete item.locked;
    else item.locked = true;
    state.salvageConfirm = null;
    if (saveRun) saveRun();
    audio.ui();
    refreshSalvageScreens();
  }
  function salvageBagGear(i) {
    const g = player.bag[i];
    if (!g || g.locked) return;
    const key = salvageKey(g);
    if (salvageNeedsConfirm(g) && state.salvageConfirm !== key) {
      state.salvageConfirm = key;
      refreshSalvageScreens();
      audio.ui();
      return;
    }
    state.salvageConfirm = null;
    player.bag.splice(i, 1);
    grantSalvage(g);
    refreshSalvageScreens();
  }
  function salvageGun(slot) {
    if (slot === player.slot) return; // the held gun stays with you
    const w = player.weapons[slot];
    if (!w || w.locked) return;
    const key = salvageKey(w);
    if (salvageNeedsConfirm(w) && state.salvageConfirm !== key) {
      state.salvageConfirm = key;
      refreshSalvageScreens();
      audio.ui();
      return;
    }
    state.salvageConfirm = null;
    player.weapons[slot] = null;
    grantSalvage(w);
    updateHudWeapons();
    if (state.mode === 'inventory') state.selectedSlot = player.slot;
    refreshSalvageScreens();
  }

  // The prep room bench: a salvage list for spare gear and spare guns.
  function openBench() {
    if (state.mode !== 'playing' || !state.prep) return;
    state.mode = 'bench';
    state.salvageConfirm = null;
    releaseControls();
    renderBench();
    els.bench.classList.remove('hidden');
    ensurePadFocus(true);
    audio.ui();
  }
  function closeBench() {
    if (state.mode !== 'bench') return;
    state.salvageConfirm = null;
    els.bench.classList.add('hidden');
    state.mode = 'playing';
    state.fireGuardUntil = state.time + 0.25;
    clearKeys();
    audio.ui();
    requestLock();
  }
  function benchSalvageHTML(source, index, item) {
    const refund = salvageRefund(item);
    const rc = rarityOf(item);
    const kind = source === 'gear' ? GEAR_SLOTS[item.slot].label : item.typeName.toUpperCase();
    const power = source === 'gear' && item.slot === 'sigil' ? ` · POWER: ${sigilPowerText(item)}` : '';
    const key = `bench-${source}-${index}`;
    const lockKey = `${source === 'gear' ? 'bag' : 'gun'}:${index}`;
    const confirming = state.salvageConfirm === salvageKey(item);
    const lockBtn = `<button class="chip-btn" type="button" data-lock="${lockKey}" data-pad-key="${key}-lock" aria-pressed="${!!item.locked}">${item.locked ? 'UNLOCK' : 'LOCK'}</button>`;
    const upgradeBtn = upgradeButtonHTML(item, `data-bench-upgrade="${source}:${index}" data-pad-key="${key}-upgrade"`, 'btn btn-ghost');
    const buttons = item.locked
      ? `<button class="btn btn-ghost" type="button" data-bench-salvage="${source}:${index}" data-pad-key="${key}" disabled>SALVAGE $${refund}</button>`
      : confirming
        ? `<button class="btn btn-ghost danger" type="button" data-bench-salvage="${source}:${index}" data-pad-key="${key}">CONFIRM SALVAGE $${refund}</button><button class="btn btn-ghost" type="button" data-bench-cancel="1" data-pad-key="${key}">CANCEL</button>`
        : `<button class="btn btn-ghost" type="button" data-bench-salvage="${source}:${index}" data-pad-key="${key}">SALVAGE $${refund}</button>`;
    return `<div class="bench-row${item.locked ? ' locked' : ''}" style="--rc:${rc.color}"><div class="bench-info"><span class="bench-name">${item.name}</span><span class="bench-meta">${rc.label} ${kind} · LV ${item.level}${power}</span></div><div class="bench-actions">${lockBtn}${upgradeBtn}${buttons}</div></div>`;
  }
  function bulkSalvageInfo() {
    const list = bulkSalvageCandidates(player.bag, player.weapons, player.slot);
    return { list, total: list.reduce((sum, c) => sum + salvageRefund(c.item), 0) };
  }
  // One confirm for all common spares. Locked items, rare and better items and worn or held items stay.
  function salvageAllCommon() {
    const { list } = bulkSalvageInfo();
    if (!list.length) { renderBench(); return; }
    if (state.salvageConfirm !== 'bulk-all') {
      state.salvageConfirm = 'bulk-all';
      renderBench();
      audio.ui();
      return;
    }
    state.salvageConfirm = null;
    const { list: done, total } = bulkSalvageInfo();
    if (!done.length) { renderBench(); return; }
    const gearIndexes = new Set(done.filter((c) => c.source === 'gear').map((c) => c.index));
    for (const c of done) if (c.source === 'gun') player.weapons[c.index] = null;
    for (let i = player.bag.length - 1; i >= 0; i--) if (gearIndexes.has(i)) player.bag.splice(i, 1);
    state.credits += total;
    updateCreditsHud();
    updateHudWeapons();
    if (onScrap) onScrap(done.length);
    state.promptKey = '';
    if (saveRun) saveRun();
    audio.coin();
    showToast(`Salvaged ${done.length} common ${done.length === 1 ? 'item' : 'items'} for $${total}.`, 1900);
    renderBench();
  }
  function renderBench() {
    if (!els.bench) return;
    updateCreditsHud();
    if (els.benchUpgrades) els.benchUpgrades.textContent = String(upgradesLeft());
    const rows = [];
    player.bag.forEach((g, i) => rows.push(benchSalvageHTML('gear', i, g)));
    player.weapons.forEach((w, i) => { if (w && i !== player.slot) rows.push(benchSalvageHTML('gun', i, w)); });
    els.benchItems.innerHTML = rows.length
      ? rows.join('')
      : '<p class="bench-empty">No spare gear or guns to upgrade or salvage. Swap a worn piece or carry an extra gun and it will show here.</p>';
    if (els.benchBulk) {
      const { list, total } = bulkSalvageInfo();
      els.benchBulk.innerHTML = !list.length
        ? '<button class="btn btn-ghost" type="button" disabled>SALVAGE ALL COMMON</button>'
        : state.salvageConfirm === 'bulk-all'
          ? `<button class="btn btn-ghost danger" type="button" data-bench-bulk="1" data-pad-key="bench-bulk">CONFIRM SALVAGE ALL COMMON $${total}</button><button class="btn btn-ghost" type="button" data-bench-bulk-cancel="1" data-pad-key="bench-bulk-cancel">CANCEL</button>`
          : `<button class="btn btn-ghost" type="button" data-bench-bulk="1" data-pad-key="bench-bulk">SALVAGE ALL COMMON $${total}</button>`;
    }
  }

  return {
    openInventory, closeInventory, renderInventory, handleInventoryAction, cancelSalvage, salvageBagGear,
    salvageGun, upgradeBagGear, upgradeGun, toggleItemLock, salvageAllCommon, openBench, closeBench, renderBench, takeFromCage, scrapFromCage, dropHeld,
  };
}
