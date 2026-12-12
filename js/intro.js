// The opening. Four shots: the mountain at the end of a long winter; the den, and three bears
// coming out of it; the look back at the beds; and the walk out into the first day.
import { Buf, rng, hash2, vnoise, fbm, makeCanvas, clamp, tone } from './util.js';
import * as SP from './sprites.js';
import { Creature, setBear } from './creatures.js';

const TAU = Math.PI * 2, FONT = '"Pixelify Sans", ui-monospace, monospace';
const hex = h => parseInt(h.slice(1), 16);
const STRAW = ['#241710', '#402a16', '#62401c', '#8a5e26', '#b48634', '#d8b04e', '#f0d67c', '#fff0b0'].map(hex);
const EARTH = ['#0a0707', '#140d0c', '#20150f', '#2e1f16', '#40291a', '#553820', '#6c4a2a', '#876038'].map(hex);
const LINING = ['#1c130e', '#2e2016', '#463220', '#62482a', '#806238', '#a0804a', '#bea062'].map(hex);
const MOSS = ['#141c10', '#1f2c14', '#2e421a', '#446024', '#5e8030'].map(hex);
const LEAF = ['#5a2a12', '#8a4418', '#b86a22', '#d8963a'].map(hex);

// A close look into the den. Four beds of hay and sticks: one large, three small.
// Two of the small ones are rumpled from a winter of use. The third is neat.
function card() {
  const W = 184, H = 132, buf = new Buf(W, H), R = rng(11);
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // light comes in low from the mouth of the den, off to the left
  const light = (x, y) => 0.26 + 1.0 * cl(1 - Math.hypot((x + 24) / 235, (y - 78) / 165)) + (x + y * 0.9 > 60 && x + y * 0.9 < 150 && y > 44 ? 0.07 : 0);
  const pick = (ramp, v, x, y) => ramp[cl(Math.floor(v * ramp.length + (hash2(x, y, 3) - 0.5) * 0.7), 0, ramp.length - 1)];
  const floorY = x => 50 - Math.sin(x / W * 3.1) * 7;
  // walls, roof and floor
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const lv = light(x, y), fy = floorY(x);
    let v;
    if (y < fy) { // back wall: packed earth, darker toward the roof
      v = lv * (0.34 + (y / fy) * 0.3) + (vnoise(x * 0.16, y * 0.22, 5) - 0.5) * 0.2;
      if (vnoise(x * 0.5, y * 0.5, 9) > 0.78) v += 0.07; // small stones in the wall
    } else { // floor: trodden earth, a scatter of old straw
      v = lv * 0.62 + (vnoise(x * 0.12, y * 0.3, 6) - 0.5) * 0.16 + (y - fy < 3 ? -0.1 : 0);
      if (hash2(x >> 1, y, 12) > 0.93) { buf.px(x, y, pick(STRAW, lv * 0.62, x, y)); continue; }
    }
    buf.px(x, y, pick(EARTH, v, x, y));
  }
  // roots hanging from the roof
  for (let i = 0; i < 13; i++) {
    let x = 14 + R() * (W - 24), y = 0; const len = 10 + R() * 30;
    for (let k = 0; k < len; k++) { x += (R() - 0.5) * 1.4; y++; buf.px(x, y, pick(EARTH, light(x, y) * 0.9 + 0.12, x | 0, y)); if (k < len * 0.4) buf.px(x + 1, y, EARTH[1]); }
  }
  // stones bedded in the foot of the wall
  for (const [sx, sy, r] of [[150, 47, 7], [168, 52, 5], [22, 46, 5], [120, 42, 4]]) for (let y = -r; y <= r; y++) for (let x = -r * 1.5; x <= r * 1.5; x++) {
    if ((x / (r * 1.5)) ** 2 + (y / r) ** 2 > 1) continue;
    buf.px(sx + x, sy + y, pick(EARTH, light(sx + x, sy + y) * (0.75 - x / r * 0.12 - y / r * 0.2) + 0.1, (sx + x) | 0, sy + y));
  }
  const strand = (x, y, ang, len, v, ramp = STRAW) => {
    const dx = Math.cos(ang), dy = Math.sin(ang) * 0.55;
    for (let k = -len / 2; k <= len / 2; k++) { const px = Math.round(x + dx * k), py = Math.round(y + dy * k); buf.px(px, py, pick(ramp, v + (k > 0 ? 0.03 : -0.03), px, py)); }
  };
  const nest = (cx, cy, rx, ry, h, messy, tidy) => {
    // its shadow on the floor
    for (let y = -ry - 2; y <= ry + 4; y++) for (let x = -rx - 2; x <= rx + 8; x++) {
      if (((x - 4) / (rx + 5)) ** 2 + ((y - 2) / (ry + 3)) ** 2 < 1 && hash2(cx + x, cy + y, 4) > 0.25) buf.px(cx + x, cy + y, EARTH[1 + (hash2(cx + x, cy + y, 8) > 0.6 ? 1 : 0)]);
    }
    const wob = a => 1 + (messy ? (vnoise(a * 2.2, cx, 3) - 0.5) * 0.3 : (vnoise(a * 3, cx, 3) - 0.5) * 0.06);
    const n = Math.round(rx * (messy ? 5.5 : 7));
    // the far rim, seen from inside
    for (let i = 0; i < n; i++) {
      const a = Math.PI + R() * Math.PI, w = wob(a), x = cx + Math.cos(a) * rx * w, y = cy + Math.sin(a) * ry * w - h;
      strand(x, y - R() * 2.5, a + Math.PI / 2 + (R() - 0.5) * (messy ? 1.6 : 0.7), 4 + R() * 6, light(x, y) * (0.58 + R() * 0.3) + 0.05);
    }
    // the inside of the wall, sloping down into the bed
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = Math.hypot(x / (rx * 0.93), y / (ry * 0.9)); if (d > 1) continue;
      const px = Math.round(cx + x), py = Math.round(cy - h * 0.82 + y);
      buf.px(px, py, pick(STRAW, light(px, py) * (0.2 + cl(x / rx * 0.5 + 0.4) * 0.34) + (hash2(px >> 1, py, 17) > 0.7 ? 0.08 : 0) - (y > 0 ? 0.08 : 0), px, py));
    }
    // the hollow: pressed down, lined with moss and shed fur
    const hx = rx * 0.66, hy = ry * 0.62, oy = cy - h * 0.62;
    for (let y = -hy; y <= hy; y++) for (let x = -hx; x <= hx; x++) {
      const d = Math.hypot(x / hx, y / hy); if (d > 1) continue;
      const px = Math.round(cx + x), py = Math.round(oy + y);
      // the wall away from the light catches it; the near wall is in its own shadow
      // a soft bowl: deepest and darkest under the near wall, lit on the side away from the light
      let v = 0.1 + light(px, py) * (0.3 + cl(x / hx * 0.5 + 0.4) * 0.42) - cl(y / hy) * 0.2 * d - (d > 0.8 ? 0.08 : 0);
      const mossy = vnoise(px * 0.5, py * 0.8, cx) > 0.74;
      buf.px(px, py, pick(mossy ? MOSS : LINING, v + (mossy ? 0.2 : 0) + (hash2(px, py >> 1, 14) > 0.8 ? 0.07 : 0), px, py));
      if (!tidy && hash2(px, py, 21) > 0.95) buf.px(px, py, LINING[6]); // a tuft of shed fur
    }
    // the near wall: layers of hay and sticks, built up from the floor
    for (let k = h + 3; k >= -1; k--) for (let i = 0; i < n * 0.6; i++) {
      const a = R() * Math.PI, w = wob(a) * (1 + (h - k) * 0.012), x = cx + Math.cos(a) * rx * w, y = cy + Math.sin(a) * ry * w - h + k;
      const face = 0.5 + 0.5 * -Math.cos(a), top = k < 2 ? 0.2 : 0; // lit from the left, brightest along the top edge
      const stick = R() < 0.24;
      strand(x, y, a + Math.PI / 2 + (R() - 0.5) * (messy ? 1.4 : 0.6), stick ? 8 + R() * 9 : 3 + R() * 6, light(x, y) * (0.4 + face * 0.36 + top + R() * 0.22) - (k > h ? 0.14 : 0) - (k / h) * 0.1, stick ? EARTH.slice(3) : STRAW);
    }
    // wisps that stick out, and straw kicked across the floor
    for (let i = 0; i < (messy ? 16 : 6); i++) {
      const a = R() * Math.PI * 2, d = 1 + R() * (messy ? 0.5 : 0.18), x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d - (Math.sin(a) < 0 ? h : 0) + (Math.sin(a) > 0 ? 1 : 0);
      strand(x, y, a + (R() - 0.5), 3 + R() * 5, light(x, y) * (0.6 + R() * 0.3));
    }
    if (tidy) for (const [lx, ly] of [[-2, -1], [3, 1]]) { // two dry leaves have drifted in; nobody has moved them
      const px = Math.round(cx + lx), py = Math.round(oy + ly);
      buf.px(px, py, LEAF[2]); buf.px(px + 1, py, LEAF[3]); buf.px(px - 1, py, LEAF[1]); buf.px(px, py - 1, LEAF[2]); buf.px(px + 1, py + 1, LEAF[0]);
    }
  };
  nest(60, 60, 15, 7, 8, false, true); // the one that was not slept in, off on its own at the back
  nest(84, 94, 42, 17, 15, true, false);
  nest(160, 96, 15, 7.5, 8, true, false); // the two that were: pushed up against her side, and each other
  nest(140, 110, 17, 8, 8, true, false);
  // the mouth of the den: day outside, grass against the light
  for (let y = 0; y < H; y++) for (let x = 0; x < 30; x++) {
    const d = Math.hypot((x + 6) / 26, (y - 70) / 46) + (vnoise(x * 0.3, y * 0.2, 31) - 0.5) * 0.22;
    if (d < 1) buf.px(x, y, d < 0.55 ? hex('#fffbe0') : d < 0.8 ? (hash2(x, y, 2) > (d - 0.55) * 4 ? hex('#fffbe0') : hex('#e6f29a')) : (hash2(x, y, 2) > (d - 0.8) * 5 ? hex('#e6f29a') : hex('#9ccc5a')));
  }
  for (let i = 0; i < 16; i++) { const x = R() * 22, hgt = 4 + R() * 12, base = 70 + Math.sqrt(Math.max(0, 1 - ((x + 6) / 26) ** 2)) * 44; for (let k = 0; k < hgt; k++) buf.px(x + k * 0.25, base - k, k > hgt - 3 ? hex('#3a6a26') : hex('#1c3a18')); }
  return buf.toCanvas();
}


