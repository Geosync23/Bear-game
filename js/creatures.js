// Animals are modelled as a handful of ellipsoids and ray-cast into tiny sprites,
// which gives every facing and walk frame from one definition.
import { Buf, ramp, rgb, tint, clamp, bayer } from './util.js';

const TAU = Math.PI * 2;

function legs(B, walk, a, defs, amp, lift, up, paw) {
  defs.forEach(([fx, sy, off]) => {
    const th = a + off * TAU;
    const sw = walk ? -Math.cos(th) * amp : 0, lf = walk ? Math.max(0, Math.sin(th)) * lift : 0;
    B(fx + sw * 0.45, sy, up[2] + lf * 0.5, up[0], up[1], up[2] + 0.2, up[3]);
    B(fx + sw + paw[4], sy, paw[2] + lf, paw[0], paw[1], paw[2] + 0.2, paw[3]);
  });
}


const TAN = ['#8a6038', '#b08450', '#d6ac76', '#ecd09e'], INK = ['#140d0b', '#1c1210', '#2c1e1a'];
const NIGHT = ['#12121a', '#20202c', '#323242', '#48485c', '#64647a'], NIGHTD = ['#0c0c12', '#181822', '#282834', '#3a3a4a'];
export const BEARS = [
  { id: 'grizzly', name: 'Grizzly', blurb: 'Big, brown, shoulder hump', out: '#22130c', bulk: 1, len: 1, head: 1, snout: 1, ear: 1, leg: 1,
    ramps: { fur: ['#3b2115', '#5b3520', '#7d4d2c', '#a2693a', '#c48c52'], furD: ['#2e1a11', '#4a2a1a', '#653c24', '#855330'], snout: TAN, dark: INK } },
  { id: 'black', name: 'Black Bear', blurb: 'Sleek, tall ears, tan muzzle', out: '#08080c', bulk: 0.93, len: 0.98, head: 0.97, snout: 1.1, ear: 1.2, leg: 1.04,
    ramps: { fur: NIGHT, furD: NIGHTD, snout: ['#7a5632', '#a47a48', '#c89c66', '#e0bc88'], dark: ['#050507', '#0a0a0e', '#16161c'] } },
  { id: 'polar', name: 'Polar Bear', blurb: 'Long neck, small ears, snow white', out: '#3a4654', bulk: 0.98, len: 1.08, head: 0.92, snout: 1.28, ear: 0.72, leg: 1.1,
    ramps: { fur: ['#8a98a8', '#b4c0cc', '#d8e0e8', '#f0f4f7', '#ffffff'], furD: ['#7a8898', '#a2aebc', '#c6d0da', '#e4eaee'], snout: ['#b4c0cc', '#d8e0e8', '#f0f4f7', '#ffffff'], dark: INK } },
  { id: 'panda', name: 'Panda', blurb: 'Round, black and white', out: '#0a0a0e', bulk: 1.06, len: 0.94, head: 1.1, snout: 0.8, ear: 1.2, leg: 0.96, band: true, patch: true,
    ramps: { fur: ['#94948c', '#c0c0b6', '#e2e2d8', '#f6f6ee', '#ffffff'], furD: NIGHTD, snout: ['#c0c0b6', '#e2e2d8', '#f6f6ee', '#ffffff'], dark: ['#050507', '#0a0a0e', '#16161c'] } },
  { id: 'moon', name: 'Moon Bear', blurb: 'Black coat, cream chest crescent, big ears', out: '#08080c', bulk: 0.96, len: 0.96, head: 1, snout: 1, ear: 1.4, leg: 1, chest: true,
    ramps: { fur: NIGHT, furD: NIGHTD, snout: ['#b89a68', '#dcc08c', '#f4e0b0', '#fff4d4'], dark: ['#050507', '#0a0a0e', '#16161c'] } },
  { id: 'cub', name: 'Honey Cub', blurb: 'Small, golden, big head and ears', out: '#3a2008', bulk: 0.9, len: 0.76, head: 1.2, snout: 0.8, ear: 1.4, leg: 0.8,
    ramps: { fur: ['#6a4018', '#946024', '#be8434', '#e0a84c', '#f6cc74'], furD: ['#543210', '#78501c', '#9c702a', '#c0903c'], snout: ['#c09a5c', '#e0c080', '#f6e0a8', '#fff2cc'], dark: INK } },
];
let BEAR = BEARS[0];
export const setBear = id => { BEAR = BEARS.find(b => b.id === id) || BEARS[0]; return BEAR; };

