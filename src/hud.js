// Screen feedback: banners, toasts, damage numbers, loot feed and HUD readouts.
import { randRange, clamp } from './render.js';
import * as THREE from 'three';
import { rarityOf, elementOf, weaponIcon } from './loot.js';
import { GUN_SLOTS } from './slots.js';
import { actionKeyLabel } from './keys.js';

export function createHud({
  els, tmpV2, camera, player, state, activeWeapon, enemies, tmpV1, settings,
}) {
  let bannerTimeout = null;

  let toastTimeout = null;

  let hitmarkTimeout = null;

  // ---------------------------------------------------------------------------
  // HUD helpers: banners, toasts, floaters, loot feed, hit markers
  // ---------------------------------------------------------------------------
  function showBanner(kicker, title, sub, duration = 2600, isBoss = false) {
    els.waveBanner.innerHTML = `<div class="wb-kicker">${kicker}</div><div class="wb-title">${title}</div><div class="wb-sub">${sub || ''}</div>`;
    els.waveBanner.classList.toggle('boss', !!isBoss);
    els.waveBanner.classList.add('show');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => els.waveBanner.classList.remove('show'), duration);
  }

  function showToast(text, duration = 1900) {
    els.toast.textContent = text;
    els.toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => els.toast.classList.remove('show'), duration);
  }

  function spawnFloater(worldPos, text, className = '') {
    tmpV2.copy(worldPos).project(camera);
    if (tmpV2.z > 1 || tmpV2.z < -1 || Math.abs(tmpV2.x) > 1.15 || Math.abs(tmpV2.y) > 1.25) return;
    const x = (tmpV2.x * 0.5 + 0.5) * window.innerWidth + randRange(-16, 16);
    const y = (-tmpV2.y * 0.5 + 0.5) * window.innerHeight + randRange(-6, 6);
    const el = document.createElement('div');
    el.className = `floater ${className}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    els.floaters.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function spawnFloaterAtPlayer(text, className = '') {
    const p = new THREE.Vector3(player.pos.x - Math.sin(player.yaw) * 2.2, player.pos.y + 1.3, player.pos.z - Math.cos(player.yaw) * 2.2);
    spawnFloater(p, text, className);
  }

  function triggerHitmarker(kill = false, crit = false) {
    els.crosshair.classList.remove('hit', 'crit', 'kill');
    void els.crosshair.offsetWidth;
    els.crosshair.classList.add('hit');
    if (crit) els.crosshair.classList.add('crit');
    if (kill) els.crosshair.classList.add('kill');
    clearTimeout(hitmarkTimeout);
    hitmarkTimeout = setTimeout(() => els.crosshair.classList.remove('hit', 'crit', 'kill'), kill ? 230 : crit ? 170 : 120);
  }

  function addLootFeed(w) {
    const rc = rarityOf(w);
    const row = document.createElement('div');
    row.className = `feed-item ${w.rarity === 'legendary' ? 'legendary' : ''}`;
    row.style.setProperty('--rc', rc.color);
    row.innerHTML = `<span class="feed-rarity">${rc.label}</span><span class="feed-name">${w.name} · ${w.typeName} · Lv ${w.level}</span>`;
    els.lootFeed.prepend(row);
    while (els.lootFeed.children.length > 5) els.lootFeed.lastElementChild.remove();
    setTimeout(() => { row.classList.add('leaving'); setTimeout(() => row.remove(), 420); }, 6000);
  }

  function updateVitalsHud() {
    els.hudLevel.textContent = player.level;
    els.hudShieldNum.textContent = player.maxShield > 0 ? `${Math.ceil(player.shield)} / ${player.maxShield}` : '— / —';
    els.hudShieldFill.style.width = player.maxShield > 0 ? `${clamp((player.shield / player.maxShield) * 100, 0, 100)}%` : '0%';
    els.hudHealthNum.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    const hpPct = clamp((player.hp / player.maxHp) * 100, 0, 100);
    els.hudHealthFill.style.width = `${hpPct}%`;
    els.hudHealthFill.classList.toggle('low', hpPct < 30);
    els.hudXpFill.style.width = `${clamp((player.xp / player.xpNext) * 100, 0, 100)}%`;
  }

  function updateCreditsHud() {
    els.hudCredits.textContent = state.credits;
    if (els.marketCredits) els.marketCredits.textContent = `$${state.credits}`;
    if (els.benchCredits) els.benchCredits.textContent = `$${state.credits}`;
  }

  function updateKillsHud() {
    els.hudKills.textContent = state.run.kills;
  }

  function updateHudWeapons() {
    const w = activeWeapon();
    if (w) {
      const rc = rarityOf(w);
      const el = elementOf(w);
      els.weaponPanel.style.setProperty('--rc', rc.color);
      els.weaponPanel.style.setProperty('--ec', el.color);
      const low = !w.infinite && w.mag <= Math.max(1, Math.ceil(w.stats.mag * 0.25));
      const nameLen = w.name.length;
      const nameSize = nameLen > 25 ? 14 : nameLen > 21 ? 16 : nameLen > 17 ? 19 : nameLen > 13 ? 22 : 25;
      els.weaponPanel.innerHTML = `
      <div class="wp-top"><span class="wp-rarity">${rc.label} · ${w.element === 'none' ? 'KINETIC' : el.label.toUpperCase()}</span><span class="wp-level">LV ${w.level}</span></div>
      <div class="wp-main">
        <div class="wp-icon">${weaponIconMarkup(w)}</div>
        <div class="wp-info">
          <div class="wp-name" style="font-size:${nameSize}px">${w.name}</div>
          <div class="wp-type">${w.manufacturer} · ${w.typeName}</div>
          <div class="wp-tags"><span class="tag">${w.auto ? 'Auto' : 'Semi'}</span>${w.element !== 'none' ? `<span class="tag elem" style="--ec:${el.color}">${el.label}</span>` : ''}${w.legendary ? '<span class="tag legend">Legendary</span>' : ''}</div>
        </div>
      </div>
      <div class="wp-ammo">
        <span class="wp-ammo-label">${w.infinite ? 'AMMO' : 'MAG / RESERVE'}</span>
        <span class="wp-mag ${low ? 'low' : ''}">${w.infinite ? '∞' : w.mag}</span>
        ${w.infinite ? '' : `<span class="wp-reserve">/ ${w.reserve}</span>`}
      </div>
      ${w.legendary ? `<div class="wp-effect">“${w.redText}” — ${w.desc}</div>` : ''}`;
    } else {
      els.weaponPanel.style.setProperty('--rc', '#5d4e55');
      els.weaponPanel.innerHTML = `<div class="wp-top"><span class="wp-rarity">UNARMED</span><span class="wp-level">—</span></div><div class="wp-name">NO WEAPON</div><div class="wp-type">Open the Field Arsenal with ${actionKeyLabel(settings, 'arsenal')} to equip a gun.</div>`;
    }
    els.weaponSlots.innerHTML = player.weapons.map((slotW, i) => {
      if (!slotW) {
        return `<div class="wslot empty"><span class="wslot-num">${i + 1}</span>${GUN_SLOTS[i].label}</div>`;
      }
      const rc = rarityOf(slotW).color;
      return `<div class="wslot ${i === player.slot ? 'active' : ''}" style="--rc:${rc}" title="${slotW.name}"><span class="wslot-num">${i + 1}</span>${weaponIconMarkup(slotW)}<span class="wslot-ammo">${slotW.infinite ? '∞' : slotW.mag}</span></div>`;
    }).join('');
    els.crosshair.classList.toggle('no-weapon', !w);
  }

  const weaponIconMarkup = weaponIcon;

  function updateEnemyBars() {
    camera.updateMatrixWorld(true);
    for (const e of enemies) {
      if (!e.barEl) continue;
      if (e.dead || e.spawning || e.barVisibleTimer <= 0) {
        e.barEl.classList.remove('show');
        continue;
      }
      tmpV1.set(e.x, e.y + e.height + 0.18, e.z).project(camera);
      if (tmpV1.z > 1 || tmpV1.z < -1 || Math.abs(tmpV1.x) > 1.14 || Math.abs(tmpV1.y) > 1.2) {
        e.barEl.classList.remove('show');
        continue;
      }
      const x = (tmpV1.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-tmpV1.y * 0.5 + 0.5) * window.innerHeight;
      e.barEl.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      e.barEl.classList.add('show');
      e.barFill.style.width = `${clamp((e.hp / e.maxHp) * 100, 0, 100)}%`;
      let status = '';
      const st = e.status;
      if (st.burn.time > 0) status += '<span style="color:#ff8a48">BURNING</span> ';
      if (st.corrode.time > 0) status += '<span style="color:#b6f04e">CORRODED</span> ';
      if (e.slowTimer > 0) status += '<span style="color:#bdf2ff">FROZEN</span>';
      if (e.barStatus.dataset.text !== status) {
        e.barStatus.innerHTML = status;
        e.barStatus.dataset.text = status;
      }
    }
  }

  // Stop pending banner, toast and hit marker timers when a run is torn down.
  function clearHudTimers() {
    clearTimeout(bannerTimeout);
    clearTimeout(toastTimeout);
    clearTimeout(hitmarkTimeout);
  }

  return { addLootFeed, showToast, updateCreditsHud, updateVitalsHud, spawnFloaterAtPlayer, updateHudWeapons, showBanner, triggerHitmarker, spawnFloater, updateKillsHud, clearHudTimers, updateEnemyBars };
}
