// The opening. Three shots: the mountain at the end of a long winter; the beds inside the den,
// closing on the one nobody slept in; and the mother's face as she looks back. Then black, and day one.
import { Buf, rng, hash2, vnoise, fbm, makeCanvas, clamp, tone } from './util.js';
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
const DUR = [31, 11.5, 8.5];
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
  let comp, cx2, M, beds, face;
  b.lock = true; G.intro = true; if (G.audio) G.audio.quiet = 1;
  if (hud) hud.style.visibility = 'hidden'; if (hint) hint.style.visibility = 'hidden';
  const build = (W, H) => {
    I.W = W; I.H = H; comp = makeCanvas(W, H); cx2 = comp.getContext('2d'); cx2.imageSmoothingEnabled = false;
    M = mountains(W, H); beds = beds || card();
    const fk = clamp(Math.min(W, H * 0.8) / 15, 6, 16); face = face || big('bear', fk / 3, w.S); face.k = fk; // drawn at 3x so the close-up keeps its pixels
  };
  const cue = (name, fn) => { if (!I.cue[name]) { I.cue[name] = 1; fn(); } };
  const next = () => { I.shot++; I.st = 0; if (I.shot >= DUR.length) finish(); };
  const finish = () => {
    if (I.done) return; I.done = true; I.fade = 1.6; b.lock = false; G.intro = false; if (G.audio) G.audio.quiet = 0;
    if (hud) hud.style.visibility = ''; if (hint) { hint.style.visibility = ''; hint.style.opacity = 1; setTimeout(() => { hint.style.opacity = 0; }, 5000); }
  };
  const text = (ctx, str, a, W, y, size = 9) => {
    if (a <= 0) return; ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const lines = wrap(ctx, str, Math.min(W - 26, 230));
    if (size > 7) { const bh = lines.length * (size + 3) + 12; for (let j = 0; j < bh; j++) { ctx.globalAlpha = a * 0.5 * Math.sin(j / bh * Math.PI); ctx.fillStyle = '#060a14'; ctx.fillRect(0, Math.round(y - 6 + j), W + 1, 1); } }
    lines.forEach((l, i) => { const ty = Math.round(y + i * (size + 3)), tx = Math.round(W / 2); ctx.globalAlpha = a * 0.75; ctx.fillStyle = '#0a1020'; ctx.fillText(l, tx + 1, ty + 1); ctx.globalAlpha = a; ctx.fillStyle = '#fff6dc'; ctx.fillText(l, tx, ty); });
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  };
  // draw the composed frame, pushed in by s around (fx, fy)
  const blit = (ctx, src, s, fx, fy, W, H) => {
    const sw = src.width / s, sh = src.height / s, sx = clamp(fx - sw / 2, 0, src.width - sw), sy = clamp(fy - sh / 2, 0, src.height - sh);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
  };
  w.ext.push({
    tap() { if (I.done) return false; if (I.st > 0.8 && w.t - I.tap > 0.5) { I.tap = w.t; next(); } return true; },
    update(dt) {
      if (I.done) { if (I.fade > 0) I.fade -= dt; return; } I.t += dt; I.st += dt;
      if (I.st > DUR[I.shot]) next();
    },
    overlay(ctx, v) {
      if (I.done) { if (I.fade > 0) { ctx.globalAlpha = clamp(I.fade / 1.6); ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, v.W + 1, v.H + 1); ctx.globalAlpha = 1; } return; }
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
        if (G.audio) G.audio.quiet = 1; cue('beds', () => G.music('beds'));
        ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1);
        // all four beds first; then, slowly, in toward the one nobody slept in
        const e = ease((t - 2.2) / 7.4), ch0 = Math.min(H, W * beds.height / beds.width), ch = Math.round(ch0 + (Math.min(H, Math.max(ch0, H * 0.56)) - ch0) * e), cw = W, ox = 0, oy = Math.round((H - ch) / 2);
        const sh = beds.height / (1 + e * 1.25), sw = Math.min(beds.width, sh * W / ch), fx = 92 - e * 33, fy = 66 - e * 13;
        ctx.drawImage(beds, clamp(fx - sw / 2, 0, beds.width - sw), clamp(fy - sh / 2, 0, beds.height - sh), sw, sh, ox, oy, cw, ch);
        ctx.fillStyle = '#fff2c0'; for (let i = 0; i < 14; i++) { const px = ox + ((hash2(i, 1, 3) * cw * 0.6 + t * (2 + i % 3)) % (cw * 0.6)), py = oy + ch * (0.25 + hash2(i, 2, 3) * 0.5) + Math.sin(t + i) * 2; ctx.globalAlpha = 0.45; ctx.fillRect(Math.round(px), Math.round(py), 1, 1); }
        const fl = 1 - clamp(t / 1.6); if (fl > 0) { ctx.globalAlpha = fl; ctx.fillStyle = '#fff4d8'; ctx.fillRect(0, 0, W + 1, H + 1); }
        const fo = clamp((t - DUR[1] + 0.9) / 0.9); if (fo > 0) { ctx.globalAlpha = fo; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
        ctx.globalAlpha = 1;
      } else {
        // close on her, looking back into the dark. Nothing is said.
        const k = face.k, c = ctx, dip = ease((t - 2.4) / 4) * k * 0.7, turn = false;
        if (t > 7.6) cue('theme', () => G.music('begin'));
        for (let y = 0; y < H; y += 2) { const g = y / H; c.fillStyle = `rgb(${Math.round(26 + g * 16)},${Math.round(17 + g * 12)},${Math.round(13 + g * 6)})`; c.fillRect(0, y, W + 1, 2); }
        c.globalCompositeOperation = 'lighter'; // daylight from the mouth of the den, behind her
        for (let i = 0; i < 22; i++) { c.globalAlpha = 0.013; c.fillStyle = '#ffe9a8'; const r = (0.12 + i * 0.035) * Math.max(W, H); for (let y = -r; y < r; y += 2) { const hw = Math.sqrt(r * r - y * y) * 0.8; c.fillRect(Math.round(W * 1.04 - hw), Math.round(H * 0.4 + y), Math.round(hw * 2), 2); } }
        c.globalAlpha = 0.5; c.fillStyle = '#fff2c0'; for (let i = 0; i < 18; i++) c.fillRect(Math.round((hash2(i, 1, 3) * W + t * (2 + i % 3)) % W), Math.round(H * (0.15 + hash2(i, 2, 3) * 0.6) + Math.sin(t * 0.8 + i) * 3), 1, 1);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        const blink = t > 2.6; // her eyes close, and stay closed // one blink, then a long one
        const spr = face.sprite(turn ? 0 : 7, 'idle', Math.floor(((t * 0.22) % 1) * face.frames), blink);
        const hx = -10.2, px = Math.round(W / 2 - hx * k - face.ax * 3 - ease(t / 6.5) * k * 0.8), py = Math.round(H * 0.46 + 11.5 * k - face.ay * 3 + dip);
        c.drawImage(spr, px, py, spr.width * 3, spr.height * 3);
        c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.25; c.fillStyle = '#ffd9a0'; c.fillRect(0, 0, W + 1, H + 1); c.globalCompositeOperation = 'source-over';
        const fi = 1 - clamp(t / 1.1); if (fi > 0) { c.globalAlpha = fi; c.fillStyle = '#060405'; c.fillRect(0, 0, W + 1, H + 1); }
        const fl = clamp((t - DUR[2] + 0.18) / 0.18); if (fl > 0) { c.globalAlpha = fl; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W + 1, H + 1); } // the flash
        c.globalAlpha = 1;
      }
    },
  });
}