const LINES = [
  [1.5, 6.2, 'Winter came early to the mountain, and did not want to leave.'],
  [7, 11.4, 'The snow lay deep on every door.'],
  [12.2, 17.6, 'One by one the sleepers woke, shook off the cold, and climbed toward the lake.'],
  [18.6, 21.8, 'All but one.'],
  [23, 28, 'Then, late, the stream found its voice again.'],
];
const DUR = [31, 22, 10.5, 7.5];
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const ramp = a => a.map(hex);
const SKY = ramp(['#141c44', '#1c2858', '#2a3670', '#40488a', '#5e5a9c', '#8a6ea6', '#b884a4', '#e09a98', '#f4b88e', '#fcd69a', '#fff0c0']);
const FAR = ramp(['#27305e', '#343f74', '#465088', '#5c669c', '#7880b0']), SNOW = ramp(['#7f8fc4', '#a4b4dc', '#c8d6f0', '#e6f0fc', '#ffffff']);
const MID = ramp(['#161f40', '#1d2a50', '#26385e', '#31486a']), NEAR = ramp(['#0c1626', '#101e2e', '#152a36', '#1b3840']), FORE = ramp(['#05090f', '#080e16', '#0b141c']);

function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const wd of text.split(' ')) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = wd; } else line = t; }
  if (line) out.push(line);
  return out;
}

