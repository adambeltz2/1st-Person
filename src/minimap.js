// The corner map: explored rooms and their exits, the gate, seen loot and stations, practice targets, awake enemies and you.
import { RULES } from './rules.js';
import { colorblindOn, mapColors, RARITY_SHAPES } from './palette.js';
import { GRID, ORIGIN, CELL } from './dungeon.js';
import { RARITIES } from './loot.js';
import { hunted } from './hunt.js';

const EXIT_COLOR = '#fff1b0';

export function createMinimap({
  els, state, enemies, player, pickups,
}) {
  // ---------------------------------------------------------------------------
  // Minimap
  // ---------------------------------------------------------------------------
  let mapAccum = 0;

  // Canvas pixel for a world point; the browser smoke test uses it to sample marks.
  function mapPoint(wx, wz) {
    const canvas = els.minimap;
    const W = canvas.width, H = canvas.height;
    const pad = 8;
    const s = Math.min((W - pad * 2) / GRID, (H - pad * 2) / GRID);
    return {
      x: (W - GRID * s) / 2 + ((wx - ORIGIN) / CELL) * s,
      y: (H - GRID * s) / 2 + ((wz - ORIGIN) / CELL) * s,
    };
  }

  function drawMinimap(dt) {
    const canvas = els.minimap;
    const layout = state.layout;
    if (!canvas || !layout) return;
    mapAccum -= dt;
    if (mapAccum > 0) return;
    mapAccum = 0.06;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const pad = 8;
    const s = Math.min((W - pad * 2) / GRID, (H - pad * 2) / GRID);
    const ox = (W - GRID * s) / 2, oz = (H - GRID * s) / 2;
    const mx = (wx) => ox + ((wx - ORIGIN) / CELL) * s;
    const mz = (wz) => oz + ((wz - ORIGIN) / CELL) * s;

    // A blacked-out floor shows the gate and you, nothing else.
    const dark = !!RULES[layout.rule]?.blackout;

    // Explored rooms and corridors.
    for (let z = 0; z < GRID && !dark; z++) {
      for (let x = 0; x < GRID; x++) {
        const key = layout.index(x, z);
        if (!state.discovered.has(key)) continue;
        ctx.fillStyle = layout.roomAt[key] >= 0 ? '#5b4552' : '#3c2e39';
        ctx.fillRect(ox + x * s, oz + z * s, s + 0.5, s + 0.5);
      }
    }
    // Room outlines for explored rooms.
    ctx.lineWidth = 1;
    for (const r of dark ? [] : layout.rooms) {
      let seen = false, total = 0;
      for (let z = r.z; z < r.z + r.h; z++) {
        for (let x = r.x; x < r.x + r.w; x++) { total++; if (state.discovered.has(layout.index(x, z))) seen = true; }
      }
      if (!seen || r.isArena) continue;
      ctx.strokeStyle = 'rgba(225, 190, 150, 0.4)';
      ctx.strokeRect(ox + r.x * s + 0.5, oz + r.z * s + 0.5, r.w * s - 1, r.h * s - 1);
    }

    // Rooms you have cleared turn green.
    layout.rooms.forEach((r, ri) => {
      if (dark || !r.spawns || r.isArena) return;
      if (state.floorSpawns.some((f) => f.room === ri) || enemies.some((e) => !e.dead && e.homeRoom === ri)) return;
      ctx.fillStyle = 'rgba(64, 176, 104, 0.6)';
      ctx.fillRect(ox + r.x * s, oz + r.z * s, r.w * s, r.h * s);
      ctx.strokeStyle = '#8dffae';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox + r.x * s + 0.5, oz + r.z * s + 0.5, r.w * s - 1, r.h * s - 1);
    });

    // The exits of every room you have set foot in: a bright line across each doorway with
    // a short arm pointing the way out.
    const [hereX, hereZ] = layout.cellOf(player.pos.x, player.pos.z);
    const here = layout.floorAt(hereX, hereZ) ? layout.roomAt[layout.index(hereX, hereZ)] : -1;
    layout.entered ||= new Set();
    if (here >= 0) layout.entered.add(here);
    ctx.strokeStyle = EXIT_COLOR;
    ctx.lineWidth = 3;
    for (const ri of dark ? [] : layout.entered) {
      const room = layout.rooms[ri];
      for (const d of layout.roomDoors[ri] || []) {
        const x = mx(d.x), z = mz(d.z);
        // A door sits on one edge of its room, so the edge it is on gives the way out.
        const side = Math.abs(Math.abs(d.x - room.cx) - room.halfW) < 0.1;
        const out = side ? Math.sign(d.x - room.cx) : Math.sign(d.z - room.cz);
        ctx.beginPath();
        ctx.moveTo(side ? x : x - s / 2, side ? z - s / 2 : z);
        ctx.lineTo(side ? x : x + s / 2, side ? z + s / 2 : z);
        ctx.moveTo(x, z);
        ctx.lineTo(side ? x + out * s * 0.8 : x, side ? z : z + out * s * 0.8);
        ctx.stroke();
      }
    }

    // Rune gate marker.
    const portal = layout.portal;
    const px = mx(portal.x), pz = mz(portal.z);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(Math.PI / 4);
    const ps = state.gateOpen ? 3.2 + Math.sin(state.time * 6) * 0.8 : 2.6;
    ctx.fillStyle = state.gateOpen ? mapColors().gateOpen : mapColors().gateShut;
    ctx.fillRect(-ps, -ps, ps * 2, ps * 2);
    ctx.strokeStyle = '#120b10';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-ps, -ps, ps * 2, ps * 2);
    ctx.restore();

    // Seen loot and stations sit under the enemy marks so fights stay readable.
    const seenAt = (x, z) => {
      const [cx, cz] = layout.cellOf(x, z);
      return layout.floorAt(cx, cz) && state.discovered.has(layout.index(cx, cz));
    };
    const mark = (x, z, color, shape, size = 2.7) => {
      const gx = mx(x), gz = mz(z);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#120b10';
      ctx.lineWidth = 1;
      if (shape === 'square') {
        ctx.fillRect(gx - size, gz - size, size * 2, size * 2);
        ctx.strokeRect(gx - size, gz - size, size * 2, size * 2);
      } else if (shape === 'coin') {
        ctx.beginPath();
        ctx.arc(gx, gz, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6b3f12';
        ctx.beginPath();
        ctx.arc(gx, gz, size * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'bullseye') {
        // A pale ring with a pale centre dot, so a practice target never looks like a foe.
        ctx.beginPath();
        ctx.arc(gx, gz, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#120b10';
        ctx.beginPath();
        ctx.arc(gx, gz, size * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(gx, gz, size * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(gx, gz - size * 1.3);
        ctx.lineTo(gx + size, gz);
        ctx.lineTo(gx, gz + size * 1.3);
        ctx.lineTo(gx - size, gz);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    };
    // The Field Manual text in index.html names these marks and colours: keep the two in step.
    for (const p of dark ? [] : pickups) {
      if (!seenAt(p.x, p.z)) continue;
      if (p.kind === 'chest') {
        if (!p.opened) mark(p.x, p.z, '#c04bff', 'square');
      } else if (p.kind === 'echo') {
        if (!p.woken) mark(p.x, p.z, '#7fe6ff', 'coin', 3.4);
      } else if (p.kind === 'wartable') {
        mark(p.x, p.z, '#ff543d', 'square');
      } else if (p.kind === 'bench') {
        mark(p.x, p.z, '#ffc24a', 'square');
      } else if (p.kind === 'market') {
        if (p.sold.size < p.stock.length) mark(p.x, p.z, '#ffc24a', 'coin');
      } else if (p.kind === 'weapon' || p.kind === 'gear') {
        const item = p.kind === 'weapon' ? p.weapon : p.gear;
        const color = (RARITIES[item.rarity] || RARITIES.common).color;
        if (colorblindOn()) {
          // The rarity's own shape, outlined so it reads on any ground.
          ctx.font = '11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = '#120b10';
          ctx.strokeText(RARITY_SHAPES[item.rarity] || '●', mx(p.x), mz(p.z));
          ctx.fillStyle = color;
          ctx.fillText(RARITY_SHAPES[item.rarity] || '●', mx(p.x), mz(p.z));
        } else mark(p.x, p.z, color, 'diamond');
      }
    }

    // Practice targets: a pale bullseye at the dummy's spot, apart from enemy marks.
    for (const e of dark ? [] : enemies) {
      if (e.dead || !e.dummy) continue;
      mark(e.x, e.z, '#dfe9f5', 'bullseye', 3.2);
    }

    // A raid's supply piles show from the start, so the goal can be found.
    for (const e of enemies) {
      if (e.dead || !e.info.prop) continue;
      ctx.fillStyle = '#ffc24a';
      ctx.fillRect(mx(e.x) - 3.2, mz(e.z) - 3.2, 6.4, 6.4);
      ctx.strokeStyle = '#120b10';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(mx(e.x) - 3.2, mz(e.z) - 3.2, 6.4, 6.4);
    }

    // Awake enemies.
    for (const e of dark ? [] : enemies) {
      if (e.dead || e.dummy || e.info.prop) continue;
      ctx.fillStyle = e.info.boss ? mapColors().champion : mapColors().foe;
      ctx.beginPath();
      ctx.arc(mx(e.x), mz(e.z), e.info.boss ? 3.8 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Down to the last few: show where every one is, waiting ones too, ringed and pulsing.
    const plain = !dark && !layout.waves && !layout.isBoss && !state.war && !state.prep;
    for (const t of plain ? hunted(enemies, state.floorSpawns) : []) {
      ctx.fillStyle = mapColors().foe;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx(t.x), mz(t.z), 4 + Math.sin(state.time * 6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player arrow: a notched pointer, kept the same size on screen when the map is shrunk.
    const ax = mx(player.pos.x), az = mz(player.pos.z);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const sx = -fz, sz = fx;
    const k = canvas.clientWidth ? Math.min(2.2, Math.max(1, canvas.width / canvas.clientWidth)) : 1;
    const at = (ahead, side) => [ax + (fx * ahead + sx * side) * k, az + (fz * ahead + sz * side) * k];
    ctx.beginPath();
    ctx.moveTo(...at(8, 0));
    ctx.lineTo(...at(-5, 5.5));
    ctx.lineTo(...at(-1.8, 0));
    ctx.lineTo(...at(-5, -5.5));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#120b10';
    ctx.lineWidth = 2.4 * k;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  return { drawMinimap, mapPoint };
}
