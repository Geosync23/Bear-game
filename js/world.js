// 2D scene runtime: bakes a hand-pixelled-looking ground, scatters procedural flora,
// then animates wind, light, particles and wildlife around a click-to-walk bear.
import { rng, hash2, vnoise, fbm, bayer, clamp, smooth, rgb, css, mix, tone, makeCanvas, ditherLayer } from './util.js';
import * as SP from './sprites.js';
import { Creature, DIRS, WALKS, setBear } from './creatures.js';
import { stepBear, stepCub, separate, drawPosed } from './anim.js';

const TAU = Math.PI * 2;

function buildPal(p, f = c => c) {
  const out = {};
  for (const k in p) {
    const v = p[k];
    if (typeof v === 'string') out[k] = f(rgb(v));
    else if (Array.isArray(v)) out[k] = Array.isArray(v[0]) ? v.map(a => a.map(h => f(rgb(h)))) : v.map(h => f(rgb(h)));
    else out[k] = buildPal(v, f);
  }
  return out;
}

const CR = {
  deer: { speed: 15, flee: 62, fleeSpeed: 62, fleeDist: 150, stride: 22, shadow: 9 },
  rabbit: { speed: 26, flee: 34, fleeSpeed: 78, fleeDist: 90, stride: 13, shadow: 4 },
  cub0: { shadow: 5 }, cub1: { shadow: 5 },
  fox: { speed: 24, flee: 48, fleeSpeed: 66, fleeDist: 130, stride: 18, shadow: 7 },
};