// ----- shot 1: the mountain, in layers that slide past each other
function mountains(W, H) {
  const LW = Math.ceil(W * 1.5), hor = Math.round(H * 0.6);
  const sky = new Buf(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = clamp(y / hor) ** 1.25 * 0.96 - Math.hypot((x / W - 0.7) * 0.6, (y - hor) / H) * 0.1 + 0.08;
    sky.px(x, y, tone(SKY, v, x, y, 0.6));
    if (y < hor * 0.6 && hash2(x, y, 41) > 0.9975) sky.px(x, y, SNOW[3 + (hash2(x, y, 2) > 0.5 ? 1 : 0)]);
  }
  const layer = (ridge, paint, par) => {
    const b = new Buf(LW, H);
    for (let x = 0; x < LW; x++) { const top = Math.round(ridge(x)); for (let y = Math.max(0, top); y < H; y++) b.px(x, y, paint(x, y, y - top, ridge)); }
    return { c: b.toCanvas(), par };
  };
  const px = LW * 0.6; // the peak everyone is walking toward
  const peak = x => hor - H * 0.36 * Math.max(0, 1 - Math.abs(x - px) / (LW * 0.36)) ** 1.25 - H * 0.07 * Math.max(0, 1 - Math.abs(x - LW * 0.2) / (LW * 0.3)) - (fbm(x * 0.05, 3, 7, 3) - 0.5) * 22 - (vnoise(x * 0.3, 1, 8) - 0.5) * 5;
  const L = [
    layer(peak, (x, y, d, r) => {
      const lit = r(x + 2) - r(x - 2) > 0 ? 1 : 0, face = vnoise(x * 0.09 + y * 0.05, y * 0.11, 12) - 0.5; // facets
      const snowline = hor - H * 0.2 + (vnoise(x * 0.07, 2, 9) - 0.5) * 20;
      if (y < snowline + face * 26 || vnoise(x * 0.13, y * 0.2, 10) > 0.66) return tone(SNOW, 0.34 + lit * 0.4 + face * 0.5 - d / 260, x, y, 0.4);
      return tone(FAR, 0.3 + lit * 0.34 + face * 0.4 + clamp((y - hor + 60) / 160) * 0.3, x, y, 0.4);
    }, 0.1),
    layer(x => hor - H * 0.09 - (fbm(x * 0.022, 5, 21, 3) - 0.4) * 58, (x, y, d) => (d < 3 + vnoise(x * 0.2, 4, 22) * 7 && vnoise(x * 0.05, 3, 23) > 0.42) ? tone(SNOW, 0.3 + d * 0.03, x, y, 0.3) : tone(MID, 0.6 - d / 110 + (vnoise(x * 0.1, y * 0.1, 24) - 0.5) * 0.3, x, y, 0.4), 0.26),
    layer(x => hor + H * 0.05 - (fbm(x * 0.03, 9, 31, 2) - 0.45) * 44 - Math.abs(((x * 0.35) % 3) - 1.5) * 2.6 - (hash2(x >> 2, 1, 32) > 0.6 ? 4 : 0), (x, y, d) => (d > 4 && d < 12 && vnoise(x * 0.1, y * 0.12, 33) > 0.6) ? tone(SNOW, 0.12, x, y, 0.3) : tone(NEAR, 0.62 - d / 90 + (hash2(x >> 1, y >> 1, 34) - 0.5) * 0.22, x, y, 0.3), 0.5),
  ];
  // foreground: pines, close, heavy with snow
  const fg = new Buf(LW, H);
  for (let i = 0; i < 9; i++) {
    const cx = Math.round((i + 0.2 + hash2(i, 1, 51) * 0.6) * LW / 9), th = H * (0.22 + hash2(i, 2, 51) * 0.2), base = H + 6, hw = th * 0.2;
    if (i % 3 === 1) continue;
    for (let y = 0; y < th; y++) {
      const u = y / th, tier = (u * 7) % 1, w2 = Math.round(hw * (0.12 + u * 0.9) * (0.62 + tier * 0.5));
      for (let x = -w2; x <= w2; x++) {
        const snow = tier < 0.24 && Math.abs(x) < w2 - 1 && hash2(cx + x, y, 52) > 0.25;
        fg.px(cx + x, base - th + y, snow ? SNOW[1 + (x < 0 ? 1 : 0)] : FORE[(hash2(cx + x, y, 53) * 3) | 0]);
      }
    }
  }
  for (let x = 0; x < LW; x++) { const top = H - 10 - vnoise(x * 0.05, 2, 54) * 12; for (let y = Math.round(top); y < H; y++) fg.px(x, y, y - top < 4 ? SNOW[1 + (hash2(x, y, 55) > 0.5 ? 1 : 0)] : FORE[1]); }
  L.push({ c: fg.toCanvas(), par: 1 });
  return { sky: sky.toCanvas(), L, LW, hor };
}

