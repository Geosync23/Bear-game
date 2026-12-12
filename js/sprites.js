// Procedural pixel-art flora and props. Every generator takes a seeded rng `R`,
// a style `S` (light direction, texture options) and a palette `P` of packed ramps.
import { Buf, hash2, vnoise, clamp, tone } from './util.js';

const pick = (R, a) => a[(R() * a.length) | 0];

// one leafy clump, shaded as a lit ball with clumped leaf texture
function blob(buf, cx, cy, r, rampL, S, P, seed, fr, gcy, gr) {
  const L = S.light, n = rampL.length;
  const x0 = Math.floor(cx - r - 3), x1 = Math.ceil(cx + r + 3);
  const y0 = Math.floor(cy - r - 3), y1 = Math.ceil(cy + r + 3);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x - cx) / r, dy = (y - cy) / r;
    const d2 = dx * dx + dy * dy;
    if (d2 > 2) continue;
    const d = Math.sqrt(d2);
    const e = (vnoise(x * 0.5, y * 0.5, seed) - 0.5) * 0.6 + (hash2(x >> 1, y >> 1, seed + 3) - 0.5) * 0.18;
    if (d + e > 1) continue;
    const nz = Math.sqrt(Math.max(0, 1 - d2));
    const l = dx * L[0] + dy * L[1] + nz * 0.5;
    let v = 0.3 + 0.3 * l + (gcy - y) / gr * 0.12;
    const cl = vnoise((x + fr) * 0.42, y * 0.5, seed + 11) * 0.75 + hash2((x + fr) >> 1, y >> 1, seed + 12) * 0.25;
    v += (cl - 0.5) * S.speckle * 1.5;
    if (dy > 0.25 && d + e > 0.7) v -= 0.34;
    let c;
    if (S.flat) {
      c = rampL[clamp(Math.round(v * (n - 1) * 0.5) * 2, 0, n - 1) | 0];
    } else {
      let i = clamp(Math.floor(v * n), 0, n - 1);
      if (v > 0.45 && hash2(x, y, seed + 29 + fr * 7) > 0.92) i = Math.min(n - 1, i + 1 + (v > 0.6 ? 1 : 0));
      c = rampL[i];
      if (S.leafRim && l > 0.9 && d + e > 0.55 && hash2(x, y, seed + 5) > 0.55) c = P.rim;
    }
    buf.px(x, y, c);
  }
}

function trunkInto(buf, R, S, P, o, ax, ay, topY, lean) {
  const L = S.light, tr = o.trunk || P.trunk, seed = (R() * 1e6) | 0;
  for (let y = ay + 2; y > topY; y--) {
    const t = clamp((ay - y) / (ay - topY));
    const cx = ax + lean * t * t;
    const hw = o.tw / 2 * (1 - 0.3 * t) + o.tw * 0.55 * Math.exp(-(ay - y) / (o.tw * 0.35 + 1.5));
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
      const u = (x - cx) / hw;
      if (Math.abs(u) > 1) continue;
      if (y > ay - 1 + hash2(x >> 1, 0, seed) * 3) continue; // ragged root line
      let v = 0.42 + u * L[0] * 0.5 + (vnoise(x * 0.9, y * 0.2, seed) - 0.5) * 0.5;
      if (hash2(x, y >> 2, seed) < 0.16) v -= 0.16;
      v -= smoothT(t) * 0.38;
      let c = tone(tr, v, x, y, !S.flat && S.dither);
      if (P.rim !== undefined && u * Math.sign(L[0]) > 0.62 && t < 0.8 && hash2(x, y >> 1, seed + 2) > 0.3) c = tr[tr.length - 1];
      if (o.birch && hash2(x >> 1, y >> 1, seed + 8) < 0.12) c = tr[0];
      buf.px(x, y, c);
    }
  }
}
const smoothT = t => { const k = clamp((t - 0.5) / 0.5); return k * k; };

function finishTree(S, P, W, H, ax, ay, trunk, layers, extra) {
  if (S.outline) { trunk.outline(P.outline); for (const l of layers) for (const f of l.f) f.outline(P.outline); }
  return Object.assign({
    w: W, h: H, ax, ay,
    trunk: trunk.toCanvas(),
    layers: layers.map(l => ({ f: l.f.map(b => b.toCanvas()), amp: l.amp })),
  }, extra);
}