const MODELS = {
  bear: {
    box: [60, 52, 30, 41], frames: 8,
    get out() { return BEAR.out; },
    get ramps() { return BEAR.ramps; },
    build(pose, ph, blink) {
      const D = BEAR, p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU;
      const k = D.bulk, L = D.len, hs = D.head, sl = D.snout, es = D.ear, lg = D.leg, up = (lg - 1) * 5;
      const bob = up + (walk ? Math.sin(a * 2) * 0.5 : Math.sin(a) * 0.25), br = walk ? 1 : 1 + Math.sin(a) * 0.035;
      const hb = up + (walk ? -Math.sin(a * 2 + 0.6) * 0.5 : Math.sin(a) * 0.2);
      B(-4.6 * L, 0, 9.6 + bob, 7.4 * L, 6.6 * k, 6.4 * k * br, 'fur');
      B(1 * L, 0, 9.6 + bob, 8 * L, 6.3 * k, 6 * k * br, 'fur');
      B(5.2 * L, 0, 10.7 + bob, 6.2 * L, 6.2 * k, 6.3 * k * br, D.band ? 'furD' : 'fur');
      B(-11.4 * L, 0, 10.6 + bob, 1.6, 1.6, 1.6, 'fur');
      if (D.chest) B(9.4 * L, 0, 6.6 + bob, 2.6, 3.8 * k, 2.3, 'snout');
      const hx = 11.2 * L, hz = 10.6 + hb + (hs - 1) * 2;
      B(hx, 0, hz, 5 * hs, 4.9 * hs, 4.6 * hs, 'fur');
      const sx = hx + 4.2 * hs + (sl - 1) * 1.5;
      B(sx, 0, hz - 1.3 * hs, 3 * sl * hs, 2.4 * hs, 2.1 * hs, 'snout');
      B(sx + 2.5 * sl * hs, 0, hz - 0.7 * hs, 1.25, 1.25, 1.05, 'dark');
      for (const s of [-1, 1]) {
        B(hx - 1.6 * hs, s * 3.9 * hs, hz + 4.1 * hs, 1.7 * es, 1.6 * es, 1.8 * es, 'furD');
        if (D.patch) B(hx + 2.5 * hs, s * 3.1 * hs, hz + 1.1 * hs, 1.9, 1.6, 2, 'furD');
        B(hx + 2.7 * hs, s * 3.3 * hs, hz + 1.3 * hs, 1, 1, 1, blink ? (D.patch ? 'furD' : 'fur') : 'dark');
      }
      const lr = D.band ? 'furD' : 'fur';
      legs(B, walk, a, [[6.4 * L, 4.2 * k, 0], [-6 * L, -4.2 * k, 0], [6.4 * L, -4.2 * k, 0.5], [-6 * L, 4.2 * k, 0.5]], 3.3 * lg, 2.4, [3.3 * k, 3.1 * k, 5.2 * lg, lr], [3.4 * k, 2.9 * k, 1.6, 'furD', 0.8]);
      return p;
    },
  },
  deer: {
    box: [46, 50, 23, 42], out: '#2a1a12', frames: 8,
    ramps: {
      fur: ['#5a3620', '#84522c', '#ad763e', '#cf9a58', '#e6bd7c'],
      belly: ['#a88a62', '#d4bc90', '#f0e0bc'],
      dark: ['#1c1410', '#2a1c16', '#3a2a20'],
      antler: ['#7a6a52', '#b8a482', '#e4d6b4'],
      white: ['#c8c4b8', '#f4f0e4', '#ffffff'],
    },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU, graze = pose === 'graze';
      const bob = walk ? Math.sin(a * 2) * 0.4 : 0;
      B(0, 0, 13 + bob, 8, 3.7, 4.2, 'fur');
      B(-3, 0, 13.4 + bob, 5.4, 3.9, 4.4, 'fur');
      B(0.5, 0, 11 + bob, 6.4, 3.1, 2.8, 'belly');
      B(-8.4, 0, 14.6 + bob, 1.3, 1.3, 1.7, 'white');
      const g = graze ? 0.5 + Math.sin(a) * 0.08 : 0; // head lowers
      const hx = 10.4 + g * 3, hz = 22 - g * 17 + bob;
      B(7, 0, 16.4 - g * 3 + bob, 2.6, 2.4, 3.6, 'fur');
      B(8.4 + g * 1.6, 0, 19.3 - g * 9 + bob, 2.3, 2.1, 2.9, 'fur');
      B(hx, 0, hz, 3, 2.1, 2.1, 'fur');
      B(hx + 2.6, 0, hz - 0.8, 1.8, 1.3, 1.2, 'belly');
      B(hx + 4, 0, hz - 0.6, 0.8, 0.8, 0.7, 'dark');
      for (const s of [-1, 1]) {
        B(hx - 1.8, s * 2.4, hz + 1.7, 1, 1.5, 1.1, 'fur');
        B(hx + 0.9, s * 1.7, hz + 0.7, 0.75, 0.75, 0.75, 'dark');
        B(hx - 1.2, s * 1.4, hz + 2.8, 0.7, 0.7, 1.2, 'antler');
        B(hx - 1.6, s * 2.3, hz + 4.6, 0.7, 0.7, 1.2, 'antler');
        B(hx - 0.6, s * 3, hz + 6, 0.7, 0.7, 1, 'antler');
        B(hx - 2.6, s * 2.6, hz + 6, 0.7, 0.7, 0.9, 'antler');
      }
      legs(B, walk, a, [[5.4, 2.1, 0], [-5.6, -2.1, 0], [5.4, -2.1, 0.5], [-5.6, 2.1, 0.5]], 3, 2.2, [1.5, 1.4, 5.4, 'fur'], [1.05, 1.05, 3.2, 'dark', 0.3]);
      return p;
    },
  },
  rabbit: {
    box: [22, 24, 11, 19], out: '#2a2018', frames: 4,
    ramps: {
      fur: ['#6a5644', '#927a60', '#b89c7c', '#d8c09c'],
      white: ['#c8c4b8', '#f4f0e4', '#ffffff'],
      dark: ['#1c1410', '#1c1410'],
    },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU;
      const hop = walk ? Math.max(0, Math.sin(a)) * 3.2 : 0, st = walk ? Math.sin(a) * 0.8 : 0;
      B(0, 0, 3.4 + hop, 4 + st, 2.8, 3, 'fur');
      B(-1.4, 0, 3.8 + hop, 3.2, 2.9, 3.2, 'fur');
      B(-4.3, 0, 4.2 + hop, 1.3, 1.3, 1.3, 'white');
      B(3.8 + st, 0, 5.6 + hop, 2.4, 2.1, 2.1, 'fur');
      for (const s of [-1, 1]) {
        B(3 + st, s * 0.9, 9 + hop, 0.9, 0.7, 2.6, 'fur');
        B(5.2 + st, s * 1.4, 6.1 + hop, 0.6, 0.6, 0.6, 'dark');
        B(2.4 + st * 2, s * 1.6, 0.9 + hop * 0.7, 1.4, 1, 0.9, 'fur');
        B(-2.6 - st * 2, s * 2, 0.9 + hop * 0.8, 2, 1.1, 0.9, 'fur');
      }
      return p;
    },
  },
  fox: {
    box: [44, 34, 22, 27], out: '#2a140c', frames: 8,
    ramps: {
      fur: ['#7a2c12', '#a8441a', '#d4642a', '#f08a3c', '#ffb060'],
      white: ['#c0b8a8', '#ece4d4', '#ffffff'],
      dark: ['#1c1210', '#2c1a14', '#3c241a'],
    },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU;
      const bob = walk ? Math.sin(a * 2) * 0.4 : Math.sin(a) * 0.15, tw = Math.sin(a) * 1.2;
      B(0, 0, 6.6 + bob, 6.4, 2.8, 2.9, 'fur');
      B(1, 0, 5.4 + bob, 4.6, 2.2, 1.9, 'white');
      B(-8.4, tw * 0.5, 6.6 + bob, 4, 1.9, 1.9, 'fur');
      B(-11.8, tw, 6.9 + bob, 2, 1.5, 1.5, 'white');
      B(7.4, 0, 8.6 + bob, 2.8, 2.5, 2.3, 'fur');
      B(10.2, 0, 7.7 + bob, 1.9, 1.2, 1, 'white');
      B(11.8, 0, 7.9 + bob, 0.75, 0.75, 0.7, 'dark');
      for (const s of [-1, 1]) {
        B(6.6, s * 1.7, 11.3 + bob, 0.9, 1, 1.6, 'dark');
        B(9.2, s * 1.6, 9.3 + bob, 0.7, 0.7, 0.7, 'dark');
      }
      legs(B, walk, a, [[4.2, 1.7, 0], [-4.4, -1.7, 0], [4.2, -1.7, 0.5], [-4.4, 1.7, 0.5]], 2.6, 1.8, [1.2, 1.1, 2.8, 'fur'], [1, 0.95, 1.6, 'dark', 0.3]);
      return p;
    },
  },
};

