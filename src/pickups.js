// Loot on the floor, walking over it, and the Ash Market stall.
import * as THREE from 'three';
import { rarityOf, RARITIES, GEAR_SLOTS, generateGear, generateWeapon, gearStatText, GEAR_SETS, elementOf } from './loot.js';
import { buildGearModel } from './gearmodels.js';
import { colorblindOn, RARITY_SHAPES } from './palette.js';
import { GUN_SLOTS, slotFor } from './slots.js';
import { buildWeaponModel } from './viewmodel.js';
import { mergeStatic } from './merge.js';
import { randRange, toonMaterial, boxMesh, cylMesh, clamp } from './render.js';
import { marketStock, MARKET_TIME } from './market.js';
import { sigilPowerText } from './relic.js';

export function createPickups({
  glowTex, scene, newPickupId, pickups, state, addLootFeed, audio, showToast, player, releaseControls, els, ensurePadFocus, updateCreditsHud, updateVitalsHud, lootLevel, clearKeys, requestLock, disposeTree, spawnFloaterAtPlayer, updateHudWeapons, ownedCount, world, canAutoTake, pickupWeapon, pickupGear, openBench, useTraining, openChest, wakeEcho, openWarMap, interactKey, openCage, onBountyEvent = null,
}) {
  const interactKbd = () => `<kbd>${interactKey()}</kbd>`;
  // ---------------------------------------------------------------------------
  // Loot drops: beams, physical pickups, auto-collected health and ammo
  // ---------------------------------------------------------------------------
  function createBeamTexture() {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const ctx = c.getContext('2d');
    // Canvas top is the top of the beam in Three's cylinder UVs after the default Y flip.
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.07)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 128);
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [5, 13, 22, 27]) {
      const s = ctx.createLinearGradient(0, 20, 0, 128);
      s.addColorStop(0, 'rgba(255,255,255,0)');
      s.addColorStop(1, 'rgba(255,255,255,0.35)');
      ctx.fillStyle = s;
      ctx.fillRect(x, 20, 2, 108);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const beamTexture = createBeamTexture();

  const ringGeo = new THREE.RingGeometry(0.5, 0.72, 30);
  ringGeo.userData.shared = true; // every pickup uses it, so disposal skips it

  const PICKUP_SCALE = { pistol: 0.64, smg: 0.56, shotgun: 0.48, rifle: 0.48, sniper: 0.36 };

  const PICKUP_CENTER = { pistol: 0.2, smg: 0.32, shotgun: 0.5, rifle: 0.42, sniper: 0.72 };

  const BEAM_HEIGHTS = { common: 4.2, uncommon: 5.0, rare: 6.2, epic: 7.6, legendary: 11.5 };

  // With colorblind colours on, the rarity's shape floats over its beam.
  const shapeTextures = {};
  function addShape(group, rarity) {
    if (!colorblindOn()) return;
    if (!shapeTextures[rarity]) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.font = '48px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#120b10';
      ctx.fillStyle = '#fff';
      ctx.strokeText(RARITY_SHAPES[rarity], 32, 34);
      ctx.fillText(RARITY_SHAPES[rarity], 32, 34);
      shapeTextures[rarity] = new THREE.CanvasTexture(canvas);
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: shapeTextures[rarity], color: 0x9a9a9a, depthWrite: false, fog: false }));
    sprite.position.y = 1.9;
    sprite.scale.setScalar(0.8);
    group.add(sprite);
  }

  function spawnWeaponPickup(w, x, z, opts = {}) {
    const { arc = true, silent = false } = opts;
    const rc = rarityOf(w);
    const isLeg = w.rarity === 'legendary';

    const group = new THREE.Group();
    const holder = new THREE.Group();
    group.add(holder);
    const model = buildWeaponModel(w, { detail: 'low' });
    model.scale.setScalar(PICKUP_SCALE[w.type] || 0.5);
    model.position.z = PICKUP_CENTER[w.type] || 0.4;
    model.rotation.z = 0.12;
    mergeStatic(model);
    holder.add(model);

    const beamH = BEAM_HEIGHTS[w.rarity] || 4.5;
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTexture, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.7 : 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.3 : 0.2, isLeg ? 0.42 : 0.3, beamH, 10, 1, true), beamMat);
    beam.position.y = beamH / 2;
    group.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(rc.color), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.scale.setScalar(isLeg ? 1.55 : 1);
    group.add(ring);

    const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.42 : 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    glowSpr.position.y = 0.55;
    glowSpr.scale.setScalar(isLeg ? 4.6 : 2.6);
    group.add(glowSpr);

    addShape(group, w.rarity);
    group.position.set(x, arc ? 0.8 : 0, z);
    scene.add(group);
    // In the safe room every spare gun is in the cage, not lying about.
    const caged = !!state.prep;
    group.visible = !caged;
    const p = {
      caged, id: newPickupId(), kind: 'weapon', manual: !!opts.manual, weapon: w, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
      x, z, y: arc ? 0.8 : 0, vx: arc ? randRange(-2.4, 2.4) : 0, vy: arc ? randRange(4.6, 6.2) : 0, vz: arc ? randRange(-2.4, 2.4) : 0,
      settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
    };
    pickups.push(p);
    state.run.weaponDrops++;
    if (!silent) {
      addLootFeed(w);
      if (isLeg) audio.legendaryDrop();
    }
    return p;
  }

  // Loot on the floor keeps its own colours: ground soot is for level geometry only.
  function lootMaterial(color, options = {}) {
    return toonMaterial(color, { ...options, soot: false });
  }

  function spawnGearPickup(g, x, z, opts = {}) {
    const { arc = true, silent = false } = opts;
    const rc = rarityOf(g);
    const isLeg = g.rarity === 'legendary';
    const group = new THREE.Group();
    const holder = new THREE.Group();
    group.add(holder);
    const model = buildGearModel(g);
    model.traverse((o) => { if (o.isMesh && !o.userData.outline) o.castShadow = true; });
    mergeStatic(model, new Set([model]), { tint: true }); // many small parts, few draw calls
    holder.add(model);

    const beamH = BEAM_HEIGHTS[g.rarity] || 4.5;
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTexture, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.7 : 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(isLeg ? 0.3 : 0.2, isLeg ? 0.42 : 0.3, beamH, 10, 1, true), beamMat);
    beam.position.y = beamH / 2;
    group.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(rc.color), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.scale.setScalar(isLeg ? 1.55 : 1);
    group.add(ring);

    const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(rc.color), transparent: true, opacity: isLeg ? 0.42 : 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    glowSpr.position.y = 0.55;
    glowSpr.scale.setScalar(isLeg ? 4.6 : 2.6);
    group.add(glowSpr);

    group.position.set(x, arc ? 0.8 : 0, z);
    addShape(group, g.rarity);
    scene.add(group);
    const p = {
      id: newPickupId(), kind: 'gear', manual: !!opts.manual, gear: g, weapon: null, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
      x, z, y: arc ? 0.8 : 0, vx: arc ? randRange(-2.4, 2.4) : 0, vy: arc ? randRange(4.6, 6.2) : 0, vz: arc ? randRange(-2.4, 2.4) : 0,
      settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
    };
    pickups.push(p);
    state.run.gearDrops++;
    if (!silent) {
      showToast(`${RARITIES[g.rarity].label} ${GEAR_SLOTS[g.slot].label} DROPPED — ${g.name}`, 1700);
      if (isLeg) audio.legendaryDrop();
    }
    return p;
  }

  function spawnPickup(kind, x, z, opts = {}) {
    const { arc = true } = opts;
    const isHealth = kind === 'health';
    const color = isHealth ? '#ff5f70' : '#ffd23f';
    const group = new THREE.Group();
    const holder = new THREE.Group();
    group.add(holder);
    if (isHealth) {
      holder.add(boxMesh(0.64, 0.42, 0.48, lootMaterial(0xebe1cf), { ink: 1.07, castShadow: true }));
      holder.add(boxMesh(0.36, 0.11, 0.05, lootMaterial(0xe3373f), { pos: [0, 0, 0.25], ink: 1.1 }));
      holder.add(boxMesh(0.11, 0.36, 0.05, lootMaterial(0xe3373f), { pos: [0, 0, 0.25], ink: 1.1 }));
      holder.add(boxMesh(0.36, 0.04, 0.11, lootMaterial(0xe3373f), { pos: [0, 0.22, 0], ink: 1.1 }));
      holder.add(boxMesh(0.11, 0.04, 0.36, lootMaterial(0xe3373f), { pos: [0, 0.22, 0], ink: 1.1 }));
      holder.add(boxMesh(0.66, 0.1, 0.5, lootMaterial(0x3c333d), { pos: [0, -0.17, 0], ink: 1.07 }));
      holder.add(boxMesh(0.28, 0.08, 0.1, lootMaterial(0x3c333d), { pos: [0, 0.26, 0], ink: 1.08 }));
    } else {
      holder.add(boxMesh(0.68, 0.42, 0.5, lootMaterial(0x82742f), { ink: 1.07, castShadow: true }));
      holder.add(boxMesh(0.7, 0.09, 0.52, lootMaterial(0x403a45), { pos: [0, 0.13, 0], ink: 1.07 }));
      holder.add(boxMesh(0.7, 0.09, 0.52, lootMaterial(0x403a45), { pos: [0, -0.13, 0], ink: 1.07 }));
      holder.add(boxMesh(0.3, 0.16, 0.05, lootMaterial(0xd9b23c), { pos: [0, 0, 0.26], ink: 1.1 }));
      for (let i = 0; i < 3; i++) {
        holder.add(cylMesh(0.05, 0.05, 0.26, lootMaterial(0xe0b94a), { pos: [-0.17 + i * 0.17, 0.31, 0], rot: [0, 0, 0.25], segments: 6, ink: 1.1 }));
      }
    }
    // A small colored core makes both kits readable from a distance.
    holder.add(boxMesh(0.16, 0.16, 0.54, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), fog: false }), { pos: [0, -0.02, 0.0], ink: false }));

    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTexture, color: new THREE.Color(color), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3.4, 8, 1, true), beamMat);
    beam.position.y = 1.7;
    group.add(beam);
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
    const glowSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glowSpr.position.y = 0.5;
    glowSpr.scale.setScalar(2.8);
    group.add(glowSpr);

    group.position.set(x, arc ? 0.6 : 0, z);
    scene.add(group);
    const p = {
      id: newPickupId(), kind, weapon: null, group, holder, beam, ring, ringMat, glowSpr, beamMat, ringGeo,
      x, z, y: arc ? 0.6 : 0, vx: arc ? randRange(-1.8, 1.8) : 0, vy: arc ? randRange(3.8, 5.2) : 0, vz: arc ? randRange(-1.8, 1.8) : 0,
      settled: !arc, age: 0, phase: Math.random() * Math.PI * 2,
    };
    pickups.push(p);
    return p;
  }

  // --- The Ash Market --------------------------------------------------------
  // A stall opens near the rune gate once a floor is cleared. Using it is optional.
  const cagedGuns = () => pickups.filter((p) => p.kind === 'weapon' && p.caged);

  // Drawn once per title: a new texture for every safe room was never freed.
  const signs = new Map();
  function cageSign(title = 'GUN CAGE') {
    if (signs.has(title)) return signs.get(title);
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#120c10';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ffc24a';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 502, 118);
    g.fillStyle = '#ffd98a';
    g.font = '700 76px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, 256, 68);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    signs.set(title, texture);
    return texture;
  }

  // An iron cage with a lit back wall, where the spare guns hang.
  // The Gun Cage holds spare guns; the Gear Cage (`gearcage`) holds the spare gear in your bag.
  function spawnCage(x, z, kind = 'cage') {
    const group = new THREE.Group();
    const iron = toonMaterial(0x4b454e), wood = toonMaterial(0x6b422c), gold = toonMaterial(0xd9a43c);
    const board = new THREE.MeshBasicMaterial({ color: 0x5c4432 });
    group.add(boxMesh(3.2, 2.3, 0.08, board, { pos: [0, 1.25, -0.3], ink: 1.02 }));
    for (const side of [-1.65, 1.65]) group.add(boxMesh(0.12, 2.7, 0.12, iron, { pos: [side, 1.35, 0.1], ink: 1.1 }));
    for (const y of [0.1, 2.5]) group.add(boxMesh(3.42, 0.12, 0.7, iron, { pos: [0, y, -0.08], ink: 1.04 }));
    for (const dx of [-1.1, 0, 1.1]) group.add(boxMesh(0.04, 2.3, 0.04, iron, { pos: [dx, 1.3, -0.23], ink: 1.2 }));
    group.add(boxMesh(3.3, 0.14, 0.75, wood, { pos: [0, 0.22, -0.05], ink: 1.04 }));
    for (const side of [-1.65, 1.65]) group.add(boxMesh(0.2, 0.2, 0.2, gold, { pos: [side, 2.78, 0.1], ink: 1.14 }));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), new THREE.MeshBasicMaterial({ map: cageSign(kind === 'cage' ? 'GUN CAGE' : 'GEAR CAGE'), fog: false }));
    sign.position.set(0, 2.88, 0.12);
    group.add(sign);
    const rack = new THREE.Group();
    group.add(rack);
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
    scene.add(group);
    pickups.push({ id: newPickupId(), kind, group, rack, stock: '', x, z, y: 0, settled: true, age: 0 });
  }

  // Spare gear hangs two to a row, each on a glowing ring in its rarity colour.
  function stockGearCage(cage) {
    const stock = player.bag.map((g) => g.id).join();
    if (stock === cage.stock) return;
    cage.stock = stock;
    for (const old of [...cage.rack.children]) { cage.rack.remove(old); disposeTree(old); }
    player.bag.slice(0, 8).forEach((g, i) => {
      const hang = new THREE.Group();
      hang.position.set(i % 2 ? 0.8 : -0.8, 1.75 - Math.floor(i / 2) * 0.85, 0);
      const model = buildGearModel(g);
      model.scale.multiplyScalar(0.62);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: rarityOf(g).color, fog: false }));
      ring.position.z = -0.12;
      hang.add(ring, model);
      hang.userData.spin = model;
      cage.rack.add(hang);
    });
  }

  // Hang the guns that are stored right now, two to a row.
  function stockCage(cage) {
    const guns = cagedGuns().slice(-8);
    const stock = guns.map((p) => p.id).join();
    if (stock === cage.stock) return;
    cage.stock = stock;
    for (const old of [...cage.rack.children]) { cage.rack.remove(old); disposeTree(old); }
    guns.forEach((p, i) => {
      const gun = buildWeaponModel(p.weapon, { detail: 'low' });
      gun.scale.setScalar((PICKUP_SCALE[p.weapon.type] || 0.5) * 1.35);
      gun.rotation.y = Math.PI / 2; // side on, muzzle to the left
      mergeStatic(gun);
      const hang = new THREE.Group();
      hang.position.set(i % 2 ? 0.8 : -0.8, 2.15 - Math.floor(i / 2) * 0.5, -0.1);
      gun.position.x = PICKUP_CENTER[p.weapon.type] || 0.4;
      hang.add(gun);
      cage.rack.add(hang);
    });
  }

  function spawnMarketStall(layout, spot) {
    const portal = layout.portal;
    const spots = [
      [portal.x - portal.dx * 1.4 + portal.dz * 3.0, portal.z - portal.dz * 1.4 - portal.dx * 3.0],
      [portal.x - portal.dx * 3.4 + portal.dz * 2.0, portal.z - portal.dz * 3.4 - portal.dx * 2.0],
      [layout.exit.x - 2.4, layout.exit.z],
    ];
    const [x, z] = spot || spots.find(([sx, sz]) => layout.floorAt(...layout.cellOf(sx, sz))) || spots[2];
    const group = new THREE.Group();
    const wood = toonMaterial(0x6b422c), cloth = toonMaterial(0x8e2430), gold = toonMaterial(0xd9a43c);
    group.add(boxMesh(1.7, 0.85, 0.7, wood, { pos: [0, 0.43, 0], ink: 1.05, castShadow: true }));
    group.add(boxMesh(1.85, 0.1, 0.84, gold, { pos: [0, 0.9, 0], ink: 1.04 }));
    for (const side of [-0.8, 0.8]) group.add(boxMesh(0.1, 1.5, 0.1, wood, { pos: [side, 1.65, -0.25], ink: 1.15 }));
    group.add(boxMesh(2.0, 0.16, 1.0, cloth, { pos: [0, 2.45, 0], rot: [0.22, 0, 0], ink: 1.05 }));
    group.add(boxMesh(0.22, 0.28, 0.22, new THREE.MeshBasicMaterial({ color: 0xffc24a, fog: false }), { pos: [0.55, 1.12, 0], ink: 1.14 }));
    for (const [dx, h] of [[-0.5, 0.26], [-0.15, 0.18], [0.15, 0.32]]) group.add(boxMesh(0.24, h, 0.24, gold, { pos: [dx, 0.95 + h / 2, 0], ink: 1.1 }));
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(player.pos.x - x, player.pos.z - z);
    scene.add(group);
    const stock = marketStock(state.wave, player.gearMods.effects.toll ? 0.3 : 0);
    pickups.push({ id: newPickupId(), kind: 'market', group, x, z, y: 0, settled: true, age: 0, stock, sold: new Set() });
  }

  function openMarket(stall) {
    if (state.mode !== 'playing') return;
    state.mode = 'market';
    state.stall = stall;
    releaseControls();
    renderMarket();
    els.market.classList.remove('hidden');
    ensurePadFocus(true);
    audio.ui();
  }

  function renderMarket() {
    const stall = state.stall;
    els.marketCredits.textContent = `$${state.credits}`;
    els.marketItems.innerHTML = stall.stock.map((item) => {
      const sold = stall.sold.has(item.id);
      const full = item.id === 'heal' && player.hp >= player.maxHp;
      const note = sold ? 'SOLD' : full ? 'HEALTH FULL' : `$${item.price}`;
      const disabled = sold || full || state.credits < item.price;
      return `<button class="btn btn-ghost market-item" type="button" data-item="${item.id}"${disabled ? ' disabled' : ''}><span class="mi-name">${item.name}</span><span class="mi-desc">${item.desc}</span><b>${note}</b></button>`;
    }).join('');
  }

  function buyMarketItem(id) {
    const stall = state.stall;
    const item = stall?.stock.find((i) => i.id === id);
    if (state.mode !== 'market' || !item || stall.sold.has(id) || state.credits < item.price) return;
    if (id === 'heal' && player.hp >= player.maxHp) return;
    stall.sold.add(id);
    state.credits -= item.price;
    state.run.creditsSpent = (state.run.creditsSpent || 0) + item.price;
    updateCreditsHud();
    const luck = 1 + (player.gearMods.luck || 0);
    // Guns and gear drop on the player's side of the counter.
    const x = stall.x + (player.pos.x - stall.x) * 0.55, z = stall.z + (player.pos.z - stall.z) * 0.55;
    if (id === 'heal') { player.hp = player.maxHp; updateVitalsHud(); audio.heal(); }
    else if (id === 'time') { state.boughtTime = MARKET_TIME; audio.clockChime('steady'); }
    else if (id === 'gear') spawnGearPickup(generateGear({ level: lootLevel() + 1, minRarity: 'rare', luck }), x, z, { arc: false });
    else if (id === 'gun') spawnWeaponPickup(generateWeapon({ level: lootLevel() + 1, minRarity: 'rare', luck }), x, z, { arc: false });
    audio.coin();
    renderMarket();
    ensurePadFocus();
  }

  function closeMarket() {
    if (state.mode !== 'market') return;
    els.market.classList.add('hidden');
    state.stall = null;
    state.mode = 'playing';
    state.fireGuardUntil = state.time + 0.25;
    clearKeys();
    audio.ui();
    requestLock();
  }

  function removePickupAt(p) {
    const idx = pickups.indexOf(p);
    if (idx >= 0) pickups.splice(idx, 1);
    scene.remove(p.group);
    disposeTree(p.group);
    if (state.nearestPickup === p) state.nearestPickup = null;
  }

  function collectPickup(p) {
    if (p.kind === 'health') {
      if (player.hp >= player.maxHp) return;
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 34);
      if (player.hp > before && onBountyEvent) onBountyEvent({ type: 'heal' });
      audio.heal();
      spawnFloaterAtPlayer(`+${Math.ceil(player.hp - before)} HEALTH`, 'heal');
      updateVitalsHud();
      removePickupAt(p);
    } else if (p.kind === 'ammo') {
      let added = 0;
      for (const w of player.weapons) {
        if (!w || w.infinite) continue;
        const add = Math.ceil(w.reserveMax * 0.34);
        const before = w.reserve;
        w.reserve = Math.min(w.reserveMax, w.reserve + add);
        added += w.reserve - before;
      }
      if (!added) return;
      audio.coin();
      audio.reloadDone();
      spawnFloaterAtPlayer('+AMMO', 'info');
      showToast('Ammo restocked for every gun.', 1200);
      updateHudWeapons();
      removePickupAt(p);
    }
  }

  function updateInteractPrompt(nearest) {
    const gearHere = nearest && nearest.kind === 'gear' ? nearest.gear : null;
    const spares = nearest && nearest.kind === 'cage' ? cagedGuns().length : 0;
    const key = nearest ? `${spares}:${nearest.id}:${state.waveInProgress}:${gearHere ? (player.gear[gearHere.slot] ? player.gear[gearHere.slot].id : 'none') : `${ownedCount()}:${player.slot}`}` : 'none';
    if (state.promptKey === key) return;
    state.promptKey = key;
    if (!nearest) {
      els.interactPrompt.classList.add('hidden');
      return;
    }
    els.interactPrompt.classList.toggle('is-chest', nearest.kind === 'chest');
    if (nearest.kind === 'market') {
      els.interactPrompt.style.setProperty('--rc', '#ffc24a');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">OPTIONAL</span></div><div class="ip-name">Ash Market</div></div><span class="ip-hint">TRADE</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'chest') {
      const live = state.floorCleared;
      els.interactPrompt.style.setProperty('--rc', '#c04bff');
      els.interactPrompt.innerHTML = `${live ? interactKbd() : ''}<div class="ip-body"><div class="ip-name">Cursed Chest</div><div class="ip-gear">${live ? `Risk it: ${nearest.guards.length + 1} enemies, then rare loot` : 'Clear the floor first'}</div></div><span class="ip-hint">${live ? 'OPEN' : 'SEALED'}</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'echo') {
      els.interactPrompt.style.setProperty('--rc', '#7fe6ff');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">OPTIONAL · YOU DIED HERE</span></div><div class="ip-name">Your Echo</div><div class="ip-gear">Defeat it to take back your ${nearest.gun.name}</div></div><span class="ip-hint">WAKE</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'wartable') {
      els.interactPrompt.style.setProperty('--rc', '#ff543d');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">MARSHAL VEY</span></div><div class="ip-name">War Table</div></div><span class="ip-hint">OPEN</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'gearcage') {
      els.interactPrompt.style.setProperty('--rc', '#ffc24a');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">${player.bag.length} SPARE PIECE${player.bag.length === 1 ? '' : 'S'} · BEST IS ALREADY ON</span></div><div class="ip-name">Gear Cage</div></div><span class="ip-hint">OPEN</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'cage') {
      els.interactPrompt.style.setProperty('--rc', '#ffc24a');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">${cagedGuns().length} SPARE GUN${cagedGuns().length === 1 ? '' : 'S'} · KEPT BETWEEN LEVELS</span></div><div class="ip-name">Gun Cage</div></div><span class="ip-hint">OPEN</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'training') {
      els.interactPrompt.style.setProperty('--rc', '#ffc24a');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">OPTIONAL · BOMBS, DASH, POWERS</span></div><div class="ip-name">Training Post</div></div><span class="ip-hint">LEARN</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'bench') {
      els.interactPrompt.style.setProperty('--rc', '#ffc24a');
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">COMPARE AND EQUIP</span></div><div class="ip-name">Arsenal Bench</div></div><span class="ip-hint">OPEN</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    if (nearest.kind === 'gear') {
      const g = nearest.gear;
      const grc = rarityOf(g);
      const info = GEAR_SLOTS[g.slot];
      const has = !!player.gear[g.slot];
      const lines = info.statKeys.filter((k) => g.stats[k]).slice(0, 3).map((k) => gearStatText(k, g.stats[k])).join(' · ');
      const power = g.slot === 'sigil' ? `<div class="ip-gear ip-power">POWER: ${sigilPowerText(g)}</div>` : '';
      els.interactPrompt.style.setProperty('--rc', grc.color);
      els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">${grc.label} ${info.label}</span><span class="ip-meta">LV ${g.level}${g.legendary ? ' · RED TEXT' : ''}</span></div><div class="ip-name">${g.name}</div>${power}${lines ? `<div class="ip-gear">${lines}${g.set ? ` · ${GEAR_SETS[g.set].name} set` : ''}</div>` : ''}</div><span class="ip-hint">${has ? 'SWAP' : 'WEAR'}</span>`;
      els.interactPrompt.classList.remove('hidden');
      return;
    }
    const w = nearest.weapon;
    const rc = rarityOf(w);
    const el = elementOf(w);
    // Set the gun on the ground beside the one in your hands.
    const slot = slotFor(w.type);
    const held = player.weapons[slot];
    const full = !!held;
    // One verdict to read in a glance, not a row of numbers.
    let verdict = '';
    if (held) {
      const pct = Math.round((w.dps / held.dps - 1) * 100);
      const [cls, text] = pct >= 10 ? ['better', `▲ BETTER · +${pct}% DAMAGE`]
        : pct <= -10 ? ['worse', `▼ WORSE · ${pct}% DAMAGE`] : ['neutral', '≈ ABOUT THE SAME'];
      verdict = `<div class="ip-verdict ${cls}">${text}${w.legendary && !held.legendary ? ' · SPECIAL POWER' : ''}</div><div class="ip-gear">Your ${GUN_SLOTS[slot].label.toLowerCase()}: ${held.name}</div>`;
    }
    els.interactPrompt.style.setProperty('--rc', rc.color);
    els.interactPrompt.innerHTML = `${interactKbd()}<div class="ip-body"><div class="ip-top"><span class="ip-rarity">${rc.label} ${w.typeName.toUpperCase()}</span><span class="ip-meta">LV ${w.level}${w.element !== 'none' ? ` · ${el.label}` : ''}${w.legendary ? ' · RED TEXT' : ''}</span></div><div class="ip-name">${w.name}</div>${verdict}</div><span class="ip-hint">${full ? 'SWAP' : 'PICK UP'}</span>`;
    els.interactPrompt.classList.remove('hidden');
  }

  function updatePickups(dt, t) {
    let nearest = null;
    let nearestD = Infinity;
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.age += dt;
      if (p.caged) continue;
      if (p.kind === 'gearcage') {
        stockGearCage(p);
        for (const hang of p.rack.children) hang.userData.spin.rotation.y += dt * 1.4;
        const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (state.mode === 'playing' && d < 2.8 && d < nearestD) { nearestD = d; nearest = p; }
        continue;
      }
      if (p.kind === 'cage') {
        stockCage(p);
        const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (state.mode === 'playing' && d < 3.2 && d < nearestD) { nearestD = d; nearest = p; }
        continue;
      }
      if (p.kind === 'chest') {
        p.seal.rotation.z += dt;
        const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (state.mode === 'playing' && !p.opened && d < 2.6 && d < nearestD) { nearestD = d; nearest = p; }
        continue;
      }
      if (p.kind === 'echo') {
        p.ring.rotation.z += dt * 0.5;
        const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (state.mode === 'playing' && !p.woken && d < 2.8 && d < nearestD) { nearestD = d; nearest = p; }
        continue;
      }
      if (p.kind === 'market' || p.kind === 'bench' || p.kind === 'wartable' || p.kind === 'training') {
        const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
        if (state.mode === 'playing' && d < 2.8 && d < nearestD) { nearestD = d; nearest = p; }
        continue;
      }
      if (!p.settled) {
        p.vy -= 14 * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        // Bounce loot off walls and props.
        const beforeX = p.x, beforeZ = p.z;
        world.resolve(p, 0.4);
        if (Math.abs(p.x - beforeX) + Math.abs(p.z - beforeZ) > 0.0001) {
          p.vx *= -0.3; p.vz *= -0.3;
          if (p.y > 0.05) { p.vy = Math.abs(p.vy) * 0.3 + 0.5; }
        }
        if (p.y <= 0) {
          if (p.vy < -2.2) { p.y = 0; p.vy *= -0.32; p.vx *= 0.5; p.vz *= 0.5; }
          else { p.y = 0; p.vy = 0; p.vx = 0; p.vz = 0; p.settled = true; }
        }
      }
      const pd = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
      if (p.kind === 'weapon' || p.kind === 'gear') {
        const isLeg = (p.kind === 'weapon' ? p.weapon : p.gear).rarity === 'legendary';
        p.holder.position.y = 1.02 + Math.sin(p.age * 2.2 + p.phase) * 0.09;
        p.holder.rotation.y = p.age * 1.15 + p.phase;
        p.beam.rotation.y = p.age * 0.45;
        p.ring.rotation.z = p.age * 0.35;
        const pulse = 1 + Math.sin(p.age * 3 + p.phase) * 0.07;
        p.ring.scale.setScalar((isLeg ? 1.55 : 1) * pulse);
        p.ringMat.opacity = 0.68 + 0.25 * Math.sin(p.age * 3 + p.phase);
        // Additive beams bloom hard up close. Fade them out as the player walks in to read the drop.
        const proximity = 0.07 + 0.93 * Math.pow(clamp((pd - 1.7) / 4.3, 0, 1), 1.2);
        p.beamMat.opacity = (isLeg ? 0.7 : 0.6) * proximity * (0.92 + 0.08 * Math.sin(p.age * 2.6 + p.phase));
        p.glowSpr.material.opacity = (isLeg ? 0.42 : 0.24) * (0.25 + 0.75 * clamp((pd - 1.2) / 4, 0, 1));
      } else {
        p.holder.position.y = 0.3 + Math.sin(p.age * 2.6 + p.phase) * 0.08;
        p.holder.rotation.y = p.age * 0.9 + p.phase;
        p.beam.rotation.y = p.age * 0.35;
        p.ring.rotation.z = -p.age * 0.3;
        p.ring.scale.setScalar(1 + Math.sin(p.age * 3 + p.phase) * 0.07);
        p.beamMat.opacity = 0.45 + 0.12 * Math.sin(p.age * 2.4 + p.phase);
      }
      p.group.position.set(p.x, p.y, p.z);
      if (state.mode !== 'playing') continue;
      const d = pd;
      const reach = 1 + (player.gearMods.pickup || 0) / 100;
      const lootable = p.kind === 'weapon' || p.kind === 'gear';
      if (!lootable && d < 1.7 * reach && player.pos.y < 1.3) {
        collectPickup(p);
        continue;
      }
      if (lootable && d < 1.7 * reach && player.pos.y < 1.3 && canAutoTake(p)) {
        if (p.kind === 'weapon') pickupWeapon(p, true);
        else pickupGear(p);
        continue;
      }
      if (lootable && d < 3.1 * reach && d < nearestD) {
        nearestD = d;
        nearest = p;
      }
    }
    state.nearestPickup = nearest;
    updateInteractPrompt(nearest);
  }

  function tryInteract() {
    if (state.mode !== 'playing') return;
    const p = state.nearestPickup;
    if (!p || !pickups.includes(p)) return;
    if (p.kind === 'weapon') pickupWeapon(p);
    else if (p.kind === 'gear') pickupGear(p);
    else if (p.kind === 'market') openMarket(p);
    else if (p.kind === 'bench') openBench();
    else if (p.kind === 'training') useTraining();
    else if (p.kind === 'cage' || p.kind === 'gearcage') openCage();
    else if (p.kind === 'wartable') openWarMap();
    else if (p.kind === 'chest') openChest(p);
    else if (p.kind === 'echo') wakeEcho(p);
    else collectPickup(p);
  }

  return { spawnCage, spawnWeaponPickup, spawnGearPickup, spawnPickup, removePickupAt, spawnMarketStall, updatePickups, closeMarket, buyMarketItem, tryInteract, openMarket };
}