export function genOak(R, S, P, o) {
  const cr = o.R, W = Math.ceil(cr * 2.7) + 10, H = Math.ceil(o.th + cr * 2.0) + 10;
  const ax = W >> 1, ay = H - 5, lean = (R() - 0.5) * cr * 0.35;
  const ccx = ax + lean, ccy = ay - o.th - cr * 0.5;
  const leaf = o.leaf || pick(R, P.leaves), seed = (R() * 1e6) | 0;
  const trunk = new Buf(W, H);
  const cl = [{ x: ccx, y: ccy, r: cr * 0.62 }];
  const n = o.n || 13;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, rad = Math.sqrt(R()) * cr * 0.78;
    cl.push({ x: ccx + Math.cos(a) * rad * 1.12, y: ccy + Math.sin(a) * rad * 0.8, r: cr * (0.26 + R() * 0.22) });
  }
  cl.sort((a, b) => a.y - b.y);
  // branches reaching into the crown
  for (let i = 0; i < 4; i++) {
    const c = cl[(R() * cl.length) | 0], by = ay - o.th * (0.55 + R() * 0.3);
    trunk.line(ax + lean * 0.5, by, c.x, c.y, (o.trunk || P.trunk)[1], i < 2 ? 2 : 1);
  }
  trunkInto(trunk, R, S, P, o, ax, ay, ccy + cr * 0.1, lean);
  const layers = [];
  for (let k = 0; k < 3; k++) layers.push({ f: [new Buf(W, H), new Buf(W, H)], amp: 0.7 + (2 - k) * 0.55 });
  cl.forEach((c, i) => {
    const k = Math.min(2, (i * 3 / cl.length) | 0);
    // a turning tree is not one colour: each clump may sit a step or two along the palette from its neighbours
    let lf = leaf;
    if (S.leafMix && !o.leaf && R() < S.leafMix) { const li = P.leaves.indexOf(leaf), st = (R() < 0.5 ? -1 : 1) * (R() < 0.3 ? 2 : 1); lf = P.leaves[clamp(li + st, 0, P.leaves.length - 1)]; }
    for (let fr = 0; fr < 2; fr++) blob(layers[k].f[fr], c.x, c.y, c.r, lf, S, P, seed + i * 31, fr, ccy, cr);
  });
  return finishTree(S, P, W, H, ax, ay, trunk, layers, { rad: o.tw / 2 + 2, sh: cr * 0.95, cTop: ay - (ccy - cr), cBot: ay - (ccy + cr * 0.8), cw: cr });
}

export function genPine(R, S, P, o) {
  const hgt = o.h, w = o.w, W = Math.ceil(w * 2) + 12, H = hgt + 12;
  const ax = W >> 1, ay = H - 5, seed = (R() * 1e6) | 0, L = S.light;
  const trunk = new Buf(W, H), tv = 8 + ((R() * 8) | 0);
  trunkInto(trunk, R, S, P, { tw: o.tw, trunk: o.trunk }, ax, ay, ay - tv - 14, 0);
  const pr = o.leaf || P.pine, n = Math.max(4, Math.round((hgt - tv) / 10));
  const step = (hgt - tv) / (n + 0.8);
  const layers = [];
  for (let k = 0; k < 3; k++) layers.push({ f: [new Buf(W, H), new Buf(W, H)], amp: 0.5 + k * 0.6 });
  for (let i = 0; i < n; i++) {
    const k = Math.min(2, (i * 3 / n) | 0), ty = ay - tv - i * step;
    const wi = w * Math.pow(1 - i / n, 0.85) + 3, hh = step * 2.1;
    for (let fr = 0; fr < 2; fr++) {
      const b = layers[k].f[fr];
      for (let j = 0; j <= hh + 3; j++) {
        const y = Math.round(ty - hh + j), jt = Math.min(1, j / hh);
        const half = wi * Math.pow(jt, 0.8) + (hash2(j >> 1, i, seed) - 0.5) * 3;
        for (let x = Math.floor(ax - half); x <= ax + half; x++) {
          if (j > hh && hash2((x + fr) >> 1, i, seed + 4) < 0.55) continue; // droopy fringe
          const u = (x - ax) / (half + 0.01);
          let v = 0.22 + jt * 0.4 + u * L[0] * 0.3 + i / n * 0.12 + (hash2(x + fr, y >> 1, seed) - 0.5) * S.speckle * 0.9;
          if (j < hh * 0.3) v -= 0.12;
          let c = S.flat ? pr[clamp(Math.round(v * (pr.length - 1)), 0, pr.length - 1)] : pr[clamp(Math.floor(v * pr.length), 0, pr.length - 1)];
          if (S.leafRim && u * Math.sign(L[0]) > 0.75 && jt > 0.5 && hash2(x, y, seed) > 0.5) c = P.rim;
          b.px(x, y, c);
        }
      }
    }
  }
  return finishTree(S, P, W, H, ax, ay, trunk, layers, { rad: o.tw / 2 + 2, sh: w * 0.8, cTop: hgt, cBot: tv + 4, cw: w });
}