export class World {
  constructor(S, W, H, q) {
    this.S = S; this.t = 0;
    const P = this.P = buildPal(S.pal), R = this.R = rng(S.seed), M = S.world, ysc = this.ysc = S.ysc, seed = S.seed * 101;
    const side = this.side = S.mode === 'side', BW = this.BW = M.w, BH = this.BH = M.h, L = S.light;
    this.bounds = side ? [40, 16, BW - 40, 86] : [70, 120, BW - 70, BH - 50];

    // ---------- terrain fields
    const dPoly = (pts, x, y) => {
      let m = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], px = x - a[0], py = (y - a[1]) / ysc, vx = b[0] - a[0], vy = (b[1] - a[1]) / ysc;
        const t = clamp((px * vx + py * vy) / (vx * vx + vy * vy)), d = Math.hypot(px - vx * t, py - vy * t);
        if (d < m) m = d;
      }
      return m;
    };
    const wob = (x, y) => fbm(x * 0.03, y * 0.03 / ysc, seed + 1, 2) - 0.5;
    const waterD = (x, y, wb) => {
      let m = -1e9;
      for (const p of M.ponds) { const v = (1 - Math.hypot((x - p[0]) / p[2], (y - p[1]) / p[3]) - wb * 0.5) * p[2] * 0.6; if (v > m) m = v; }
      for (const st of M.streams) { const v = (M.streamW || 8) - dPoly(st, x, y) + wb * 7; if (v > m) m = v; }
      return m;
    };
    const pathD = (x, y, wb) => { let m = -1e9; for (const p of M.paths) { const v = M.pathW - dPoly(p, x, y) + wb * 8; if (v > m) m = v; } return m; };
    const light = (x, y) => 0.42 + (fbm(x * 0.011, y * 0.011 / ysc, seed + 2, 3) - 0.5) * 0.6 + M.dapple * smooth(0.54, 0.68, vnoise(x * 0.05, y * 0.05 / ysc, seed + 3));
    this.waterAt = (x, y) => waterD(x, y, wob(x, y));
    // an authored area is a union of soft blobs; outside it the forest closes in and nothing can walk
    const shape = M.shape, clear = M.clear || [];
    const inside = this.inside = shape ? (x, y) => {
      let m = -1e9;
      for (const s of shape) { const v = (1 - Math.hypot((x - s[0]) / s[2], (y - s[1]) / s[3])) * Math.min(s[2], s[3] / ysc); if (v > m) m = v; }
      return m + wob(x, y) * 34;
    } : () => 1e9;
    if (shape) this.bounds = [30, 60, BW - 30, BH - 20];
    this.ext = []; this.solids = []; this.props = {}; this.grade2 = null;

    // ---------- trees
    const tall = side ? 2.4 : 1;
    const mk = {
      oak: () => SP.genOak(R, S, P, { R: 26 + R() * 14, th: (26 + R() * 24) * tall, tw: 7 + R() * 4 }),
      giant: () => SP.genOak(R, S, P, { R: 46 + R() * 10, th: (56 + R() * 24) * tall, tw: 15 + R() * 5, n: 18 }),
      birch: () => SP.genOak(R, S, P, { R: 17 + R() * 7, th: (40 + R() * 16) * tall, tw: 4 + R() * 1.5, n: 8, trunk: P.birch, birch: true, leaf: P.leaves[P.leaves.length - 1] }),
      pine: () => SP.genPine(R, S, P, { h: (70 + R() * 60) * (side ? 1.6 : 1), w: 16 + R() * 10, tw: 5 + R() * 2 }),
    };
    const counts = { oak: 5, giant: 2, birch: 3, pine: 4 }, vars = {}, bag = [];
    for (const k in M.mix) if (M.mix[k]) { vars[k] = []; for (let i = 0; i < counts[k]; i++) vars[k].push(mk[k]()); for (let i = 0; i < M.mix[k]; i++) bag.push(k); }
    const trees = this.trees = [];
    const cw = 44, chh = side ? 11 : 28;
    for (let gy = 0; gy * chh < BH; gy++) for (let gx = 0; gx * cw < BW; gx++) {
      const x = (gx + 0.15 + R() * 0.7) * cw, y = (gy + 0.15 + R() * 0.7) * chh, wb = wob(x, y);
      let pr;
      if (side) pr = y < 12 ? 0.8 : y > 94 ? 0.1 : 0.06;
      else {
        pr = M.trees * smooth(0.44, 0.64, fbm(x * 0.007, y * 0.007 / ysc, seed + 5, 2));
        const bd = Math.min(x, BW - x, y / ysc * 0.7, (BH - y) / ysc);
        if (shape) { const ins = inside(x, y); pr = ins < 0 ? clamp(0.5 - ins / 45, 0, 0.97) : pr * smooth(4, 40, ins);
          // tall trees south of open ground would hang over it and hide the bears: keep that edge low
          if (ins < 0 && inside(x, y - 84) > 0) pr = 0; else if (ins < 0 && inside(x, y - 120) > 0) pr *= 0.45; }
        else if (bd < 120) pr = Math.max(pr, 0.95 - bd / 120 * 0.45);
        for (const c of clear) if (Math.hypot(x - c[0], (y - c[1]) / ysc) < c[2]) pr = 0;
      }
      if (pathD(x, y, wb) > -9 || waterD(x, y, wb) > -12) pr = 0;
      if (Math.hypot(x - M.start[0], (y - M.start[1]) / ysc) < 40) pr = 0;
      if (R() >= pr) continue;
      const k = bag[(R() * bag.length) | 0], v = vars[k];
      trees.push({ k: 1, x, y, s: v[(R() * v.length) | 0], ph: R() * TAU, a: 1 });
    }
    // authored groves: a stand of one kind of tree in a named place, [x, y, radius, kind, how many]
    for (const [gx0, gy0, gr, kind, n] of M.groves || []) {
      const v = vars[kind] || vars.oak; let made = 0;
      for (let i = 0; i < n * 12 && made < n; i++) {
        const a = R() * TAU, l = Math.sqrt(R()) * gr, x = gx0 + Math.cos(a) * l, y = gy0 + Math.sin(a) * l * ysc;
        if (trees.some(t => Math.hypot(t.x - x, (t.y - y) / ysc) < 46) || pathD(x, y, 0) > -12 || waterD(x, y, 0) > -14 || clear.some(c => Math.hypot(x - c[0], (y - c[1]) / ysc) < c[2])) continue;
        trees.push({ k: 1, x, y, s: v[(R() * v.length) | 0], ph: R() * TAU, a: 1 }); made++;
      }
    }
    const sw = BW >> 1, sh = (BH >> 1) + 1, shadow = new Float32Array(sw * sh);
    for (const t of trees) {
      const rx = t.s.sh, ry = rx * ysc, cx = t.x - L[0] * rx * 0.4, cy = t.y + 1;
      for (let y = Math.floor((cy - ry) / 2); y <= (cy + ry) / 2; y++) for (let x = Math.floor((cx - rx) / 2); x <= (cx + rx) / 2; x++) {
        if (x < 0 || y < 0 || x >= sw || y >= sh) continue;
        const d = ((x * 2 - cx) / rx) ** 2 + ((y * 2 - cy) / ry) ** 2;
        if (d < 1) shadow[x + y * sw] = Math.min(0.46, shadow[x + y * sw] + 0.3 * (1 - d));
      }
    }
    const shadeAt = (x, y) => shadow[clamp(x >> 1, 0, sw - 1) + clamp(y >> 1, 0, sh - 1) * sw];

    // ---------- bake ground
    const ground = this.ground = makeCanvas(BW, BH), gctx = ground.getContext('2d');
    const im = gctx.createImageData(BW, BH), px = im.data;
    const kw = BW >> 1, kh = (BH >> 1) + 1, kind = this.kind = new Uint8Array(kw * kh);
    this.kw = kw; this.kh = kh;
    const glints = this.glints = [], dth = S.dither, G = P.grass, flat = S.flat;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const wb = wob(x, y), wd = waterD(x, y, wb), sd = shadeAt(x, y);
      let c, kd = 0;
      if (wd > 0) {
        kd = 2;
        let v = 0.72 - clamp(wd / 22) * 0.46 + (vnoise(x * 0.04, y * 0.3, seed + 7) - 0.5) * 0.2 - sd * 0.5;
        if (wd < 9 && waterD(x, y - 5, wob(x, y - 5)) <= 0) v -= 0.24;
        if (wd < 1.5) v = 0.9;
        c = tone(P.water, v, x, y, dth);
        if (wd > 3 && hash2(x, y, 77) < 0.007) glints.push([x, y, hash2(x, y, 78) * TAU]);
      } else {
        const pd = pathD(x, y, wb), lt = light(x, y) - sd;
        if (pd > 0 && !(pd < 3 && bayer(x, y) > pd / 3)) {
          kd = 1;
          let v = 0.3 + lt * 0.75 + (hash2(x >> 1, y, seed + 8) - 0.5) * (flat ? 0.05 : 0.09) - (pd < 2 ? 0.12 : 0);
          c = tone(P.dirt, v, x, y, dth);
          if (hash2(x >> 1, y >> 1, seed + 9) < 0.012) c = P.rock[Math.min(P.rock.length - 1, 2 + ((hash2(x, y, 3) * 3) | 0))];
        } else {
          let v = lt + (hash2(x, y >> 1, seed + 10) - 0.5) * (flat ? 0.04 : 0.1);
          if (!flat && hash2(x, y >> 2, seed + 11) < 0.07) v += 0.12;
          if (flat && hash2(x >> 1, y >> 2, seed + 11) < 0.03) v += 0.2;
          c = tone(G, v, x, y, dth);
          if (wd > -5) { c = wd > -2.5 ? P.dirt[0] : tone(P.dirt, 0.25 + lt * 0.4, x, y, dth); if (wd > -2.5) kd = 1; }
          else if (M.snow && fbm(x * 0.016, y * 0.022 / ysc, seed + 40, 3) + lt * 0.35 - sd * 0.5 > 1.02 - M.snow) c = tone(P.snow, 0.35 + lt * 0.7 + (hash2(x, y, seed + 41) - 0.5) * 0.2, x, y, dth); // the first snow lies in the open, not yet under the trees
          else if (M.litter && hash2(x >> 1, y, seed + 13) < M.litter * (0.05 + sd * 0.09)) c = P.leafFall[(hash2(x >> 1, y, 6) * P.leafFall.length) | 0]; // fallen leaves, thickest under the crowns
          else if (lt > 0.5 && hash2(x, y, seed + 12) < M.flowers * 0.02) c = P.flowers[(hash2(x, y, 5) * P.flowers.length) | 0];
        }
      }
      const i = (x + y * BW) * 4;
      px[i] = (c >> 16) & 255; px[i + 1] = (c >> 8) & 255; px[i + 2] = c & 255; px[i + 3] = 255;
      if (!(x & 1) && !(y & 1)) kind[(x >> 1) + (y >> 1) * kw] = kd;
    }
    gctx.putImageData(im, 0, 0);

    // ---------- undergrowth
    const BC = this.BC = 64, bcols = this.bcols = Math.ceil(BW / BC), brows = Math.ceil(BH / BC) + 1;
    const buckets = this.buckets = Array.from({ length: bcols * brows }, () => []);
    const put = (x, y, s) => buckets[clamp((x / BC) | 0, 0, bcols - 1) + clamp((y / BC) | 0, 0, brows - 1) * bcols].push({ k: 0, x: Math.round(x), y, s, ph: R() * TAU });
    const N = (n, f) => Array.from({ length: n }, f);
    const gl = G.length;
    const tufts = N(8, (_, i) => SP.genTuft(R, S, P, { h: 4 + (i % 4) * 2, base: clamp(gl - 5 + (i >> 1) % 3, 0, gl - 3) }));
    const tuftsLit = N(4, (_, i) => SP.genTuft(R, S, P, { h: 5 + i * 2, base: gl - 3 }));
    const reeds = N(3, () => SP.genTuft(R, S, P, { h: 14 + R() * 6, base: gl - 5, n: 5, spread: 7, head: P.trunk[3], fat: 1 }));
    const tallG = N(3, () => SP.genTuft(R, S, P, { h: 11 + R() * 4, base: gl - 4, n: 6, spread: 10, head: P.dirt[P.dirt.length - 1] }));
    const flowers = [];
    for (const col of P.flowers) for (let i = 0; i < 3; i++) flowers.push(SP.genFlower(R, S, P, { h: 3 + ((R() * 6) | 0), col, base: gl - 5 }));
    const ferns = N(4, () => SP.genFern(R, S, P, { len: 8 + ((R() * 6) | 0) }));
    const bushes = N(6, (_, i) => SP.genBush(R, S, P, { r: 7 + R() * 7, dots: i % 3 === 0 ? P.flowers[i % P.flowers.length] : 0 }));
    const rocks = N(5, (_, i) => SP.genRock(R, S, P, { r: 4 + i * 2.2, moss: i > 1 }));
    const logs = N(2, () => SP.genLog(R, S, P, { len: 20 + ((R() * 14) | 0) }));
    const shrooms = N(4, () => SP.genShroom(R, S, P, P.shroom));
    const lilies = N(4, (_, i) => SP.genLily(R, S, P, { flower: i === 0 ? rgb('#ff8ac0') : i === 1 ? rgb('#fff6e8') : undefined }));
    const pk = a => a[(R() * a.length) | 0];
    this.glows = [];
    const sx0 = 9, sy0 = side ? 4 : 6;
    for (let gy = 0; gy * sy0 < BH; gy++) for (let gx = 0; gx * sx0 < BW; gx++) {
      const x = (gx + R()) * sx0, y = (gy + R()) * sy0, wb = wob(x, y), wd = waterD(x, y, wb), r = R();
      if (M.open && M.open.some(o => Math.hypot(x - o[0], (y - o[1]) / ysc) < o[2])) continue; // kept bare so what is there can be seen
      if (wd > 0) { if (wd > 6 && r < 0.02) put(x, y, pk(lilies)); else if (wd < 5 && r < 0.12) put(x, y, pk(reeds)); continue; }
      if (shape) { const ins = inside(x, y); if (ins < 3 && ins > -50 && wd < -10 && hash2(gx, gy, 91) < (ins < -8 ? 0.2 : 0.1)) { put(x, y, hash2(gx, gy, 92) < 0.8 ? pk(bushes) : pk(ferns)); continue; } }
      if (wd > -8) { if (r < 0.5) put(x, y, pk(reeds)); else if (r < 0.6) put(x, y, pk(rocks.slice(0, 3))); continue; }
      const pd = pathD(x, y, wb);
      if (pd > 0) { if (r < 0.02) put(x, y, tufts[0]); else if (r < 0.026) put(x, y, rocks[0]); continue; }
      const sd = shadeAt(x | 0, y | 0), lt = light(x, y) - sd;
      const fl = M.flowers * smooth(0.3, 0.55, lt) * (0.25 + smooth(0.45, 0.6, vnoise(x * 0.02, y * 0.02 / ysc, seed + 20)));
      if (r < fl) put(x, y, pk(flowers));
      else if (r < fl + M.tuft * (0.45 + lt)) put(x, y, lt > 0.62 ? pk(tuftsLit) : pk(tufts));
      else if (r > 0.985 && sd > 0.1) put(x, y, pk(ferns));
      else if (r > 0.98 && sd > 0.2) { const s = pk(shrooms); put(x, y, s); if (s.glow !== undefined) this.glows.push([x, y - 3]); }
      else if (r > 0.977 && pd < -14) put(x, y, pk(bushes));
      else if (r > 0.9745) put(x, y, pk(tallG));
      else if (r > 0.9733) put(x, y, pk(rocks));
      else if (r > 0.973 && !side) put(x, y, pk(logs));
    }
    if (side) for (let x = 0; x < BW; x += 9 + R() * 12) put(x, 2 + R() * 5, R() < 0.6 ? pk(bushes) : pk(ferns)); // hide the horizon seam
    // authored patches of glowing mushrooms: [x, y, radius, how many]
    for (const [gx0, gy0, gr, n] of M.glowSpots || []) for (let i = 0; i < n; i++) {
      const a = R() * TAU, l = Math.sqrt(R()) * gr, x = gx0 + Math.cos(a) * l, y = gy0 + Math.sin(a) * l * ysc, s = pk(shrooms);
      if (waterD(x, y, 0) > -4) continue;
      put(x, y, s); if (P.shroom.glow !== undefined) this.glows.push([x, y - 3]);
    }
    // authored landmarks: { id, type, x, y } -> a sprite in the depth-sorted scene, findable as world.props[id]
    const mkProp = { den: () => SP.genDen(R, S, P, {}), log: o => SP.genLog(R, S, P, { len: o.len || 34 }), rock: o => SP.genRock(R, S, P, { r: o.r || 12, moss: true }), bush: o => SP.genBush(R, S, P, { r: o.r || 12, dots: o.dots ? rgb(o.dots) : 0 }) };
    for (const o of M.props || []) {
      const s = mkProp[o.type](o), it = { k: 0, x: o.x, y: o.y, s, ph: 0 };
      buckets[clamp((o.x / BC) | 0, 0, bcols - 1) + clamp((o.y / BC) | 0, 0, brows - 1) * bcols].push(it);
      this.props[o.id] = Object.assign({ item: it }, o);
      if (o.solid !== false && s.rad) this.solids.push([o.x, o.y - (o.type === 'den' ? 8 : 0), o.type === 'den' ? s.rad : s.rad * 0.7]);
    }

    // ---------- inhabitants
    this.setBear();
    this.bear = { x: M.start[0], y: M.start[1], tx: M.start[0], ty: M.start[1], go: false, moving: false, yaw: 0.6, ph: 0, idle: 0, blink: 2, wet: false, run: false, k: 2 };
    this.ptr = { down: false, x: 0, y: 0 };
    this.critters = []; this.kinds = { cub0: new Creature('cub0', S), cub1: new Creature('cub1', S) };
    this.cubs = [0, 1].map(i => ({ k: 2, cub: true, kind: 'cub' + i, x: M.start[0] - 14 - i * 9, y: M.start[1] + (i ? -5 : 6), yaw: 0.6, state: 'idle', ph: R(), t: R() * 3, side: i ? 1 : -1, heart: 0, px: 0, py: 0 }));
    const spot = (near) => {
      for (let i = 0; i < 60; i++) {
        const x = this.bounds[0] + R() * (this.bounds[2] - this.bounds[0]), y = this.bounds[1] + R() * (this.bounds[3] - this.bounds[1]);
        if (this.kindAt(x, y) !== 2 && inside(x, y) > 10 && (!near || Math.hypot(x - this.bear.x, (y - this.bear.y) / ysc) < near)) return [x, y];
      }
      return [M.start[0] + 30, M.start[1]];
    };
    this.spot = spot;
    for (const k of ['deer', 'rabbit', 'fox']) {
      const n = S.critters[k] || 0;
      if (n) this.kinds[k] = new Creature(k, S);
      for (let i = 0; i < n; i++) { const [x, y] = spot(i === 0 ? 260 : 0); this.critters.push({ k: 2, kind: k, x, y, tx: x, ty: y, yaw: R() * TAU, state: 'idle', t: R() * 4, ph: R(), heart: 0 }); }
    }
    this.birds = [];
    for (let i = 0; i < (S.critters.bird || 0); i++) {
      const [x, y] = spot(i < 3 ? 200 : 0);
      for (let j = 0; j < 3; j++) this.birds.push({ x: x + (R() - 0.5) * 26, y: y + (R() - 0.5) * 12, z: 0, vx: 0, vy: 0, t: R() * 5, fly: false, ph: R() * 9, col: pk(['#e05a3a', '#f0c040', '#5a9ae0', '#f4f0e4']) });
    }
    this.flies = [];
    const bcol = S.pal.flowers.concat(['#ffffff', '#ffb040']);
    for (let i = 0; i < (S.critters.butterfly || 0); i++) { const [x, y] = spot(i < 5 ? 150 : 0); this.flies.push({ hx: x, hy: y, x, y, z: 8, ph: R() * 99, col: pk(bcol) }); }
    this.leaves = []; this.motes = []; this.fire = []; this.ripples = []; this.emotes = [];
    this.cam = { x: 0, y: 0 }; this.seen = 0; this.dots = new Map();
    this.resize(W, H, q);
    this.cam.x = this.camTX(); this.cam.y = this.camTY();
  }

  // the mother: level-back storybook bear with all four walks; she trots when running
  // and otherwise drifts between the three walking gaits every so often
  setBear() {
    this.bearCs = {}; for (const w of WALKS) { setBear('level', w.id); this.bearCs[w.id] = new Creature('bear', this.S); }
    this.bearC = this.bearCs.snappy; this.walkT = 0; this.walkI = 0; this.dots = new Map();
  }
  snap(v) { return Math.round(v * this.q) / this.q; }
  kindAt(x, y) { return this.kind[clamp(x >> 1, 0, this.kw - 1) + clamp(y >> 1, 0, this.kh - 1) * this.kw]; }
  gust(x, y, t) { return 0.3 + 0.7 * Math.max(0, Math.sin(t * 0.35 + x * 0.004 - y * 0.003)) ** 2; }
  wind(x, y, t) { const g = this.gust(x, y, t); return (Math.sin(t * 2.3 + x * 0.05 + y * 0.07) * 0.55 + Math.sin(t * 0.9 + x * 0.013) * 0.45 + 0.35) * g; }

  resize(W, H, q) {
    this.W = W; this.H = H; this.q = q || this.q || 1;
    const S = this.S, P = this.P, fx = S.fx, R = rng(S.seed + 5), L = S.light;
    this.horizon = H - this.BH;
    // light shafts
    this.rays = [];
    const slope = L[0] < 0 ? 0.55 : -0.55;
    for (let i = 0; i < fx.rays; i++) {
      const rw = 14 + R() * 30, cwid = Math.ceil(rw + H * 0.55);
      const cv = ditherLayer(cwid, H, (x, y) => {
        const u = (x - (slope > 0 ? y * slope : (H - y) * -slope)) / rw;
        return u < 0 || u > 1 ? 0 : (1 - Math.abs(2 * u - 1)) * (1 - y / H * 0.8);
      }, P.ray, 3, 64);
      this.rays.push({ cv, f: R(), ph: R() * TAU, w: cwid });
    }
    this.fog = fx.fog ? ditherLayer(W, H, (x, y) => (1 - y / (H * 0.5)) * fx.fog, P.fog, 4, 120) : null;
    const vc = P.bg;
    this.vig = ditherLayer(W, H, (x, y) => { const dx = (x / W - 0.5) * 2, dy = (y / H - 0.5) * 2; return (Math.sqrt(dx * dx + dy * dy) - 0.72) * 1.6 * fx.vig; }, vc, 4, 200);
    const Pd = this.Pd = this.Pd || buildPal(S.pal, c => mix(c, rgb(S.pal.bg), 0.74));
    const Sd = Object.assign({}, S, { outline: false });
    if (this.side) {
      this.buildSide(W, H, Pd, Sd);
    } else if (fx.frame) {
      const r = clamp(Math.min(W, H) * 0.24, 30, 60);
      this.frame = [0, 1].map(() => SP.genOak(R, Sd, Pd, { R: r, th: r * 0.9, tw: 3, n: 16 }));
      this.frameR = r;
    }
    // particles sized to the view
    const fill = (arr, n, f) => { arr.length = 0; for (let i = 0; i < n; i++) arr.push(f()); };
    const area = clamp(W * H / 110000, 0.6, 2);
    fill(this.leaves, Math.round(fx.leaves * area), () => ({ dead: true, col: css(P.leafFall[(R() * P.leafFall.length) | 0]), ph: R() * 9 }));
    fill(this.motes, Math.round(fx.motes * area), () => ({ x: -1e6, y: 0, z: 0, ph: R() * 9 }));
    fill(this.fire, Math.round(fx.fireflies * area), () => ({ x: -1e6, y: 0, z: 0, ph: R() * 9 }));
  }

  buildSide(W, H, Pd, Sd) {
    const S = this.S, P = this.P, R = rng(S.seed + 9), fog = rgb(S.pal.fog);
    const sky = S.pal.sky.map(rgb), skyR = [sky[0], mix(sky[0], sky[1], 0.5), sky[1], mix(sky[1], sky[2], 0.5), sky[2]];
    // a far view behind the trees: the peak, and the lake lying under it
    const hz = this.horizon, V = S.vista && S.pal.vista ? buildPal(S.pal.vista) : null;
    const ridge = x => hz * 0.6 - hz * 0.5 * Math.max(0, 1 - Math.abs(x - W * 0.6) / (W * 0.46)) ** 1.3 - hz * 0.2 * Math.max(0, 1 - Math.abs(x - W * 0.14) / (W * 0.4)) ** 1.2 - (fbm(x * 0.045, 3, 7, 3) - 0.5) * 20;
    const shore = x => hz * 0.69 + Math.sin(x * 0.03) * 1.5 + (fbm(x * 0.02, 5, 9, 2) - 0.5) * 6;
    const vista = !V ? null : (x, y, c) => {
      const top = ridge(x), ly = shore(x);
      if (y < top) { const cl = fbm(x * 0.022, y * 0.06, 21, 3) + (1 - y / hz) * 0.12; return cl > 0.66 ? tone(V.cloud, (cl - 0.66) * 4 + 0.2, x, y, 0.5) : c; } // sky, with a few high clouds
      if (y < ly - 3) { // the mountain: snow above, blue rock below, paler toward its foot
        const lit = ridge(x + 2) - ridge(x - 2) > 0 ? 1 : 0, f = vnoise(x * 0.08 + y * 0.05, y * 0.1, 12) - 0.5, d = y - top;
        if (d < hz * 0.16 + f * 26 || vnoise(x * 0.12, y * 0.2, 10) > 0.7) return tone(V.snow, 0.4 + lit * 0.38 + f * 0.5, x, y, 0.4);
        return tone(V.rock, 0.3 + lit * 0.3 + f * 0.4 + (y - top) / (ly - top) * 0.34, x, y, 0.4);
      }
      if (y < ly) return (hash2(x >> 1, 3, 5) > 0.45 || y > ly - 2) ? V.pine[1] : tone(V.rock, 0.9, x, y, 0.3); // pines along the far shore
      const u = (y - ly) / Math.max(1, hz - ly); // the lake: pale and bright far off, deep close to
      let v = 0.86 - u * 0.62 + (vnoise(x * 0.03, y * 0.5, 31) - 0.5) * 0.16;
      if (Math.abs(x - W * 0.6) < W * 0.13 * (1 - u * 0.5) && vnoise(x * 0.2, y * 0.9, 33) > 0.42) v += 0.12; // the peak, lying on the water
      if (hash2(x, y, 35) > 0.988 - u * 0.006) v = 1;
      return tone(V.lake, v, x, y, 0.4);
    };
    const cv = this.sky = makeCanvas(W, H), ctx = cv.getContext('2d'), im = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = 1 - Math.hypot((x / W - 0.5) * 1.3, (y - this.horizon * 0.72) / H * 1.5);
      let c = tone(skyR, clamp(g * 0.9 + 0.08), x, y, 0.5); if (vista) c = vista(x, y, c);
      const i = (x + y * W) * 4;
      im.data[i] = c >> 16; im.data[i + 1] = (c >> 8) & 255; im.data[i + 2] = c & 255; im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    if (!this.layers) {
      const LW = this.LW = 800, LH = this.LH = 400;
      const defs = S.vista ? [[0.5, 0.22, 16, 70, 4, 5], [0.3, 0.45, 22, 96, 7, 5], [0.12, 0.72, 30, 124, 11, 4]] // open, so the lake shows between the trunks
        : [[0.8, 0.1, 14, 80, 4, 30], [0.6, 0.25, 20, 100, 6, 22], [0.38, 0.45, 27, 120, 9, 15], [0.16, 0.72, 34, 140, 12, 10]];
      this.layers = defs.map(([f, par, cr, th, tw, n]) => {
        const Pf = buildPal(S.pal, c => mix(c, fog, f)), lc = makeCanvas(LW, LH), lx = lc.getContext('2d');
        const vs = [0, 1, 2, 3].map(i => {
          const t = i === 3 && S.world.mix.pine ? SP.genPine(R, Sd, Pf, { h: th * 1.6, w: cr, tw: tw * 0.7 }) : SP.genOak(R, Sd, Pf, { R: cr * (0.8 + R() * 0.5), th: th * (0.8 + i * 0.55), tw: tw * (0.8 + R() * 0.5) });
          const c = makeCanvas(t.w, t.h), x = c.getContext('2d');
          x.drawImage(t.trunk, 0, 0); for (const l of t.layers) x.drawImage(l.f[0], 0, 0);
          return { c, ax: t.ax, ay: t.ay };
        });
        lx.fillStyle = css(Pf.grass[2]); lx.fillRect(0, LH - 6, LW, 6);
        const items = [];
        for (let i = 0; i < n; i++) items.push([vs[(R() * vs.length) | 0], R() * LW, LH - 3 - R() * 6]);
        const bs = [0, 1, 2].map(() => SP.genBush(R, Sd, Pf, { r: 5 + cr * 0.25 * R() + cr * 0.12 }));
        for (let i = 0; i < 46; i++) { const b = bs[(R() * 3) | 0]; items.push([{ c: b.f[0], ax: b.ax, ay: b.ay }, R() * LW, LH - 1 - R() * 3]); }
        items.sort((a, b) => a[2] - b[2]);
        for (const [v, x, y] of items) for (const o of [-LW, 0, LW]) lx.drawImage(v.c, Math.round(x - v.ax + o), Math.round(y - v.ay));
        return { c: lc, par };
      });
      this.mist = ditherLayer(LW, 110, (x, y) => (1 - Math.abs(y - 62) / 52) * (0.25 + 0.75 * fbm(x * TAU / LW * 0.9, y * 0.05, 5, 2) * (0.5 + 0.5 * Math.sin(x * TAU / LW * 2))), fog, 4, 150);
      const fgc = this.fgStrip = makeCanvas(LW, 56), fx = fgc.getContext('2d');
      const fb = [0, 1, 2].map(() => SP.genBush(R, Sd, Pd, { r: 9 + R() * 9 })), ff = [0, 1].map(() => SP.genFern(R, Sd, Pd, { len: 14 + R() * 6 }));
      for (let i = 0; i < 60; i++) {
        const b = R() < 0.6 ? fb[(R() * 3) | 0] : ff[(R() * 2) | 0], x = R() * LW, y = 50 + R() * 12;
        for (const o of [-LW, 0, LW]) fx.drawImage(b.f[0], Math.round(x - b.ax + o), Math.round(y - b.ay));
      }
    }
    this.fgTree = [0, 1].map(i => SP.genOak(R, Sd, Pd, { R: 58 + i * 8, th: H * 0.78, tw: 24 + i * 8, n: 18 }));
  }

  // ---------- input
  pointer(x, y, down) {
    this.ptr.x = x; this.ptr.y = y;
    if (down === undefined) return;
    this.ptr.raw = down;
    this.ptr.down = down;
    if (!down) return;
    const wx = x + this.cam.x, wy = y + (this.side ? -this.horizon : this.cam.y);
    for (const e of this.ext) if (e.tap && e.tap(wx, wy)) { this.ptr.down = false; return; }
    this.setTarget();
  }
  setTarget() {
    const b = this.bear, B = this.bounds;
    b.tx = clamp(this.ptr.x + Math.round(this.cam.x), B[0], B[2]);
    b.ty = clamp(this.ptr.y + (this.side ? -this.horizon : Math.round(this.cam.y)), B[1], B[3]);
    b.go = true;
  }
  // camOff: where she is looking while she stands (set by mother.js), in art pixels
  camTX() { return clamp(this.bear.x - this.W / 2 + (this.camOff ? this.camOff.x : 0), 0, Math.max(0, this.BW - this.W)); }
  camTY() { return this.side ? 0 : clamp(this.bear.y - this.H * (0.6 + (this.lift || 0)) + (this.camOff ? this.camOff.y : 0), 0, Math.max(0, this.BH - this.H)); }

  // ---------- simulation
  update(dt) {
    const t = this.t += dt, b = this.bear, ysc = this.ysc, R = this.R, B = this.bounds;
    if (this.ptr.down && !b.lock) this.setTarget();
    if (b.lock) b.go = false;
    const ox = b.x, oy = b.y;
    let dx = b.tx - b.x, dy = (b.ty - b.y) / ysc, d = Math.hypot(dx, dy);
    b.wet = this.kindAt(b.x, b.y) === 2;
    if (b.go && d > 2) {
      this.walkT += dt; if (this.walkT > 11) { this.walkT = 0; this.walkI = (this.walkI + 1) % 3; }
      this.bearC = this.bearCs[b.run ? 'trot' : ['snappy', 'lumber', 'amble'][this.walkI]];
      b.run = d > (b.run ? 40 : 75);
      const gait = this.bearC.gait; let sp = (b.run ? 66 : 36) * gait.speed; if (b.wet) sp *= b.swim ? 0.5 : 0.62;
      const st = Math.min(d, sp * dt);
      b.x += dx / d * st; b.y += dy / d * st * ysc;
      let da = Math.atan2(dy, dx) - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
      b.yaw += clamp(da, -dt * 9, dt * 9);
      b.ph = (b.ph + dt * sp / gait.stride) % 1; b.moving = true; b.idle = 0;
      for (const tr of this.trees) {
        const ex = b.x - tr.x, ey = (b.y - tr.y) / ysc;
        if (Math.abs(ex) > 30 || Math.abs(ey) > 30) continue;
        const dd = Math.hypot(ex, ey), r = tr.s.rad + 5;
        if (dd < r && dd > 0.01) { b.x += ex / dd * (r - dd); b.y += ey / dd * (r - dd) * ysc; }
      }
      for (const so of this.solids) {
        const ex = b.x - so[0], ey = (b.y - so[1]) / ysc, dd = Math.hypot(ex, ey), r = so[2] + 5;
        if (dd < r && dd > 0.01) { b.x += ex / dd * (r - dd); b.y += ey / dd * (r - dd) * ysc; }
      }
      b.x = clamp(b.x, B[0], B[2]); b.y = clamp(b.y, B[1], B[3]);
      if (this.inside(b.x, b.y) < -5) { // the forest wall: slide along it, or stop
        if (this.inside(b.x, oy) >= -5) b.y = oy; else if (this.inside(ox, b.y) >= -5) b.x = ox; else { b.x = ox; b.y = oy; }
        if (Math.hypot(b.x - ox, b.y - oy) < sp * dt * 0.2) { b.stuck = (b.stuck || 0) + dt; if (b.stuck > 0.4) { b.go = false; b.stuck = 0; } } else b.stuck = 0;
      }
    } else { b.go = false; b.moving = false; b.idle += dt; b.ph = (b.ph + dt * 0.3 * this.bearC.gait.idleRate) % 1; }
    b.blink -= dt; if (b.blink < -0.14) b.blink = 2 + R() * 4;
    stepBear(this, dt); // pose, water, idle habits (anim.js)
    const k = 1 - Math.exp(-dt * 4);
    this.cam.x += (this.camTX() - this.cam.x) * k; this.cam.y += (this.camTY() - this.cam.y) * k;

    for (const c of this.critters) this.updateCritter(c, dt);
    // the cubs: following, hesitating at water, playing, piling in (anim.js)
    for (let i = 0; i < this.cubs.length; i++) stepCub(this, this.cubs[i], i, dt);
    separate(this, dt);
    for (const bd of this.birds) {
      if (bd.fly) {
        bd.x += bd.vx * dt; bd.y += bd.vy * dt; bd.z += 46 * dt; bd.ph += dt * 14;
        if (bd.z > 260) { const [x, y] = this.spot(); bd.x = x; bd.y = y; bd.z = 0; bd.fly = false; }
      } else {
        bd.t -= dt; if (bd.t < 0) { bd.t = 0.3 + R() * 2.5; bd.ph = R() * 9; if (R() < 0.4) { bd.x += (R() - 0.5) * 6; bd.y += (R() - 0.5) * 3; } }
        if (Math.hypot(bd.x - b.x, (bd.y - b.y) / ysc) < 44 + hash2(bd.ph * 9, 1) * 14) { bd.fly = true; const a = Math.atan2(bd.y - b.y, bd.x - b.x) + (R() - 0.5); bd.vx = Math.cos(a) * 60; bd.vy = Math.sin(a) * 14; }
      }
    }
    for (const f of this.flies) {
      f.ph += dt;
      if (f.hold) { const k = Math.min(1, dt * 5); f.x += (f.hold.x - f.x) * k; f.y += (f.hold.y - f.y) * k; f.z += (f.hold.z - f.z) * k; f.hx = f.x; f.hy = f.y; continue; } // settled on a nose
      f.x = f.hx + Math.sin(f.ph * 0.7) * 26 + Math.sin(f.ph * 2.3) * 6;
      f.y = f.hy + Math.cos(f.ph * 0.5) * 12 + Math.sin(f.ph * 1.9) * 3;
      f.z = 9 + Math.sin(f.ph * 1.3) * 5 + Math.sin(f.ph * 4.1) * 2;
    }
    for (const r of this.ripples) r.t += dt;
    if (this.ripples.length && this.ripples[0].t > 1.4) this.ripples.shift();
    if (this.glints.length && R() < dt * 0.6) { const g = this.glints[(R() * this.glints.length) | 0]; this.ripples.push({ x: g[0], y: g[1], t: 0, g: 1 }); }
    for (const e of this.ext) if (e.update) e.update(dt);
    for (const e of this.emotes) e.t += dt;
    if (this.emotes.length && this.emotes[0].t > 1.8) this.emotes.shift();

    // particles live around the camera
    const cx = this.cam.x, W = this.W, H = this.H, top = this.side ? -this.horizon : this.cam.y;
    for (const l of this.leaves) {
      if (l.dead) {
        l.x = cx - 30 + R() * (W + 60); l.y = this.side ? R() * this.BH : top + R() * (H + 40);
        l.z = (l.y - top) + 4 + (l.init ? 0 : -R() * (l.y - top)); l.init = 1; l.vz = 9 + R() * 9; l.rest = 3 + R() * 4; l.dead = false;
      }
      if (l.z > 0) { l.z -= l.vz * dt; l.x += (Math.sin(t * 2 + l.ph) * 9 + this.wind(l.x, l.y, t) * 14) * dt; l.ph += dt * 3; }
      else { l.z = 0; l.rest -= dt; if (l.rest < 0 || this.kindAt(l.x, l.y) === 2 && l.rest < 2) l.dead = true; }
      if (l.x < cx - 60 || l.x > cx + W + 60) l.dead = true;
    }
    for (const arr of [this.motes, this.fire]) for (const m of arr) {
      if (m.x < cx - 20 || m.x > cx + W + 20 || m.y - m.z < top - 20 || m.y - m.z > top + H + 30) {
        const first = m.x < -1e5;
        m.x = cx + R() * W; m.y = top + R() * (H + 20); m.z = 4 + R() * (arr === this.fire ? 26 : 70);
        if (!first && R() < 0.5) m.x = R() < 0.5 ? cx - 10 : cx + W + 10;
      }
      m.ph += dt;
      m.x += (Math.sin(m.ph * 0.6) * 5 + this.wind(m.x, m.y, t) * (arr === this.fire ? 2 : 7)) * dt;
      m.z += Math.sin(m.ph * 0.9 + 1) * 3 * dt;
    }
  }

  updateCritter(c, dt) {
    const b = this.bear, ysc = this.ysc, R = this.R, D = CR[c.kind], B = this.bounds;
    const dx = c.x - b.x, dy = (c.y - b.y) / ysc, d = Math.hypot(dx, dy);
    c.t -= dt; c.heart -= dt;
    const go = (tx, ty, st) => { c.tx = clamp(tx, B[0], B[2]); c.ty = clamp(ty, B[1], B[3]); c.state = st; };
    if (c.state !== 'flee' && d < D.flee && (b.moving || d < D.flee * 0.4)) {
      const a = Math.atan2(dy, dx) + (R() - 0.5);
      go(c.x + Math.cos(a) * D.fleeDist, c.y + Math.sin(a) * D.fleeDist * ysc, 'flee');
    }
    if (c.state === 'idle' || c.state === 'graze') {
      c.ph = (c.ph + dt * 0.4) % 1;
      if (c.kind === 'deer' && c.state === 'idle' && d < 130) { let da = Math.atan2(-dy, -dx) - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * 3, dt * 3); }
      if (c.kind !== 'rabbit' && !b.moving && b.idle > 1 && d < 34 && c.heart < 0) { c.heart = 7; this.emotes.push({ c, t: 0 }); }
      // rabbits keep a polite gap. When the family has been still a few seconds one hops in, gives its kiss, and backs off again
      if (c.kind === 'rabbit') {
        c.visit = (c.visit || 0) - dt; c.shy = (c.shy === undefined ? 6 + R() * 10 : c.shy) - dt;
        const settled = !b.moving && b.idle > 3.5 && !b.lock;
        if (c.kiss > 0) { c.kiss -= dt; if (c.kiss <= 0 || !settled) { c.kiss = 0; c.shy = 22 + R() * 20; go(b.x + dx / (d + 0.01) * 64, b.y + dy / (d + 0.01) * 64 * ysc, 'walk'); } }
        else if (settled && c.shy < 0 && d < 300 && d > 20 && c.visit < 0 && !this.critters.some(o => o !== c && o.kiss > 0)) { c.visit = 12; go(b.x + dx / d * 15, b.y + dy / d * 15 * ysc, 'walk'); }
        else if (c.visit > 0 && d < 21) { c.visit = 0; c.kiss = 2.2; c.state = 'idle'; c.t = 2.4; if (c.heart < 0) { c.heart = 7; this.emotes.push({ c, t: 0 }); } }
        else if (c.visit <= 0 && d < 46 && c.state !== 'flee') go(b.x + dx / (d + 0.01) * 62, b.y + dy / (d + 0.01) * 62 * ysc, 'walk');
      }
      if (c.kind === 'rabbit' && (c.kiss > 0 || c.state !== 'idle' && c.state !== 'graze')) { /* on its way in, or sitting with them */ }
      else if (c.t <= 0) {
        const r = R();
        if (r < 0.5) { const a = R() * TAU, l = 20 + R() * 50; go(c.x + Math.cos(a) * l, c.y + Math.sin(a) * l * ysc, 'walk'); }
        else { c.state = c.kind === 'deer' && r < 0.85 ? 'graze' : 'idle'; c.t = 2 + R() * 4; }
      }
    } else {
      const sp = c.state === 'flee' ? D.fleeSpeed : D.speed;
      const tx = c.tx - c.x, ty = (c.ty - c.y) / ysc, td = Math.hypot(tx, ty);
      const nx = c.x + tx / (td + 0.01) * sp * dt, ny = c.y + ty / (td + 0.01) * sp * dt * ysc;
      if (td < 2 || this.kindAt(nx, ny) === 2 || this.inside(nx, ny) < 0) { c.state = 'idle'; c.t = 1 + R() * 3; return; }
      c.x = nx; c.y = ny;
      let da = Math.atan2(ty, tx) - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * 10, dt * 10);
      c.ph = (c.ph + dt * sp / D.stride) % 1;
    }
  }

  // ---------- rendering
  draw(ctx) {
    const { W, H, S, P, t, ysc } = this, b = this.bear;
    // The scene is drawn at whole art-pixels, but the camera offset and the animals are placed
    // on the finer output grid (q device pixels per art pixel), so motion is smooth, not steppy.
    const q = this.q, cx = Math.floor(this.cam.x), cy = this.side ? -this.horizon : Math.floor(this.cam.y);
    const fx = Math.round((this.cam.x - cx) * q), fy = this.side ? 0 : Math.round((this.cam.y - cy) * q), camX = cx + fx / q, camY = cy + fy / q;
    const SCR = () => ctx.setTransform(q, 0, 0, q, 0, 0), WLD = () => ctx.setTransform(q, 0, 0, q, -fx, -fy);
    const fine = (wx, wy) => [(Math.round((wx - camX) * q) + fx) / q, (Math.round((wy - camY) * q) + fy) / q];
    SCR(); ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.side) {
      ctx.drawImage(this.sky, 0, 0);
      this.layers.forEach((l, i) => {
        const ox = -(((camX * l.par) % this.LW) + this.LW) % this.LW;
        for (let x = ox; x < W; x += this.LW) ctx.drawImage(l.c, this.snap(x), this.horizon - this.LH + 3);
        const mo = -(((camX * l.par * 1.15 + t * (3 + i * 2) + i * 230) % this.LW) + this.LW) % this.LW;
        ctx.globalAlpha = 0.9 - i * 0.14;
        for (let x = mo; x < W; x += this.LW) ctx.drawImage(this.mist, this.snap(x), this.horizon - 84 + i * 6);
        ctx.globalAlpha = 1;
      });
    } else { ctx.fillStyle = css(P.bg); ctx.fillRect(0, 0, W + 1, H + 1); }
    WLD();
    ctx.drawImage(this.ground, -cx, -cy);

    // water life
    const wl = css(P.water[P.water.length - 1]), wm = css(P.water[P.water.length - 2]);
    for (const g of this.glints) {
      const sx = g[0] - cx, sy = g[1] - cy;
      if (sx < -4 || sy < 0 || sx > W || sy > H) continue;
      const s = Math.sin(t * 1.6 + g[2]);
      if (s > 0.35) { ctx.fillStyle = s > 0.8 ? wl : wm; ctx.fillRect(sx + Math.round(Math.sin(t * 0.7 + g[2]) * 2), sy, s > 0.8 ? 3 : 2, 1); }
    }
    ctx.fillStyle = wl;
    for (const r of this.ripples) {
      const rx = 2 + r.t * 9, ry = rx * ysc, n = 10 + (rx | 0);
      ctx.globalAlpha = clamp(1 - r.t / 1.4);
      for (let i = 0; i < n; i++) { const a = i / n * TAU; if (hash2(i, r.x, 3) < 0.7) ctx.fillRect(Math.round(r.x + Math.cos(a) * rx) - cx, Math.round(r.y + Math.sin(a) * ry) - cy, 1, 1); }
    }
    ctx.globalAlpha = 1;
    if (b.go) { // where the bear is heading
      const pr = 3 + Math.sin(t * 6) * 1; ctx.fillStyle = css(P.mote);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t; ctx.fillRect(Math.round(b.tx + Math.cos(a) * pr * 1.6) - cx, Math.round(b.ty + Math.sin(a) * pr * 0.8) - cy, 1, 1); }
    }
    // leaves that have landed
    for (const l of this.leaves) if (!l.dead && l.z <= 0) { ctx.fillStyle = l.col; ctx.fillRect(Math.round(l.x) - cx, Math.round(l.y) - cy, 2, 1); }

    // gather what is on screen and depth sort
    const vis = [], BC = this.BC;
    const x0 = Math.max(0, ((cx - 24) / BC) | 0), x1 = Math.min(this.bcols - 1, ((cx + W + 24) / BC) | 0);
    const y0 = Math.max(0, (cy / BC) | 0), y1 = Math.min(((this.BH / BC) | 0), ((cy + H + 26) / BC) | 0);
    // a bucket is wider than a phone screen: only what can actually be seen goes on to be sorted and drawn
    const vx0 = cx - 3, vx1 = cx + W + 3, vy0 = cy - 3, vy1 = cy + H + 3;
    for (let by = y0; by <= y1; by++) for (let bx = x0; bx <= x1; bx++) { const a = this.buckets[bx + by * this.bcols]; for (let i = 0; i < a.length; i++) { const it = a[i], sp = it.s, hw = sp.w ? sp.w * 0.5 + 2 : 26; if (it.x + hw < vx0 || it.x - hw > vx1 || it.y < vy0 || it.y - (sp.h || 44) > vy1) continue; vis.push(it); } }
    const bsy = b.y - 10; let hidden = false;
    for (const tr of this.trees) {
      const s = tr.s;
      if (tr.x + s.w < cx || tr.x - s.w > cx + W || tr.y < cy - 4 || tr.y - s.h > cy + H) continue;
      const hide = tr.y > b.y && (Math.abs(b.x - tr.x) < s.cw * 0.85 && bsy > tr.y - s.cTop && bsy < tr.y - s.cBot + 10 || Math.abs(b.x - tr.x) < s.rad + 9 && bsy > tr.y - s.cTop);
      if (hide) hidden = true;
      vis.push(tr);
    }
    for (const c of this.critters) if (c.x > cx - 30 && c.x < cx + W + 30) vis.push(c);
    for (const c of this.cubs) vis.push(c);
    vis.push(b);
    for (const e of this.ext) if (e.things) for (const th of e.things(cx, cy, W, H)) vis.push(th);
    vis.sort((p, q) => p.y - q.y);
    for (const it of vis) {
      const sx = Math.round(it.x) - cx, sy = Math.round(it.y) - cy;
      if (it.k === 0) {
        const s = it.s;
        let f = 0;
        if (s.sway) f = clamp(Math.round(2 + this.wind(it.x, it.y, t) * 2.2), 0, 4);
        else if (s.f.length === 2) f = Math.sin(t * 4 + it.ph * 3) > 1 - this.gust(it.x, it.y, t) * 1.2 ? 1 : 0;
        ctx.drawImage(s.f[f], sx - s.ax, sy - s.ay + (s.flat ? Math.round(Math.sin(t * 1.5 + it.ph) * 0.6) : 0));
      } else if (it.k === 1) this.drawTree(ctx, it.s, sx, sy, it.x, it.y, it.ph, it.a);
      else if (it.k === 3) { const [ax, ay] = fine(it.x, it.y); it.draw(ctx, ax, ay, this); }
      else { const [ax, ay] = fine(it.x, it.y); if (it === b) this.drawBear(ctx, ax, ay); else this.drawCritter(ctx, it, ax, ay); }
    }
    ctx.globalAlpha = 1;
    // behind a tree the bear shows through as a dotted version of itself
    this.seen += ((hidden ? 1 : 0) - this.seen) * 0.2;
    if (this.seen > 0.05) { ctx.globalAlpha = Math.min(1, this.seen * 1.2); const [ax, ay] = fine(b.x, b.y); this.drawBear(ctx, ax, ay, true); ctx.globalAlpha = 1; }

    // birds, butterflies, falling leaves
    for (const bd of this.birds) {
      const sx = Math.round(bd.x) - cx, sy = Math.round(bd.y - bd.z) - cy;
      if (sx < -6 || sx > W + 6 || sy < -6 || sy > H + 6) continue;
      if (bd.fly) {
        const up = Math.sin(bd.ph) > 0; ctx.fillStyle = '#1c1820';
        ctx.fillRect(sx - 2, sy + (up ? -1 : 1), 2, 1); ctx.fillRect(sx + 1, sy + (up ? -1 : 1), 2, 1); ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillStyle = bd.col; ctx.fillRect(sx, sy, 1, 1);
      } else {
        const peck = hash2(bd.ph * 7, 2) < 0.4 && bd.t < 0.25, flip = hash2(bd.ph * 5, 9) < 0.5 ? 1 : -1;
        ctx.fillStyle = '#2a2430'; ctx.fillRect(sx - 1, sy - 2, 3, 2); ctx.fillRect(sx + flip, sy - (peck ? 1 : 3), 1, 1);
        ctx.fillStyle = bd.col; ctx.fillRect(sx, sy - 1, 1, 1);
      }
    }
    for (const f of this.flies) {
      const sx = Math.round(f.x) - cx, sy = Math.round(f.y - f.z) - cy;
      if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
      ctx.fillStyle = f.col;
      if (Math.sin(f.ph * 22) > 0) { ctx.fillRect(sx - 1, sy - 1, 1, 2); ctx.fillRect(sx + 1, sy - 1, 1, 2); } else ctx.fillRect(sx, sy - 1, 1, 2);
      ctx.fillStyle = '#201820'; ctx.fillRect(sx, sy, 1, 1);
    }
    for (const l of this.leaves) if (!l.dead && l.z > 0) {
      const sx = Math.round(l.x) - cx, sy = Math.round(l.y - l.z) - cy, k = (l.ph | 0) % 3;
      ctx.fillStyle = l.col; ctx.fillRect(sx, sy, k === 0 ? 2 : 1, k === 1 ? 2 : 1); if (k === 2) ctx.fillRect(sx + 1, sy + 1, 1, 1);
    }
    for (const e of this.emotes) {
      const sx = Math.round(e.c.x) - cx - 2, sy = Math.round(e.c.y - (e.c.cub ? 15 : this.kinds[e.c.kind].ay) - 2 - e.t * 6) - cy;
      ctx.fillStyle = '#ff5a80'; ctx.fillRect(sx, sy, 2, 2); ctx.fillRect(sx + 3, sy, 2, 2); ctx.fillRect(sx, sy + 1, 5, 2); ctx.fillRect(sx + 1, sy + 3, 3, 1); ctx.fillRect(sx + 2, sy + 4, 1, 1);
      ctx.fillStyle = '#ffc0d0'; ctx.fillRect(sx, sy, 1, 1);
    }

    if (this.side) { SCR(); this.drawSideFG(ctx, camX); WLD(); }
    // glow + light
    ctx.globalCompositeOperation = 'lighter';
    if (this.glows.length) {
      ctx.fillStyle = css(P.shroom.glow);
      for (const g of this.glows) {
        const sx = (g[0] | 0) - cx, sy = (g[1] | 0) - cy;
        if (sx < -8 || sx > W + 8 || sy < -8 || sy > H + 8) continue;
        ctx.globalAlpha = 0.1 + 0.05 * Math.sin(t * 2 + g[0]);
        ctx.fillRect(sx - 5, sy - 2, 11, 5); ctx.fillRect(sx - 3, sy - 4, 7, 9); ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
    }
    ctx.fillStyle = css(P.mote);
    for (const m of this.motes) { ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(m.ph * 2.3)); ctx.fillRect(Math.round(m.x) - cx, Math.round(m.y - m.z) - cy, 1, 1); }
    for (const m of this.fire) {
      const a = Math.max(0, Math.sin(m.ph * 1.7)) ** 2, sx = Math.round(m.x) - cx, sy = Math.round(m.y - m.z) - cy;
      if (a < 0.05) continue;
      ctx.fillStyle = '#f8ff8a'; ctx.globalAlpha = a; ctx.fillRect(sx, sy, 1, 1);
      ctx.globalAlpha = a * 0.3; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
      ctx.globalAlpha = a * 0.1; ctx.fillRect(sx - 2, sy - 1, 5, 3); ctx.fillRect(sx - 1, sy - 2, 3, 5);
    }
    SCR();
    if (this.rays.length) { // the shafts are added together small, then laid over the scene once: one full-screen pass, not one each
      let rc = this.rayC; if (!rc || rc.width !== W + 2 || rc.height !== H) { rc = this.rayC = makeCanvas(W + 2, H); this.rayX = rc.getContext('2d'); this.rayX.imageSmoothingEnabled = false; }
      const rx = this.rayX; rx.globalCompositeOperation = 'source-over'; rx.globalAlpha = 1; rx.clearRect(0, 0, W + 2, H); rx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.rays.length; i++) {
        const r = this.rays[i], span = W + r.w;
        rx.globalAlpha = S.fx.rayA * (0.55 + 0.45 * Math.sin(t * 0.4 + r.ph));
        rx.drawImage(r.cv, Math.round((((r.f * span - camX * 0.2) % span) + span) % span - r.w), 0);
      }
      ctx.globalAlpha = 1; ctx.drawImage(rc, 0, 0);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.fog) ctx.drawImage(this.fog, 0, 0);
    if (S.fx.grade) { ctx.globalCompositeOperation = S.fx.grade[0]; ctx.globalAlpha = S.fx.grade[2]; ctx.fillStyle = S.fx.grade[1]; ctx.fillRect(0, 0, W + 1, H + 1); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (this.frame) {
      const r = this.frameR;
      this.frame.forEach((s, i) => this.drawTree(ctx, s, i ? W - (r * 0.2 | 0) : (r * 0.2 | 0), s.ay - s.cTop + (r * 1.15 | 0), i * 400, 0, i * 2, 1, true));
    }
    if (this.grade2) { const g = this.grade2; ctx.globalCompositeOperation = g[0]; ctx.globalAlpha = g[2]; ctx.fillStyle = g[1]; ctx.fillRect(0, 0, W + 1, H + 1); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.drawImage(this.vig, 0, 0);
    // extensions draw last, in screen art-pixels; fine(wx, wy) maps a world point to the screen
    const view = { W, H, fine, cx, cy, q, t };
    for (const e of this.ext) if (e.overlay) e.overlay(ctx, view);
  }

  drawTree(ctx, s, sx, sy, wx, wy, ph, a, noTrunk) {
    const X = sx - s.ax, Y = sy - s.ay, t = this.t, g = this.gust(wx, wy, t);
    ctx.globalAlpha = a;
    if (!noTrunk) ctx.drawImage(s.trunk, X, Y);
    for (let k = 0; k < s.layers.length; k++) {
      const L = s.layers[k], p = ph + k * 1.3;
      const dx = Math.round(Math.sin(t * 1.7 + p) * L.amp * g), dy = Math.round(Math.cos(t * 1.3 + p) * L.amp * g * 0.4);
      ctx.drawImage(L.f[Math.sin(t * 4 + p * 3) > 1 - g * 1.2 ? 1 : 0], X + dx, Y + dy);
    }
    ctx.globalAlpha = 1;
  }

  shadow(ctx, sx, sy, r) {
    ctx.fillStyle = '#000'; ctx.globalAlpha = 0.24;
    const h = Math.max(1, Math.round(r * this.ysc * 0.8));
    for (let j = -h; j <= h; j++) { const w = Math.round(r * Math.sqrt(1 - (j / (h + 0.5)) ** 2)); ctx.fillRect(sx - w, sy + j, w * 2, 1); }
    ctx.globalAlpha = 1;
  }
  dirOf(yaw) { return ((Math.round(yaw / TAU * DIRS) % DIRS) + DIRS) % DIRS; }

  dotsOf(spr) { // a see-through, dotted copy of a sprite, for a bear behind a tree
    let m = this.dots.get(spr);
    if (!m) {
      m = makeCanvas(spr.width, spr.height); const x = m.getContext('2d');
      x.drawImage(spr, 0, 0); x.globalCompositeOperation = 'destination-out';
      for (let j = 0; j < m.height; j++) for (let i = (j & 1); i < m.width; i += 2) x.fillRect(i, j, 1, 1);
      this.dots.set(spr, m);
    }
    return m;
  }
  drawBear(ctx, sx, sy, dotted) { drawPosed(this, ctx, this.bear, this.bearCs.snappy, this.bearC, sx, sy, 12, dotted); }
  drawCritter(ctx, c, sx, sy) {
    const C = this.kinds[c.kind];
    if (c.cub) return drawPosed(this, ctx, c, C, C, sx, sy, CR[c.kind].shadow, false);
    const pose = c.state === 'flee' ? 'walk' : c.state === 'graze' && c.kind !== 'deer' ? 'idle' : c.state;
    this.shadow(ctx, Math.round(sx), Math.round(sy), CR[c.kind].shadow);
    ctx.drawImage(C.sprite(this.dirOf(c.yaw), pose, (c.ph * C.frames) | 0, c.asleep), sx - C.ax, sy - C.ay);
  }

  drawSideFG(ctx, cx) {
    const { W, H, t } = this;
    const ox = -(((cx * 1.25) % this.LW) + this.LW) % this.LW;
    for (let x = ox; x < W; x += this.LW) ctx.drawImage(this.fgStrip, this.snap(x), H - 40);
    for (let i = Math.floor((cx * 1.5 - 200) / 560); i * 560 < cx * 1.5 + W + 200; i++) {
      const s = this.fgTree[((i % 2) + 2) % 2], wx = i * 560 + hash2(i, 4) * 200;
      this.drawTree(ctx, s, this.snap(wx - cx * 1.5), H + 26, wx, 0, i, 1);
    }
  }
}