export const DIRS = 16;
export const modelOf = kind => MODELS[kind];

export class Creature {
  constructor(kind, S) {
    this.m = MODELS[kind]; this.kind = kind; this.S = S; this.cache = new Map();
    const tm = S.creatureTint || [1, 1, 1];
    this.ramps = {};
    for (const k in this.m.ramps) this.ramps[k] = ramp(this.m.ramps[k]).map(c => tint(c, tm));
    this.out = tint(rgb(this.m.out), tm);
    this.frames = this.m.frames;
    this.pitch = Math.asin(S.ysc);
    [this.w, this.h, this.ax, this.ay] = this.m.box;
  }
  sprite(dir, pose, frame, blink = false) {
    const key = dir + pose + frame + (blink ? 'b' : '');
    let s = this.cache.get(key);
    if (!s) { s = this.render(dir / DIRS * TAU, pose, frame / this.frames, blink); this.cache.set(key, s); }
    return s;
  }
  render(yaw, pose, ph, blink) {
    const parts = this.m.build(pose, ph, blink), { w, h, ax, ay } = this, S = this.S;
    const c = Math.cos(yaw), s = Math.sin(yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    // direction toward camera in model space, light in view space
    const Dx = cp * s, Dy = cp * c, Dz = sp;
    let Lx = S.light[0] * 0.75, Ly = 0.35, Lz = 0.8; const ln = Math.hypot(Lx, Ly, Lz); Lx /= ln; Ly /= ln; Lz /= ln;
    const buf = new Buf(w, h), depth = new Float32Array(w * h).fill(-1e9), pid = new Int16Array(w * h).fill(-1);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const sx = px + 0.5 - ax, sy = py + 0.5 - ay;
      const xr = sx, yr = sy * sp, zz = -sy * cp;
      const Ax = xr * c + yr * s, Ay = -xr * s + yr * c;
      let best = -1e9, bi = -1, bn = null;
      for (let i = 0; i < parts.length; i++) {
        const P = parts[i];
        const qx = (Ax - P[0]) / P[3], qy = (Ay - P[1]) / P[4], qz = (zz - P[2]) / P[5];
        const dx = Dx / P[3], dy = Dy / P[4], dz = Dz / P[5];
        const a = dx * dx + dy * dy + dz * dz, b = qx * dx + qy * dy + qz * dz, cc = qx * qx + qy * qy + qz * qz - 1;
        const disc = b * b - a * cc;
        if (disc < 0) continue;
        const t = (-b + Math.sqrt(disc)) / a;
        if (t > best) { best = t; bi = i; bn = [(qx + t * dx) / P[3], (qy + t * dy) / P[4], (qz + t * dz) / P[5]]; }
      }
      if (bi < 0) continue;
      const nl = Math.hypot(bn[0], bn[1], bn[2]);
      const nx = (bn[0] * c - bn[1] * s) / nl, ny = (bn[0] * s + bn[1] * c) / nl, nz = bn[2] / nl;
      const r = this.ramps[parts[bi][6]];
      let v = 0.5 + 0.5 * (nx * Lx + ny * Ly + nz * Lz);
      v = (v - 0.67) * 1.7 + 0.5 + (S.flat ? 0 : (bayer(px, py) - 0.5) * 0.1);
      buf.px(px, py, r[clamp(Math.floor(v * r.length), 0, r.length - 1)]);
      depth[px + py * w] = best; pid[px + py * w] = bi;
    }
    // darken creases where one body part sits well in front of another
    for (let py = 0; py < h - 1; py++) for (let px = 1; px < w - 1; px++) {
      const i = px + py * w;
      if (pid[i] < 0) continue;
      for (const j of [i + 1, i - 1, i + w]) {
        if (pid[j] >= 0 && pid[j] !== pid[i] && depth[j] - depth[i] > 2.2) { buf.d[i] = this.ramps[parts[pid[i]][6]][0]; break; }
      }
    }
    buf.outline(this.out);
    return buf.toCanvas();
  }
}