export function genBush(R, S, P, o) {
  const r = o.r, W = Math.ceil(r * 3.4) + 6, H = Math.ceil(r * 2.2) + 6;
  const ax = W >> 1, ay = H - 3, seed = (R() * 1e6) | 0;
  const leaf = o.leaf || pick(R, P.leaves);
  const f = [new Buf(W, H), new Buf(W, H)];
  const cl = [];
  const n = 4 + ((R() * 4) | 0);
  for (let i = 0; i < n; i++) cl.push({ x: ax + (R() - 0.5) * r * 1.9, y: ay - r * (0.55 + R() * 0.6), r: r * (0.45 + R() * 0.3) });
  cl.sort((a, b) => a.y - b.y);
  const dots = [];
  if (o.dots) for (let i = 0; i < 7; i++) dots.push([ax + (R() - 0.5) * r * 2, ay - r * (0.4 + R() * 1.1)]);
  for (let fr = 0; fr < 2; fr++) {
    cl.forEach((c, i) => blob(f[fr], c.x, c.y, c.r, leaf, S, P, seed + i * 13, fr, ay - r, r));
    for (const d of dots) if (f[fr].get(d[0] | 0, d[1] | 0) !== -1) { f[fr].px(d[0], d[1], o.dots); f[fr].px(d[0] + 1, d[1], o.dots); }
    for (let x = 0; x < W; x++) for (let y = ay + 1; y < H; y++) f[fr].px(x, y, -1);
    if (S.outline) f[fr].outline(P.outline);
  }
  return { f: f.map(b => b.toCanvas()), ax, ay, w: W, h: H, rad: r * 0.6 };
}

// blades of grass; `o.head` adds seed heads / cattails, 5 sway frames
export function genTuft(R, S, P, o) {
  const hm = o.h, W = 21, H = hm + 5, ax = 10, ay = H - 1, g = o.ramp || P.grass, n = g.length;
  const blades = [];
  const nb = o.n || 3 + ((R() * 4) | 0);
  for (let i = 0; i < nb; i++) blades.push({ x: ax + (R() - 0.5) * (o.spread || 8), h: hm * (0.45 + R() * 0.55), c: (R() - 0.5) * 3.5, b: o.base + ((R() * 2) | 0), head: o.head && R() < 0.6 });
  const f = [];
  for (let k = 0; k < 5; k++) {
    const b = new Buf(W, H), bend = (k - 2) * 0.85;
    for (const bl of blades) {
      for (let j = 0; j <= bl.h; j++) {
        const t = j / bl.h, x = bl.x + (bl.c + bend * bl.h / 7) * t * t, y = ay - j;
        b.px(Math.round(x), y, g[clamp(bl.b + (t > 0.55 ? 1 : 0) + (t > 0.88 ? 1 : 0), 0, n - 1)]);
        if (bl.head && j >= bl.h - 3 && j < bl.h) { b.px(Math.round(x), y, o.head); if (o.fat) b.px(Math.round(x) + 1, y, o.head); }
      }
    }
    if (S.outline && hm > 8) b.outline(P.outline);
    f.push(b.toCanvas());
  }
  return { f, ax, ay, w: W, h: H, sway: 1 };
}

export function genFlower(R, S, P, o) {
  const hm = o.h, W = 13, H = hm + 6, ax = 6, ay = H - 1, g = P.grass, col = o.col, f = [];
  const type = (R() * 4) | 0, lean = (R() - 0.5) * 2, center = P.flowerCenter;
  for (let k = 0; k < 5; k++) {
    const b = new Buf(W, H), bend = (k - 2) * 0.7;
    let x = ax, y = ay;
    for (let j = 0; j <= hm; j++) { const t = j / hm; x = ax + (lean + bend) * t * t; y = ay - j; b.px(Math.round(x), y, g[Math.min(g.length - 1, o.base + 1)]); }
    if (hm > 4) b.px(Math.round(ax + (lean + bend) * 0.2) + (lean > 0 ? -1 : 1), ay - (hm >> 1), g[Math.min(g.length - 1, o.base + 2)]);
    const hx = Math.round(x), hy = y;
    if (type === 0) { b.px(hx, hy, col); b.px(hx + 1, hy, col); b.px(hx, hy - 1, col); b.px(hx + 1, hy - 1, col); }
    else if (type === 1) { b.px(hx - 1, hy, col); b.px(hx + 1, hy, col); b.px(hx, hy - 1, col); b.px(hx, hy + 1, col); b.px(hx, hy, center); }
    else if (type === 2) { b.px(hx, hy, col); b.px(hx - 1, hy - 1, col); b.px(hx + 1, hy - 1, col); b.px(hx, hy - 1, col); b.px(hx, hy - 2, col); }
    else { b.px(hx, hy, col); b.px(hx, hy - 1, col); }
    if (S.outline) b.outline(P.outline);
    f.push(b.toCanvas());
  }
  return { f, ax, ay, w: W, h: H, sway: 1 };
}