// ----- shot 2: the den from outside. Painted once; the living parts are drawn over it.
function denShot(W, H, w) {
  const S = w.S, P = w.P, R = rng(404), gy = Math.round(H * 0.6), dx = Math.round(W * 0.34);
  const b = new Buf(W, H), G = P.grass, n = G.length;
  const MIST = ramp(['#9cc8d8', '#b8dce0', '#d2ecde', '#eaf6d4', '#fff8cc', '#fffbe6']);
  // morning sky, and the same peak far off
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.px(x, y, tone(MIST, 0.25 + (y / gy) * 0.7 - Math.hypot(x / W - 0.85, y / H - 0.1) * 0.12, x, y, 0.5));
  for (let x = 0; x < W; x++) {
    const top = gy - H * 0.42 * Math.max(0, 1 - Math.abs(x - W * 0.74) / (W * 0.5)) ** 1.2 - (fbm(x * 0.06, 2, 61, 3) - 0.5) * 14 - 30;
    for (let y = Math.round(top); y < gy; y++) b.px(x, y, (y - top < 24 + vnoise(x * 0.1, 1, 62) * 18) ? tone(ramp(['#c8d8ee', '#e0ecf8', '#f6fbff']), 0.5 + (vnoise(x * 0.15, y * 0.15, 63) - 0.5), x, y, 0.5) : tone(ramp(['#8aa8c8', '#a2bcd4', '#b8d0dc']), 0.5 + (vnoise(x * 0.1, y * 0.1, 64) - 0.5) * 0.8, x, y, 0.5));
  }
  const bg = b.toCanvas(), c = bg.getContext('2d');
  // forest behind, paler with distance
  const oak = [0, 1, 2].map(() => SP.genOak(R, S, P, { R: 20 + R() * 12, th: 30 + R() * 22, tw: 6 + R() * 3 })), pine = [0, 1, 2].map(() => SP.genPine(R, S, P, { h: 70 + R() * 50, w: 16 + R() * 8, tw: 5 }));
  const birch = SP.genOak(R, S, P, { R: 18, th: 54, tw: 4, n: 8, trunk: P.birch, birch: true, leaf: P.leaves[P.leaves.length - 1] });
  const stamp = (s, x, y) => { c.drawImage(s.trunk, Math.round(x - s.ax), Math.round(y - s.ay)); for (const l of s.layers) c.drawImage(l.f[0], Math.round(x - s.ax), Math.round(y - s.ay)); };
  [[0.62, gy - 26, 16], [0.36, gy - 12, 12]].forEach(([mist, y0, cnt]) => {
    for (let i = 0; i < cnt; i++) stamp(R() < 0.55 ? pine[(R() * 3) | 0] : oak[(R() * 3) | 0], (i + R()) * W / cnt, y0 + R() * 8);
    c.globalAlpha = mist; c.fillStyle = '#e4f4dc'; c.fillRect(0, 0, W, y0 + 10); c.globalAlpha = 1;
  });
  // the bank the den is dug into, and the ground in front of it
  const hill = x => gy - 8 - H * 0.17 * Math.exp(-(((x - dx + 14) / (W * 0.34)) ** 2)) - (vnoise(x * 0.06, 3, 71) - 0.5) * 8;
  const snowR = ramp(['#9fb4d8', '#c4d4ec', '#e2ecfa', '#ffffff']);
  const g2 = new Buf(W, H), pathD = (x, y) => { const u = (y - gy) / (H - gy), cx2 = dx + 16 + u * W * 0.2 + Math.sin(u * 5) * 9; return Math.abs(x - cx2) - (7 + u * 12); };
  const brook = (x, y) => { const u = (y - gy - 4) / (H - gy), cx2 = dx + W * 0.34 + Math.sin(u * 7 + 1) * 13 + u * W * 0.12; return u < 0 ? 99 : Math.abs(x - cx2) - (1.2 + u * 7); };
  for (let x = 0; x < W; x++) for (let y = Math.round(hill(x)); y < H; y++) {
    const d = y - hill(x), lt = 0.52 + (fbm(x * 0.03, y * 0.05, 72, 2) - 0.5) * 0.5 - (x < dx - 30 ? 0.12 : 0) + (y > gy ? (y - gy) / (H - gy) * 0.1 : 0);
    let col;
    const snow = (d < 7 + vnoise(x * 0.09, 2, 73) * 10 && vnoise(x * 0.05, 5, 74) > 0.36 && y < gy - 6) || (y > gy + 4 && vnoise(x * 0.045, y * 0.09, 75) > 0.72 && x < dx - 4);
    const bd = brook(x, y);
    if (bd < 0) col = tone(P.water, 0.62 + bd * 0.06 + (vnoise(x * 0.3, y * 0.6, 76) - 0.5) * 0.3, x, y, 0.4);
    else if (bd < 2) col = P.dirt[1];
    else if (snow) col = tone(snowR, 0.62 + (vnoise(x * 0.12, y * 0.2, 77) - 0.5) * 0.7 - (x < dx ? 0.12 : 0), x, y, 0.4);
    else if (y > gy - 2 && pathD(x, y) < 0) col = tone(P.dirt, 0.5 + lt * 0.3 + (hash2(x >> 1, y, 78) - 0.5) * 0.12, x, y, 0.4);
    else { col = tone(G, lt + (hash2(x, y >> 1, 79) - 0.5) * 0.12 + (hash2(x, y >> 2, 80) < 0.07 ? 0.13 : 0), x, y, 0.4); if (lt > 0.5 && hash2(x, y, 81) < 0.012 && y > gy - 20) col = P.flowers[(hash2(x, y, 82) * P.flowers.length) | 0]; }
    g2.px(x, y, col);
  }
  c.drawImage(g2.toCanvas(), 0, 0);
  // the den: a mossy boulder under the roots of an old oak
  const giant = SP.genOak(R, S, P, { R: Math.min(64, W * 0.3), th: 76, tw: 18, n: 20 }), den = SP.genDen(R, S, P, { r: Math.min(60, W * 0.3) });
  c.drawImage(den.f[0], dx - den.ax, gy + 6 - den.ay);
  const mw = Math.round(den.w * 0.17), mh = Math.round(den.h * 0.56), mx = dx + 3, my = gy + 4; // a mouth big enough for her
  for (let j = 0; j < mh; j++) { const hw = Math.round(mw * Math.sqrt(1 - (j / mh) ** 2)); c.fillStyle = '#1b222c'; c.fillRect(mx - hw - 1, my - j, hw * 2 + 2, 1); c.fillStyle = j < 2 ? '#10141a' : '#06080b'; c.fillRect(mx - hw, my - j, hw * 2, 1); }
  for (let i = 0; i < 9; i++) { // roots hanging over the mouth, and the last of the ice
    let x = mx - mw + i * (mw * 2 / 8) + (R() - 0.5) * 3, y = my - mh * (0.72 + 0.28 * Math.sin(i / 8 * Math.PI)) - 3; const len = 5 + R() * 13, ice = i % 3 === 1;
    for (let k = 0; k < len; k++) { x += (R() - 0.5) * 0.9; c.fillStyle = ice ? (k < len - 2 ? '#cfe6ff' : '#ffffff') : (k % 3 ? '#5a3a22' : '#7a5230'); c.fillRect(Math.round(x), Math.round(y + k), 1, 1); }
  }
  // small things in front: tufts, flowers, a few rocks; crocuses at the edge of the snow
  const tufts = [0, 1, 2, 3, 4].map(i => SP.genTuft(R, S, P, { h: 4 + i * 2, base: clamp(n - 4, 0, n - 3) }));
  const flowers = []; for (const col of P.flowers) flowers.push(SP.genFlower(R, S, P, { h: 4 + ((R() * 5) | 0), col, base: n - 5 }));
  const rocks = [0, 1, 2].map(i => SP.genRock(R, S, P, { r: 4 + i * 3, moss: true })), bush = [0, 1].map(() => SP.genBush(R, S, P, { r: 9 + R() * 6 }));
  const items = [];
  for (let i = 0; i < Math.round(W * (H - gy) / 46); i++) {
    const x = R() * W, y = gy - 4 + R() * (H - gy + 6); if (pathD(x, y) < 3 || brook(x, y) < 3) continue; if (Math.abs(x - mx) < mw + 4 && y < gy + 12) continue;
    const r = R(); items.push([r < 0.5 ? tufts[(R() * 5) | 0] : r < 0.965 ? flowers[(R() * flowers.length) | 0] : r < 0.988 ? rocks[(R() * 3) | 0] : bush[(R() * 2) | 0], x, y]);
  }
  items.sort((a, bb) => a[2] - bb[2]);
  for (const [s, x, y] of items) c.drawImage(s.f[Math.min(2, s.f.length - 1)], Math.round(x - s.ax), Math.round(y - s.ay));
  return { bg, gy, dx, mx, my, mw, mh, giant, birch, pine: pine[0], brook, hill };
}

