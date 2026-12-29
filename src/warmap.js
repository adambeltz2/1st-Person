// Marshal Vey's war map, painted in code: scorched hide, shaded mountains, the three
// warlords' lands and the war camp. It is painted once and reused.

const W = 900, H = 620;
const INK = 'rgba(14,7,6,0.92)';
let painted = null;

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, octaves = 5) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) { sum += amp * noise(x, y); x = x * 2.03 + 7; y = y * 2.01 + 3; amp *= 0.5; }
  return sum;
}

const SALT = [210, 250], FORT = [650, 140], WOOD = [680, 440];
const near = (x, y, at, r) => Math.max(0, 1 - Math.hypot(x - at[0], (y - at[1]) * 1.2) / r);

// The ground, worked out at half size and scaled up: it is soft detail anyway.
function paintLand(g) {
  const w = W / 2, h = H / 2;
  const land = document.createElement('canvas');
  land.width = w; land.height = h;
  const ctx = land.getContext('2d');
  const img = ctx.createImageData(w, h);
  const height = (x, y) => {
    const ridge = 1 - Math.abs(fbm(x / 130, y / 130) * 2 - 1);
    let z = ridge * ridge * ridge * 0.75 + fbm(x / 45, y / 45) * 0.25;
    z *= 1 - 0.85 * near(x, y, SALT, 190);
    return z * (1 - 0.6 * near(x, y, [450, 340], 150));
  };
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = px * 2, y = py * 2;
      const z = height(x, y), shade = (height(x - 2.5, y - 2.5) - z) * -9;
      const stain = Math.min(1, fbm(x / 90 + 40, y / 90 + 9) * 1.5 - 0.1);
      let col = [120 + 56 * stain, 92 + 51 * stain, 60 + 36 * stain];
      const salt = near(x, y, SALT, 175), wood = near(x, y, WOOD, 170);
      if (salt > 0) {
        const t = Math.min(1, salt * 2.2) * 0.55;
        col = col.map((c, i) => c + ([206, 194, 170][i] - c) * t);
        const crack = fbm(x / 14, y / 14, 3);
        if (crack > 0.47 && crack < 0.49) col = col.map((c) => c * 0.62);
      }
      if (wood > 0) {
        const t = Math.min(1, wood * 2) * 0.75;
        col = col.map((c, i) => c + ([34, 16, 12][i] - c) * t);
        if (fbm(x / 9, y / 9, 3) > 0.66) col = col.map((c, i) => c + [150, 56, 8][i] * wood);
      }
      let light = 1 + Math.max(-0.55, Math.min(0.5, shade)) - z * 0.22 + (hash(x, y) - 0.5) * 0.22;
      if (salt < 0.1 && Math.abs(fbm(x / 170 + 3, y / 170 + 21) - 0.5) < 0.008) light *= 0.45; // a dry river
      const vig = Math.max(0.15, 1 - 0.62 * Math.pow(Math.hypot((x - 450) / 560, (y - 300) / 400), 2.2));
      const lamp = 1 + 0.35 * near(x, y, [60, 580], 520) + 0.25 * near(x, y, [860, 40], 420);
      let out = col.map((c, i) => c * light * vig * lamp * (i === 0 ? 1.04 : i === 2 ? 0.9 : 1));
      // Burned, ragged edges.
      const edge = Math.min(x, y, W - x, H - y) + (fbm(x / 28, y / 28, 4) - 0.5) * 70;
      if (edge < 26) { const k = Math.max(0, edge / 26); out = out.map((c, i) => c * k * k + (edge > 9 && edge < 17 ? [60, 18, 4][i] : 0)); }
      if (edge < 6) out = [9, 6, 7];
      img.data.set([out[0], out[1], out[2], 255], (py * w + px) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  g.drawImage(land, 0, 0, W, H);
}

function paint(g) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  paintLand(g);
  const poly = (pts, fill, lw = 1.6) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fillStyle = fill; g.fill();
    if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
  };
  const dot = (x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
  const shadow = (x, y, r) => {
    const s = g.createRadialGradient(x, y, 2, x, y, r);
    s.addColorStop(0, 'rgba(0,0,0,0.65)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); g.fill();
  };
  const hatch = (x, y, w, h, n) => {
    g.strokeStyle = 'rgba(10,5,5,0.55)'; g.lineWidth = 0.8;
    for (let i = 0; i < n; i++) { const px = x + rnd() * w, py = y + rnd() * h; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 4, py + 7); g.stroke(); }
  };
  const glow = (x, y, r) => {
    g.globalCompositeOperation = 'lighter';
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, 'rgba(255,170,60,0.75)'); f.addColorStop(0.3, 'rgba(200,70,10,0.4)'); f.addColorStop(1, 'rgba(80,10,0,0)');
    g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.globalCompositeOperation = 'source-over';
  };

  // The toll keep.
  const tower = (x, y, w, h) => {
    poly([[x, y], [x, y - h], [x + w / 2, y - h - 4], [x + w / 2, y + 4]], '#7d6a58');
    poly([[x + w / 2, y + 4], [x + w / 2, y - h - 4], [x + w, y - h], [x + w, y]], '#3c302a');
    poly([[x - 3, y - h], [x + w / 2, y - h - w * 1.1], [x + w + 3, y - h]], '#2a1714');
    hatch(x + w / 2, y - h, w / 2, h, 14);
    g.fillStyle = '#ffb347'; g.fillRect(x + w * 0.18, y - h * 0.65, 3, 6);
  };
  shadow(652, 176, 80);
  poly([[592, 172], [592, 146], [712, 146], [712, 172], [652, 186]], '#5a4a3e');
  for (let i = 0; i < 12; i++) poly([[594 + i * 10, 146], [594 + i * 10, 138], [599 + i * 10, 138], [599 + i * 10, 146]], '#5a4a3e', 1);
  tower(586, 172, 26, 46); tower(694, 172, 26, 46); tower(632, 168, 40, 72);
  poly([[643, 184], [643, 164], [652, 156], [661, 164], [661, 184]], '#0c0506');

  // War rigs on the salt.
  const rig = (x, y, s, a) => {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
    shadow(0, 14, 48);
    poly([[-34, 4], [-28, -14], [-4, -18], [4, -28], [22, -26], [28, -10], [40, -6], [38, 8], [-34, 10]], '#5e3426');
    poly([[6, -24], [19, -23], [23, -12], [6, -12]], '#140b0b', 1);
    hatch(-30, -10, 62, 18, 40);
    for (const wx of [-22, 6, 28]) { dot(wx, 10, 8.5, '#171012'); g.strokeStyle = '#6d5a50'; g.lineWidth = 1.5; g.stroke(); }
    poly([[38, -2], [56, -8], [46, 1], [58, 9], [38, 8]], '#8d827a', 1);
    for (const px of [-24, -15]) poly([[px, -13], [px, -34], [px + 4, -34], [px + 4, -13]], '#241a1a', 1);
    g.restore();
  };
  rig(196, 252, 1.35, -0.06); rig(130, 300, 0.7, 0.4); rig(272, 205, 0.6, -0.5);

  // The burning wood.
  const branch = (x, y, a, len, w) => {
    if (len < 6) return;
    const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
    g.strokeStyle = INK; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    branch(nx, ny, a - 0.4 - rnd() * 0.4, len * 0.68, w * 0.65);
    branch(nx, ny, a + 0.3 + rnd() * 0.5, len * 0.62, w * 0.6);
  };
  const trees = Array.from({ length: 26 }, () => [622 + rnd() * 130, 412 + rnd() * 80, 24 + rnd() * 30]).sort((a, b) => a[1] - b[1]);
  for (const [x, y, h] of trees) {
    if (rnd() > 0.55) glow(x, y - h * 0.5, h * 0.9);
    shadow(x, y, h * 0.45);
    branch(x, y, -1.57 + (rnd() - 0.5) * 0.3, h * 0.42, h / 9);
  }

  // The war camp.
  const tent = (x, y, s, fill) => {
    shadow(x, y + 2, 24 * s);
    poly([[x - 18 * s, y], [x, y - 28 * s], [x, y + 4 * s]], fill);
    poly([[x, y + 4 * s], [x, y - 28 * s], [x + 18 * s, y]], '#2b1a16');
  };
  glow(452, 512, 46);
  tent(420, 505, 1.2, '#7a2a20'); tent(486, 500, 1, '#8a6a46'); tent(456, 486, 0.8, '#6b5138');

  // Roads in dried blood.
  g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeStyle = 'rgba(96,14,10,0.95)';
  for (const [a, c1, c2, b] of [[[440, 480], [380, 430], [330, 340], [240, 280]], [[462, 468], [520, 380], [520, 250], [610, 185]], [[492, 500], [550, 520], [590, 440], [630, 450]]]) {
    g.beginPath(); g.moveTo(...a); g.bezierCurveTo(...c1, ...c2, ...b); g.stroke();
  }
  g.setLineDash([]);

  const word = (text, x, y, size, color = '#e2cf9f') => {
    g.font = `700 ${size}px Rajdhani, sans-serif`;
    g.letterSpacing = `${size * 0.18}px`;
    g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 8;
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(8,3,3,0.9)'; g.strokeText(text, x, y);
    g.fillStyle = color; g.fillText(text, x, y); g.shadowBlur = 0;
  };
  const name = (a, b, x, y) => { word(a, x, y, 25); g.fillStyle = 'rgba(150,110,60,0.8)'; g.fillRect(x - 62, y + 7, 124, 1); word(b, x, y + 26, 14, '#c99a66'); };
  name('THE IRON MOTHER', 'THE SALT GRAVES', 210, 345);
  name('THE TITHE KING', 'THE TOLL KEEP', 652, 226);
  name('SISTER CINDER', 'THE PYRE WOOD', 682, 530);
  word('THE WAR CAMP', 452, 546, 16);

  // Iron corner plates.
  for (const [x, y, sx, sy] of [[14, 14, 1, 1], [886, 14, -1, 1], [14, 606, 1, -1], [886, 606, -1, -1]]) {
    poly([[x, y], [x + 70 * sx, y], [x + 60 * sx, y + 12 * sy], [x + 12 * sx, y + 12 * sy], [x + 12 * sx, y + 60 * sy], [x, y + 70 * sy]], '#302a2c', 2);
    for (const [dx, dy] of [[9, 7], [46, 6], [6, 44]]) dot(x + dx * sx, y + dy * sy, 2.8, '#8a7a6c');
  }
}

export function warMapCanvas() {
  if (painted) return painted;
  painted = document.createElement('canvas');
  painted.width = W; painted.height = H;
  paint(painted.getContext('2d'));
  return painted;
}