export function genFern(R, S, P, o) {
  const len = o.len, W = len * 2 + 8, H = len + 6, ax = W >> 1, ay = H - 2;
  const leaf = o.leaf || pick(R, P.leaves), n = leaf.length, fronds = [];
  const nf = 5 + ((R() * 4) | 0);
  for (let i = 0; i < nf; i++) fronds.push({ a: (i / (nf - 1) - 0.5) * 2.5 + (R() - 0.5) * 0.3, l: len * (0.65 + R() * 0.35), c: Math.max(1, n - 4 + ((R() * 3) | 0)) });
  fronds.sort((a, b) => Math.abs(b.a) - Math.abs(a.a));
  const f = [];
  for (let k = 0; k < 5; k++) {
    const b = new Buf(W, H), bend = (k - 2) * 0.12;
    for (const fr of fronds) {
      const a = fr.a + bend;
      for (let j = 0; j <= fr.l; j++) {
        const t = j / fr.l;
        const x = ax + Math.sin(a) * j, y = ay - Math.cos(a) * j + t * t * fr.l * 0.45 * Math.abs(Math.sin(a));
        const c = leaf[clamp(fr.c + (t > 0.5 ? 1 : 0), 0, n - 1)];
        b.px(Math.round(x), Math.round(y), c);
        if (j > 1 && j < fr.l - 1) {
          const w = t < 0.5 ? 2 : 1;
          b.px(Math.round(x), Math.round(y) - ((j & 1) ? 1 : 0) - (w > 1 && (j & 1) ? 1 : 0), leaf[clamp(fr.c + 1, 0, n - 1)]);
          if (!(j & 1)) b.px(Math.round(x), Math.round(y) + 1, leaf[clamp(fr.c - 1, 0, n - 1)]);
        }
      }
    }
    if (S.outline) b.outline(P.outline);
    f.push(b.toCanvas());
  }
  return { f, ax, ay, w: W, h: H, sway: 1 };
}

export function genRock(R, S, P, o) {
  const rx = o.r, ry = rx * (0.6 + R() * 0.25), W = Math.ceil(rx * 2) + 6, H = Math.ceil(ry * 1.7) + 6;
  const ax = W >> 1, ay = H - 3, cy = ay - ry * 0.55, seed = (R() * 1e6) | 0, L = S.light;
  const b = new Buf(W, H), rk = P.rock, g = P.grass;
  for (let y = 0; y <= ay; y++) for (let x = 0; x < W; x++) {
    const dx = (x - ax) / rx, dy = (y - cy) / ry, d2 = dx * dx + dy * dy;
    const e = (vnoise(x * 0.3, y * 0.3, seed) - 0.5) * 0.35;
    if (Math.sqrt(d2) + e > 1) continue;
    const nz = Math.sqrt(Math.max(0, 1 - d2));
    // faceting: snap the normal to a coarse grid
    const fx = Math.round((dx + (vnoise(x * 0.22, y * 0.22, seed + 1) - 0.5) * 0.9) * 2) / 2;
    const fy = Math.round((dy + (vnoise(x * 0.22, y * 0.22, seed + 2) - 0.5) * 0.9) * 2) / 2;
    let v = 0.45 + 0.4 * (fx * L[0] + fy * L[1]) + nz * 0.12;
    if (y >= ay - 1) v -= 0.3;
    let c = rk[clamp(Math.round(v * (rk.length - 1)), 0, rk.length - 1)];
    if (o.moss && dy < -0.15 + (vnoise(x * 0.35, y * 0.35, seed + 9) - 0.5) * 0.9) c = g[clamp(Math.round((v + 0.1) * (g.length - 1)), 1, g.length - 2)];
    b.px(x, y, c);
  }
  if (S.outline) b.outline(P.outline);
  return { f: [b.toCanvas()], ax, ay, w: W, h: H, rad: rx * 0.75 };
}