function big(kind, k, S) {
  if (kind === 'bear') setBear('level', 'lumber');
  const C = new Creature(kind, Object.assign({}, S, { ysc: 0.3 }));
  C.look = Object.assign({}, C.look, { scale: (C.look.scale || 1) * k });
  C.w = Math.ceil(60 * k); C.h = Math.ceil(52 * k); C.ax = Math.round(30 * k); C.ay = Math.round(41 * k);
  return C;
}

export function install(G, opts) {
  if (!opts || !opts.intro) return;
  const w = G.world, b = w.bear, I = { t: 0, shot: 0, st: 0, done: false, W: 0, H: 0, cue: {}, tap: 0 };
  const hud = document.getElementById('hud'), hint = document.getElementById('hint');
  let comp, cx2, M, Dn, beds, actors;
  b.lock = true; G.intro = true; if (G.audio) G.audio.quiet = 1;
  if (hud) hud.style.visibility = 'hidden'; if (hint) hint.style.visibility = 'hidden';
  const build = (W, H) => {
    I.W = W; I.H = H; comp = makeCanvas(W, H); cx2 = comp.getContext('2d'); cx2.imageSmoothingEnabled = false;
    M = mountains(W, H); Dn = denShot(W, H, w); beds = beds || card();
    const k = clamp(Math.min(W, H) / 130, 1.2, 2.2);
    actors = actors || { mom: big('bear', k, w.S), c0: big('cub0', k, w.S), c1: big('cub1', k, w.S), k };
  };
  const cue = (name, fn) => { if (!I.cue[name]) { I.cue[name] = 1; fn(); } };
  const next = () => { I.shot++; I.st = 0; if (I.shot >= DUR.length) finish(); };
  const finish = () => {
    if (I.done) return; I.done = true; b.lock = false; G.intro = false; if (G.audio) G.audio.quiet = 0;
    if (hud) hud.style.visibility = ''; if (hint) { hint.style.visibility = ''; hint.style.opacity = 1; setTimeout(() => { hint.style.opacity = 0; }, 5000); }
  };
  const text = (ctx, str, a, W, y, size = 9) => {
    if (a <= 0) return; ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const lines = wrap(ctx, str, Math.min(W - 26, 230));
    if (size > 7) { const bh = lines.length * (size + 3) + 12; for (let j = 0; j < bh; j++) { ctx.globalAlpha = a * 0.5 * Math.sin(j / bh * Math.PI); ctx.fillStyle = '#060a14'; ctx.fillRect(0, Math.round(y - 6 + j), W + 1, 1); } }
    lines.forEach((l, i) => { const ty = Math.round(y + i * (size + 3)), tx = Math.round(W / 2); ctx.globalAlpha = a * 0.75; ctx.fillStyle = '#0a1020'; ctx.fillText(l, tx + 1, ty + 1); ctx.globalAlpha = a; ctx.fillStyle = '#fff6dc'; ctx.fillText(l, tx, ty); });
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  };
  // where each bear is, t seconds into the den shot
  const stage = (t, back) => {
    const { mx, my, gy } = Dn, k = actors.k, out = [], W = I.W;
    const walk = (t0, dur, ax, ay, bx, by) => { const u = clamp((t - t0) / dur); return [ax + (bx - ax) * ease(u), ay + (by - ay) * ease(u), u]; };
    { // Bramble: out first, at a run, and straight onto his face
      const [x, y, u] = walk(3, 1.5, mx, my + 2, mx + 44 * k, gy + 20 * k), on = t > 3;
      let pose = u < 1 ? 'walk' : t < 5.3 ? 'lie' : t > 12.5 && t < 14 ? 'stand' : t >= 14 && t < 15.2 ? 'lie' : 'sit', xx = x, yy = y;
      if (back > 0) { const v = clamp((back - 2.6) / 3); xx = x + v * W * 0.7; pose = back > 2.6 ? 'walk' : pose; }
      if (on) out.push({ C: actors.c0, x: xx, y: yy, dir: 0, pose, ph: t * 2.6, a: clamp((t - 3) / 0.35), hop: pose === 'walk' ? Math.abs(Math.sin(t * 9)) * 2 : 0 });
    }
    { // Moss: to the edge, a long look, then out
      const a = walk(6, 1.2, mx, my + 2, mx + 9 * k, my + 5 * k), c = walk(9, 2.2, mx + 9 * k, my + 5 * k, mx + 30 * k, gy + 27 * k), go = t > 9;
      let x = go ? c[0] : a[0], y = go ? c[1] : a[1], pose = (go ? c[2] : a[2]) < 1 ? 'walk' : go ? 'sit' : 'idle';
      if (back > 0) { const v = clamp((back - 3) / 3); x += v * W * 0.7; if (back > 3) pose = 'walk'; }
      if (t > 6) out.push({ C: actors.c1, x, y, dir: 0, pose, ph: t * 1.8, a: clamp((t - 6) / 0.5), hop: 0 });
    }
    { // the mother: slowly, filling the door
      const [x0, y0, u] = walk(10.5, 4, mx - 4, my + 3, mx + 20 * k, gy + 10 * k);
      let x = x0, y = y0, pose = u < 1 ? 'walk' : 'idle', dir = back === 0 && t > 16.6 ? 7 : 0; // she looks back
      if (back > 0) { dir = back < 1.6 ? 7 : 0; const v = clamp((back - 2.2) / 4.5); x += v * W * 0.7; if (back > 2.2) pose = 'walk'; }
      if (t > 10.5) out.push({ C: actors.mom, x, y, dir, pose, ph: t * 0.9, a: clamp((t - 10.5) / 0.9), hop: 0, mom: true });
    }
    return out.sort((p, q) => p.y - q.y);
  };
  const drawDen = (t, back) => {
    const W = I.W, H = I.H, c = cx2, { gy, dx, mx, my, mw, mh } = Dn;
    c.globalAlpha = 1; c.drawImage(Dn.bg, 0, 0);
    w.drawTree(c, Dn.giant, dx - Math.round(W * 0.16), gy - 14, 100, 100, 1, 1);
    w.drawTree(c, Dn.birch, Math.round(W * 0.86), gy + 8, 600, 300, 2, 1);
    w.drawTree(c, Dn.pine, Math.round(W * 0.06), gy + 16, 900, 200, 3, 1);
    // meltwater: drips from the ice, light on the brook
    c.fillStyle = '#dff0ff';
    for (let i = 0; i < 4; i++) { const ph = (t * (0.5 + i * 0.13) + i * 0.37) % 1, x = mx - mw + 3 + i * (mw * 2 - 6) / 3; if (ph < 0.5) c.fillRect(Math.round(x), Math.round(my - mh * 0.7 + ph * mh * 1.5), 1, 2); }
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) { const y = gy + 6 + hash2(i, 1, 91) * (H - gy - 8), xx = Math.round(W * 0.2 + hash2(i, 2, 91) * W * 0.8); if (Dn.brook(xx, y) < -0.5 && Math.sin(t * 3 + i * 1.7) > 0.55) c.fillRect(xx, Math.round(y), 2, 1); }
    for (const a of stage(t, back)) {
      const fr = a.pose === 'walk' ? Math.floor((a.ph % 1) * a.C.frames) : Math.floor(((t * 0.3) % 1) * a.C.frames), spr = a.C.sprite(a.dir, a.pose, fr, a.mom && (t % 4.3) < 0.14);
      const sx = Math.round(a.x), sy = Math.round(a.y - a.hop);
      c.globalAlpha = 0.22 * a.a; c.fillStyle = '#000'; const sr = a.mom ? 14 * actors.k : 6 * actors.k; for (let j = -2; j <= 2; j++) { const hw = Math.round(sr * Math.sqrt(1 - (j / 2.6) ** 2)); c.fillRect(Math.round(a.x) - hw, Math.round(a.y) + j, hw * 2, 1); }
      c.globalAlpha = a.a; c.drawImage(spr, sx - a.C.ax, sy - a.C.ay);
      if (a.mom && a.pose === 'idle' && (t % 3.4) < 0.9) { // her breath in the cold
        const u = (t % 3.4) / 0.9, hx = sx + (a.dir === 0 ? 1 : -1) * 22 * actors.k, hy = sy - 16 * actors.k; c.globalAlpha = (1 - u) * 0.6; c.fillStyle = '#ffffff';
        for (let i = 0; i < 5; i++) c.fillRect(Math.round(hx + (a.dir === 0 ? 1 : -1) * u * 9 + hash2(i, 3, 5) * 5), Math.round(hy - u * 5 + hash2(i, 4, 5) * 4), 2, 1);
      }
    }
    c.globalAlpha = 1;
    // morning light through the trees, and things drifting in it
    c.globalCompositeOperation = 'lighter'; c.fillStyle = '#fff6c0';
    for (let i = 0; i < 3; i++) { c.globalAlpha = 0.05 + 0.03 * Math.sin(t * 0.5 + i * 2); const x0 = W * (0.3 + i * 0.26); for (let y = 0; y < H; y += 2) c.fillRect(Math.round(x0 - y * 0.5), y, 12 + i * 7, 2); }
    c.globalAlpha = 0.6; for (let i = 0; i < 16; i++) { const x = (hash2(i, 5, 7) * W + t * (3 + i % 4)) % W, y = gy - 60 + hash2(i, 6, 7) * 110 + Math.sin(t * 0.7 + i) * 5; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    for (let i = 0; i < 2; i++) { const x = W * (0.6 + i * 0.16) + Math.sin(t * 0.8 + i * 3) * 16, y = gy + 10 + i * 12 + Math.cos(t * 0.6 + i) * 8 - 8; c.fillStyle = i ? '#ffd23a' : '#ffffff'; if (Math.sin(t * 22 + i) > 0) { c.fillRect(Math.round(x) - 1, Math.round(y), 1, 2); c.fillRect(Math.round(x) + 1, Math.round(y), 1, 2); } else c.fillRect(Math.round(x), Math.round(y), 1, 2); }
  };
  // draw the composed frame, pushed in by s around (fx, fy)
  const blit = (ctx, src, s, fx, fy, W, H) => {
    const sw = src.width / s, sh = src.height / s, sx = clamp(fx - sw / 2, 0, src.width - sw), sy = clamp(fy - sh / 2, 0, src.height - sh);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
  };
  w.ext.push({
    tap() { if (I.done) return false; if (I.st > 0.8 && w.t - I.tap > 0.5) { I.tap = w.t; next(); } return true; },
    update(dt) {
      if (I.done) return; I.t += dt; I.st += dt;
      if (I.st > DUR[I.shot]) next();
    },
    overlay(ctx, v) {
      if (I.done) return;
      const { W, H } = v, t = I.st; if (W !== I.W || H !== I.H) build(W, H);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (I.shot === 0) {
        cue('winter', () => G.music && G.music('winter')); if (t > 22.5) cue('thaw', () => G.music('thaw'));
        const c = cx2, p = ease(t / DUR[0]), warm = ease((t - 16) / 12);
        c.globalAlpha = 1; c.drawImage(M.sky, 0, 0);
        M.L.forEach((l, i) => c.drawImage(l.c, Math.round(-p * l.par * (M.LW - W)), Math.round((1 - p) * (i + 1) * 7 - 4)));
        c.fillStyle = '#ffffff'; // the last snow of the year, thinning out
        for (let i = 0; i < 70; i++) { const life = 1 - warm * (0.4 + hash2(i, 9, 3) * 0.9); if (life <= 0) continue; const x = (hash2(i, 1, 3) * W * 1.3 + t * (4 + i % 5) + Math.sin(t + i) * 6) % (W + 8) - 4, y = (hash2(i, 2, 3) * H + t * (11 + (i % 7) * 3)) % H; c.globalAlpha = 0.75 * life; c.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, 1); }
        c.globalCompositeOperation = 'soft-light'; c.globalAlpha = warm * 0.5; c.fillStyle = '#ffc890'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        const z = ease((t - 27.6) / 3.4);
        blit(ctx, comp, 1 + z * 2.2, W * 0.34, H * 0.66, W, H);
        for (const [a, bb, s] of LINES) text(ctx, s, Math.min(clamp((t - a) / 1.1), clamp((bb - t) / 1)), W, H * 0.74);
        if (I.t < 5) text(ctx, 'tap to skip', clamp(I.t - 1.5) * clamp(5 - I.t) * 0.5, W, H - 14, 7);
        ctx.globalAlpha = z; ctx.fillStyle = '#fff4d8'; ctx.fillRect(0, 0, W + 1, H + 1); ctx.globalAlpha = 1;
      } else if (I.shot === 1) {
        if (G.audio) G.audio.quiet = 0;
        if (t > 2.4) cue('emerge', () => G.music('emerge')); if (t > 3) cue('sq1', () => G.sfx('squeak')); if (t > 4.5) cue('th', () => G.sfx('thump')); if (t > 6.2) cue('sq2', () => G.sfx('squeak', { vol: 0.6 })); if (t > 14.6) cue('huff', () => G.sfx('huff'));
        drawDen(t, 0);
        const z = ease((t - 17.2) / 4.4), m = stage(t, 0).find(a => a.mom) || { x: Dn.mx, y: Dn.gy };
        blit(ctx, comp, 1 + z * 1.5, m.x - 6, m.y - 18 * actors.k, W, H);
        text(ctx, 'And under the hill, something stirred.', Math.min(clamp((t - 0.6) / 1), clamp((3.6 - t) / 0.8)), W, H * 0.8);
        const fi = 1 - clamp(t / 1.6); if (fi > 0) { ctx.globalAlpha = fi; ctx.fillStyle = '#fff4d8'; ctx.fillRect(0, 0, W + 1, H + 1); }
        const fl = clamp((t - DUR[1] + 0.22) / 0.22); if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W + 1, H + 1); }
        ctx.globalAlpha = 1;
      } else if (I.shot === 2) {
        if (G.audio) G.audio.quiet = 1; cue('beds', () => G.music('beds'));
        ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1);
        // all four beds first; then, slowly, in toward the one nobody slept in
        const e = ease((t - 2.5) / 7), ch0 = Math.min(H, W * beds.height / beds.width), ch = Math.round(ch0 + (Math.min(H, Math.max(ch0, H * 0.56)) - ch0) * e), cw = W, ox = 0, oy = Math.round((H - ch) / 2);
        const sh = beds.height / (1 + e * 0.18), sw = Math.min(beds.width, sh * W / ch), fx = 92 - e * 22, fy = 66 - e * 2;
        ctx.drawImage(beds, clamp(fx - sw / 2, 0, beds.width - sw), clamp(fy - sh / 2, 0, beds.height - sh), sw, sh, ox, oy, cw, ch);
        ctx.fillStyle = '#fff2c0'; for (let i = 0; i < 14; i++) { const px = ox + ((hash2(i, 1, 3) * cw * 0.6 + t * (2 + i % 3)) % (cw * 0.6)), py = oy + ch * (0.25 + hash2(i, 2, 3) * 0.5) + Math.sin(t + i) * 2; ctx.globalAlpha = 0.45; ctx.fillRect(Math.round(px), Math.round(py), 1, 1); }
        const fl = 1 - clamp(t / 0.5); if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W + 1, H + 1); }
        const fo = clamp((t - DUR[2] + 1.2) / 1.2); if (fo > 0) { ctx.globalAlpha = fo; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
        ctx.globalAlpha = 1;
      } else {
        if (G.audio) G.audio.quiet = 0;
        if (t > 0.9) cue('sq3', () => G.sfx('squeak')); if (t > 1.6) cue('begin', () => G.music('begin'));
        drawDen(22, t);
        const m = stage(22, 0).find(a => a.mom), z = 1 - ease(t / 2.4);
        const out = ease((t - 4.6) / 2.8);
        ctx.globalAlpha = 1 - out; blit(ctx, comp, 1 + z * 1.5, m.x - 6, m.y - 18 * actors.k, W, H);
        const fi = 1 - clamp(t / 1.2); if (fi > 0) { ctx.globalAlpha = fi; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
        ctx.globalAlpha = 1;
      }
    },
  });
}
