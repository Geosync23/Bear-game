// The den: the one look back before the game begins. A still card, no words.
import { Buf, rng, hash2, vnoise } from './util.js';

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

export function install(G, opts) {
  if (!opts || !opts.intro) return;
  const w = G.world, b = w.bear, img = card(), I = { t: 0, done: false };
  b.lock = true;
  w.ext.push({
    tap() { if (I.done) return false; if (I.t > 1.5 && I.t < 8.5) I.t = 8.5; return true; },
    update(dt) { if (I.done) return; I.t += dt; if (I.t > 10.5) { I.done = true; b.lock = false; } },
    overlay(ctx, v) {
      if (I.done) return;
      const { W, H } = v, a = I.t < 8.5 ? 1 : Math.max(0, 1 - (I.t - 8.5) / 2);
      ctx.globalAlpha = a; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1);
      const k = Math.max(1, Math.floor(Math.min((W - 8) / img.width, (H - 20) / img.height))), cw = img.width * k, ch = img.height * k;
      const x = Math.round((W - cw) / 2), y = Math.round((H - ch) / 2 - 6);
      ctx.globalAlpha = a * Math.min(1, I.t / 1.5);
      ctx.drawImage(img, x, y, cw, ch);
      ctx.fillStyle = '#fff2c0'; // dust in the light
      for (let i = 0; i < 14; i++) { const px = x + ((hash2(i, 1, 3) * cw * 0.5 + I.t * (2 + i % 3)) % (cw * 0.5)), py = y + ch * (0.3 + hash2(i, 2, 3) * 0.4) + Math.sin(I.t + i) * 2; ctx.globalAlpha = a * 0.5 * Math.min(1, I.t / 2); ctx.fillRect(Math.round(px), Math.round(py), 1, 1); }
      ctx.globalAlpha = 1;
    },
  });
}