// the den: a mossy boulder with a dark mouth at its foot
export function genDen(R, S, P, o) {
  const r = o.r || 44, rock = genRock(R, S, P, { r, moss: true }), c = rock.f[0], x = c.getContext('2d');
  const mw = r * 0.42, mh = r * 0.5, cx = rock.ax + 3, by = rock.ay - 1, dk = ['#07090c', '#12161c', '#1f2630'];
  for (let j = 0; j < mh; j++) {
    const w = Math.round(mw * Math.sqrt(1 - (j / mh) ** 2));
    x.fillStyle = dk[2]; x.fillRect(cx - w - 1, by - j, w * 2 + 2, 1);
    x.fillStyle = j < 3 ? dk[1] : dk[0]; x.fillRect(cx - w, by - j, w * 2, 1);
  }
  return Object.assign(rock, { rad: r * 0.8, mouth: [3, 2] });
}

export function genLog(R, S, P, o) {
  const len = o.len, r = 4 + ((R() * 2) | 0), W = len + 10, H = r * 2 + 8, ax = W >> 1, ay = H - 3;
  const b = new Buf(W, H), tr = P.trunk, g = P.grass, seed = (R() * 1e6) | 0, x0 = 4, cy = ay - r;
  for (let x = x0; x < x0 + len; x++) for (let y = cy - r; y <= cy + r; y++) {
    const u = (y - cy) / r;
    if (Math.abs(u) > 1) continue;
    let v = 0.5 - u * 0.42 + (vnoise(x * 0.25, y * 0.9, seed) - 0.5) * 0.4;
    let c = tone(tr, v, x, y, false);
    if (u < -0.4 + (vnoise(x * 0.2, 3, seed) - 0.5) * 1.2) c = g[clamp(2 + ((hash2(x, y, seed) * 3) | 0), 0, g.length - 2)];
    b.px(x, y, c);
  }
  const ex = S.light[0] < 0 ? x0 : x0 + len - 1; // cut end faces the light
  for (let y = cy - r; y <= cy + r; y++) for (let x = ex - 2; x <= ex + 2; x++) {
    const dx = (x - ex) / 2.4, dy = (y - cy) / r, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 1) continue;
    b.px(x, y, d > 0.75 ? tr[2] : d > 0.4 ? tr[tr.length - 2] : tr[tr.length - 3]);
  }
  if (S.outline) b.outline(P.outline);
  return { f: [b.toCanvas()], ax, ay, w: W, h: H, rad: len * 0.3 };
}

export function genShroom(R, S, P, o) {
  const W = 11, H = 10, ax = 5, ay = 8, b = new Buf(W, H);
  const cw = 2 + ((R() * 2) | 0), sh = 2 + ((R() * 3) | 0), cap = o.cap, hi = o.hi, stem = o.stem;
  for (let j = 0; j < sh; j++) b.px(ax, ay - j, stem);
  for (let x = -cw; x <= cw; x++) {
    b.px(ax + x, ay - sh, cap[0]);
    if (Math.abs(x) < cw) b.px(ax + x, ay - sh - 1, cap[1]);
    if (Math.abs(x) < cw - 1 || cw === 2 && x === 0) b.px(ax + x, ay - sh - 2, cap[1]);
  }
  b.px(ax - 1, ay - sh - 1, hi); if (cw > 2) b.px(ax + 1, ay - sh - 2, hi);
  if (S.outline) b.outline(P.outline);
  return { f: [b.toCanvas()], ax, ay, w: W, h: H, glow: o.glow };
}

export function genLily(R, S, P, o) {
  const W = 11, H = 7, ax = 5, ay = 4, b = new Buf(W, H), g = P.leaves[0];
  const rx = 3 + ((R() * 2) | 0), n = g.length;
  for (let y = -2; y <= 2; y++) for (let x = -rx; x <= rx; x++) {
    if ((x / rx) ** 2 + (y / 2) ** 2 > 1) continue;
    if (x > 0 && y === 0 && x >= rx - 1) continue; // notch
    b.px(ax + x, ay + y, g[clamp(n - 3 + (y < 0 ? 1 : 0) - (y > 0 ? 1 : 0), 0, n - 1)]);
  }
  if (o.flower !== undefined) { b.px(ax - 1, ay - 1, o.flower); b.px(ax, ay - 2, o.flower); b.px(ax - 1, ay - 2, 0xffffff); }
  return { f: [b.toCanvas()], ax, ay, w: W, h: H, flat: 1 };
}
