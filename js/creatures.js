// Animals are modelled as a handful of ellipsoids (or boxes) and ray-cast into tiny
// sprites, which gives every facing and walk frame from one definition. The bear
// comes in ten art styles: each changes proportions, how the ray-cast result is
// turned into pixels (outline, tones, texture, pixel size) and how it moves.
import { Buf, ramp, rgb, tint, clamp, bayer, hash2 } from './util.js';
import { bearParts, mixParts, poseFrames } from './rig.js';

const TAU = Math.PI * 2;

function legs(B, walk, a, defs, amp, lift, up, paw) {
  defs.forEach(([fx, sy, off]) => {
    const th = a + off * TAU;
    const sw = walk ? -Math.cos(th) * amp : 0, lf = walk ? Math.max(0, Math.sin(th)) * lift : 0;
    B(fx + sw * 0.45, sy, up[2] + lf * 0.5, up[0], up[1], up[2] + 0.2, up[3]);
    B(fx + sw + paw[4], sy, paw[2] + lf, paw[0], paw[1], paw[2] + 0.2, paw[3]);
  });
}

const GAIT = { frames: 8, swing: 1, lift: 1, bob: 1, head: 1, roll: 0, hop: 0, bound: false, stride: 25, speed: 1, breathe: 1, sniff: 0, idleRate: 1, step: false };
const INK = ['#140d0b', '#1c1210', '#2c1e1a'];

function stdBear(D, pose, ph, blink) {
  if (D.body === 'level') return bearParts(D, pose, ph, blink); // the game's bears: every pose lives in rig.js
  const G = D.gait, p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU;
  const k = D.bulk, L = D.len, hs = D.head, sl = D.snout, es = D.ear, lg = D.leg, ey = D.eye || 1, up = (lg - 1) * 5;
  const hop = walk && G.hop ? Math.abs(Math.sin(a)) * G.hop : 0;
  const bob = up + hop + (walk ? Math.sin(a * 2) * 0.5 * G.bob : Math.sin(a) * 0.25 * G.breathe);
  const br = walk ? 1 : 1 + Math.sin(a) * 0.035 * G.breathe, roll = walk ? Math.sin(a) * G.roll : 0;
  const hb = up + hop + (D.headLow || 0) + (walk ? -Math.sin(a * 2 + 0.6) * 0.5 * G.head : Math.sin(a) * 0.2 + Math.sin(a * 3) * G.sniff);
  const body = D.body || 'dip';
  if (pose === 'sit' || pose === 'stand' || pose === 'lie') { // resting and upright poses share one head
    const s1 = Math.sin(a) * 0.25 * G.breathe, eyeR = D.ramps.eye ? 'eye' : 'dark';
    const head = (hx, hz, tilt = 0) => {
      B(hx, 0, hz, 5 * hs, 4.9 * hs, 4.6 * hs, 'fur');
      const sx = hx + 4.2 * hs + (sl - 1) * 1.5;
      B(sx, 0, hz - 1.3 * hs + tilt, 3 * sl * hs, 2.4 * hs, 2.1 * hs, 'snout');
      B(sx + 2.5 * sl * hs, 0, hz - 0.7 * hs + tilt, 1.25, 1.25, 1.05, 'dark');
      for (const s of [-1, 1]) {
        B(hx - 1.6 * hs, s * 3.9 * hs, hz + 4.1 * hs, 1.7 * es, 1.6 * es, 1.8 * es, 'furD');
        B(hx + 2.7 * hs, s * 3.3 * hs, hz + 1.3 * hs, ey, ey, ey, blink ? 'fur' : eyeR, 'eye');
      }
    };
    if (pose === 'sit') {
      B(-4.5 * L, 0, 6.6, 7 * L, 6.7 * k, 6.2 * k, 'fur'); B(0.2 * L, 0, 9.4 + s1, 7.2 * L, 6.4 * k, 6.5 * k * br, 'fur'); B(3.8 * L, 0, 12.6 + s1, 6 * L, 6.2 * k, 6.3 * k * br, 'fur');
      B(-10.6 * L, 0, 5, 1.6, 1.6, 1.6, 'fur');
      head(7.6 * L, 17.4 + s1 + (hs - 1) * 2);
      for (const s of [-1, 1]) {
        B(5.6 * L, s * 3.7 * k, 6.2, 2.7 * k, 2.6 * k, 6, 'fur'); B(6.6 * L, s * 3.7 * k, 1.6, 3.3 * k, 2.8 * k, 1.8, 'furD');
        B(-3.6 * L, s * 5.2 * k, 4.4, 4.6 * k, 3.3 * k, 4.3 * k, 'fur'); B(-0.6 * L, s * 5.8 * k, 1.7, 3.8 * k, 2.7 * k, 1.8, 'furD');
      }
    } else if (pose === 'stand') {
      for (const s of [-1, 1]) { B(-1 * L, s * 3.7 * k, 4.6, 3.3 * k, 3 * k, 5.4, 'fur'); B(0.6 * L, s * 3.7 * k, 1.5, 3.7 * k, 2.9 * k, 1.6, 'furD'); }
      B(-1.2 * L, 0, 10.4, 6.4 * k, 6.6 * k, 6.6 * k, 'fur'); B(-0.4 * L, 0, 16.4 + s1, 6 * k, 6.4 * k, 6.6 * k * br, 'fur'); B(0.6 * L, 0, 21.6 + s1, 5.7 * k, 6.1 * k, 5.8 * k * br, 'fur');
      B(-6.4 * k, 0, 8, 1.6, 1.6, 1.6, 'fur');
      for (const s of [-1, 1]) { B(4.4 * k, s * 5 * k, 19.6 + s1, 3.2 * k, 2.5 * k, 2.8 * k, 'fur'); B(6.6 * k, s * 4.7 * k, 17.6 + s1, 2.5 * k, 2.3 * k, 2.5 * k, 'furD'); }
      head(3 * L, 28 + s1 + Math.sin(a * 3) * 0.3 + (hs - 1) * 2);
    } else {
      B(-4.6 * L, 0, 5.1, 7.4 * L, 6.9 * k, 5 * k * br, 'fur'); B(0.5 * L, 0, 5.3, 8.5 * L, 6.9 * k, 5 * k * br, 'fur'); B(5.2 * L, 0, 5.2, 6.4 * L, 6.6 * k, 4.9 * k * br, 'fur');
      B(-11.4 * L, 0, 5.4, 1.6, 1.6, 1.6, 'fur');
      head(10.6 * L, 5 + (hs - 1) * 2 + s1 * 0.5, -0.4);
      for (const s of [-1, 1]) { B(9.4 * L, s * 5 * k, 1.4, 4.4 * k, 2.6 * k, 1.5, 'furD'); B(-7.4 * L, s * 5.6 * k, 1.5, 4 * k, 2.8 * k, 1.6, 'furD'); }
    }
    return p;
  }
  if (body === 'level') { // three spheres whose tops line up
    B(-4.6 * L, -roll * 0.5, 9.8 + bob, 7.4 * L, 6.5 * k, 6.3 * k * br, 'fur');
    B(0.5 * L, 0, 10 + bob, 8.5 * L, 6.5 * k, 6.2 * k * br, 'fur');
    B(5.2 * L, roll * 0.5, 10 + bob, 6.4 * L, 6.3 * k, 6.2 * k * br, 'fur');
  } else if (body === 'one') { // a single long body with a chest inside it
    B(0, 0, 9.9 + bob, 12.2 * L, 6.5 * k, 6.3 * k * br, 'fur');
    B(5.4 * L, roll * 0.4, 9.7 + bob, 6 * L, 6.3 * k, 6 * k * br, 'fur');
  } else if (body === 'hump') { // tall shoulders sloping evenly down to the rump
    B(-5 * L, -roll * 0.5, 9.6 + bob, 7 * L, 6.5 * k, 6.2 * k * br, 'fur');
    B(-2 * L, -roll * 0.2, 10.2 + bob, 7.2 * L, 6.4 * k, 6.3 * k * br, 'fur');
    B(1.5 * L, 0, 10.8 + bob, 7.4 * L, 6.4 * k, 6.4 * k * br, 'fur');
    B(5.5 * L, roll * 0.5, 11.6 + bob, 6.4 * L, 6.2 * k, 6.7 * k * br, 'fur');
  } else {
    B(-4.6 * L, -roll, 9.6 + bob, 7.4 * L, 6.6 * k, 6.4 * k * br, 'fur');
    B(1 * L, 0, 9.6 + bob, 8 * L, 6.3 * k, 6 * k * br, 'fur');
    B(5.2 * L, roll, 10.7 + bob, 6.2 * L, 6.2 * k, 6.3 * k * br, D.saddle ? 'accent' : 'fur');
  }
  B(-11.4 * L, -roll, 10.6 + bob, 1.6, 1.6, 1.6, 'fur');
  if (D.belly) B(0.5 * L, 0, 7.4 + bob, 7 * L, 5.4 * k, 4.4 * k, 'snout');
  const eat = pose === 'eat' ? 6.4 + Math.sin(a * 4) * 0.7 : 0;
  const hx = 11.2 * L - eat * 0.25, hy = roll * 1.2, hz = 10.6 + hb + (hs - 1) * 2 - eat;
  B(hx, hy, hz, 5 * hs, 4.9 * hs, 4.6 * hs, 'fur');
  const sx = hx + 4.2 * hs + (sl - 1) * 1.5;
  B(sx, hy, hz - 1.3 * hs, 3 * sl * hs, 2.4 * hs, 2.1 * hs, 'snout');
  B(sx + 2.5 * sl * hs, hy, hz - 0.7 * hs, 1.25, 1.25, 1.05, 'dark');
  const eyeR = D.ramps.eye ? 'eye' : 'dark';
  for (const s of [-1, 1]) {
    B(hx - 1.6 * hs, hy + s * 3.9 * hs, hz + 4.1 * hs, 1.7 * es, 1.6 * es, 1.8 * es, 'furD');
    B(hx + 2.7 * hs, hy + s * 3.3 * hs, hz + 1.3 * hs, ey, ey, ey, blink ? 'fur' : eyeR, 'eye');
  }
  const pairs = G.pairs || (G.bound ? [0, 0.5, 0, 0.5] : [0, 0, 0.5, 0.5]);
  legs(B, walk, a, [[6.4 * L, 4.2 * k, pairs[0]], [-6 * L, -4.2 * k, pairs[1]], [6.4 * L, -4.2 * k, pairs[2]], [-6 * L, 4.2 * k, pairs[3]]],
    3.3 * lg * G.swing, 2.4 * G.lift, [3.3 * k, 3.1 * k, 5.2 * lg, D.darkLegs ? 'furD' : 'fur'], [3.4 * k, 2.9 * k, 1.6, 'furD', 0.8]);
  return p;
}

function voxBear(D, pose, ph, blink) {
  const G = D.gait, p = [], B = (...v) => p.push([...v, 'box']), walk = pose === 'walk', a = ph * TAU;
  const br = walk ? 0 : Math.sin(a) * 0.3;
  B(-1, 0, 10.5 + br * 0.5, 10, 5.5, 5 + br * 0.5, 'fur');
  B(12.5, 0, 12.5 + br, 4.5, 4.5, 4.5, 'fur');
  B(18, 0, 11 + br, 2, 2.4, 1.9, 'snout');
  B(20.2, 0, 12 + br, 0.7, 1.2, 0.8, 'dark');
  B(-11.6, 0, 12, 1, 1.5, 1.5, 'furD');
  for (const s of [-1, 1]) {
    B(11, s * 3.3, 18 + br, 1.2, 1.4, 1.2, 'furD');
    B(16.9, s * 2.6, 13.6 + br, 0.4, 0.9, 0.9, blink ? 'fur' : 'dark');
  }
  [[6.5, 3.2, 0], [-7.5, -3.2, 0], [6.5, -3.2, 0.5], [-7.5, 3.2, 0.5]].forEach(([fx, sy, off]) => {
    const th = a + off * TAU, sw = walk ? -Math.cos(th) * 3.6 * G.swing : 0, lf = walk ? Math.max(0, Math.sin(th)) * 2 : 0;
    B(fx + sw, sy, 3.2 + lf, 2.5, 2.3, 3.4, 'furD');
  });
  return p;
}

// The ten bear art styles. `look` drives the pixel conversion, `gait` the motion.
export const BEARS = [
  { id: 'clay', name: 'Soft Clay', blurb: 'No outline, soft rounded shading. Heavy lumbering sway.', ref: 'your isometric bear',
    bulk: 1.12, len: 0.92, head: 1.05, snout: 0.95, ear: 1, leg: 0.9, out: '#3a2018',
    look: { outline: 'none', fur: 'strand', furAmt: 0.22, dither: 0.06 }, gait: { roll: 1.3, bob: 0.8, head: 0.6, stride: 30, speed: 0.85 },
    ramps: { fur: ['#58362a', '#744634', '#8e553c', '#a46546', '#b87856', '#cc9068'], furD: ['#4a2c22', '#643c2e', '#7c4c38', '#925c40'], snout: ['#8a6a50', '#b08a68', '#cfa983', '#e0c09a'], dark: INK } },
  { id: 'outline', name: 'Storybook Outline', blurb: 'Bold dark outline, three flat tones. Snappy four-frame walk.', ref: 'your side-view bear',
    bulk: 1.04, len: 1, head: 1, snout: 1, ear: 1.1, leg: 1, out: '#1a0e08',
    look: { outline: 'full', dither: 0 }, gait: { frames: 4, swing: 1.15, bob: 1.1, step: true },
    ramps: { fur: ['#6a3a1c', '#96552a', '#b87038'], furD: ['#4a260f', '#6a3a1c', '#96552a'], snout: ['#b87038', '#dca060'], dark: ['#1a0e08'], tongue: ['#c04a62', '#e8788c'] } },
  { id: 'mini', name: 'Mini Flat', blurb: 'Tiny, flat colour blocks, no shading. Two-frame patter.', ref: 'your tiny flat bear',
    bulk: 1.05, len: 0.95, head: 1.05, snout: 1.05, ear: 1, leg: 1.05, out: '#3a2420', saddle: true, darkLegs: true,
    look: { outline: 'none', flat: true, scale: 0.62, crease: false, dither: 0 }, gait: { frames: 2, stride: 11, bob: 1.6, swing: 1.2, step: true, idleRate: 0.6 },
    ramps: { fur: ['#c8a084'], furD: ['#6c3c30'], snout: ['#ecd4b0'], accent: ['#d2622c'], dark: ['#2c2c50'] } },
  { id: 'fluffy', name: 'Fluffy Cub', blurb: 'Shaggy textured fur, big shiny eyes. Bouncy bounding hop.', ref: 'your fluffy front-facing cub',
    bulk: 1.02, len: 0.76, head: 1.3, snout: 0.75, ear: 1.4, leg: 0.86, eye: 1.5, out: '#3a1a08',
    look: { outline: 'ragged', fur: 'noise', furAmt: 0.42, dither: 0.12, shine: true }, gait: { frames: 6, bound: true, hop: 2.6, bob: 0, stride: 20, speed: 1.1, breathe: 1.6 },
    ramps: { fur: ['#5a2c10', '#7a3e16', '#9a5420', '#b46a2c', '#c8803a'], furD: ['#3e1c0a', '#5a2c10', '#7a3e16', '#93501e'], snout: ['#c89a60', '#e0b880', '#f0d0a0'], dark: ['#000000', '#0a0604'] } },
  { id: 'chunky', name: '8-bit Chunky', blurb: 'Double-size pixels, three colours. Two-frame retro stomp.', ref: 'retro take',
    bulk: 1.05, len: 0.98, head: 1.08, snout: 1, ear: 1.2, leg: 1, eye: 1.3, out: '#201008',
    look: { outline: 'full', px: 2, dither: 0, crease: false }, gait: { frames: 2, stride: 16, bob: 1.5, step: true, idleRate: 0.6 },
    ramps: { fur: ['#7a3a10', '#b8642a', '#e8a060'], furD: ['#4a2008', '#7a3a10', '#b8642a'], snout: ['#e8a060', '#ffd8a0'], dark: ['#201008'] } },
  { id: 'painterly', name: '16-bit Painterly', blurb: 'Dithered, hue-shifted fur, realistic build. Smooth twelve-frame stride, sniffs when idle.', ref: 'matches the forest art',
    bulk: 1, len: 1.04, head: 0.96, snout: 1.18, ear: 0.9, leg: 1.04, out: '#1a0e1a',
    look: { outline: 'select', fur: 'strand', furAmt: 0.14, dither: 0.42, scale: 1.1 }, gait: { frames: 12, bob: 0.6, roll: 0.6, head: 0.9, stride: 27, sniff: 0.5 },
    ramps: { fur: ['#2e1a2e', '#4a2630', '#6e3a2c', '#96562c', '#be7c34', '#e0a850', '#f6d47c'], furD: ['#241426', '#3c1e2a', '#5a2e28', '#7c4628', '#9c6230'], snout: ['#8a6048', '#b88a60', '#deb888', '#f6dcb0'], dark: INK } },
  { id: 'shadow', name: 'Shadow & Rim', blurb: 'Dark silhouette, golden rim light, glowing eyes. Low slow prowl.', ref: 'your dark backlit forests',
    bulk: 1, len: 1.04, head: 1, snout: 1.1, ear: 1.1, leg: 1, eye: 1.1, headLow: -2.2, out: '#05070a',
    look: { outline: 'rim', rimCol: '#ffcf70', dither: 0.05, crease: false }, gait: { bob: 0.3, lift: 0.6, head: 0.3, stride: 31, speed: 0.8 },
    ramps: { fur: ['#0a0e14', '#10161e', '#18202c'], furD: ['#070a10', '#0c1118', '#121924'], snout: ['#18202c', '#222e40'], dark: ['#05070a'], eye: ['#ffd060'] } },
  { id: 'plush', name: 'Plush Toy', blurb: 'Round teddy shapes, cream belly, button eyes. Side-to-side waddle.', ref: 'cosy take',
    bulk: 1.14, len: 0.8, head: 1.26, snout: 0.7, ear: 1.5, leg: 0.76, eye: 1.3, belly: true, out: '#6a3c18',
    look: { outline: 'full', dither: 0, shine: true }, gait: { frames: 6, roll: 2.2, bob: 1.1, swing: 0.7, stride: 16, speed: 0.8, breathe: 1.4 },
    ramps: { fur: ['#b07840', '#cc9450', '#e4b068', '#f4cc88'], furD: ['#8e5c2c', '#b07840', '#cc9450'], snout: ['#e8d0a0', '#f8e8c4', '#fff6dc'], dark: ['#201410'] } },
  { id: 'voxel', name: 'Voxel Block', blurb: 'Built from cubes, one flat tone per face. Stiff toy-soldier march.', ref: 'blocky take',
    out: '#20120a', build: voxBear,
    look: { outline: 'none', dither: 0, crease: false, hard: true }, gait: { frames: 4, swing: 1.3, step: true, idleRate: 0.7 },
    ramps: { fur: ['#5a3420', '#7c4a2a', '#a2663a', '#c08448'], furD: ['#3e2416', '#5a3420', '#7c4a2a', '#96603a'], snout: ['#b89060', '#d8b480', '#f0d4a4'], dark: ['#18100c'] } },
  { id: 'sketch', name: 'Ink Sketch', blurb: 'Paper-white with a wobbling hand-drawn line and hatching. The line boils even standing still.', ref: 'hand-drawn take',
    bulk: 1.04, len: 0.98, head: 1.05, snout: 1, ear: 1.1, leg: 1, out: '#2a2420',
    look: { outline: 'boil', fur: 'hatch', dither: 0, crease: false }, gait: { frames: 6, bob: 0.9, stride: 22, step: true, idleRate: 3 },
    ramps: { fur: ['#d8cdb4', '#efe6d0', '#fbf6e8'], furD: ['#c8bca0', '#e0d6bc', '#efe6d0'], snout: ['#efe6d0', '#fffdf4'], dark: ['#2a2420'] } },
];
for (const b of BEARS) b.gait = Object.assign({}, GAIT, b.gait);
// The chosen look is Storybook Outline; these are the body builds and walk cycles to compare.
export const BODIES = [
  { id: 'dip', name: 'A. Current', blurb: 'Three spheres, dips behind the shoulders' },
  { id: 'level', name: 'B. Level back', blurb: 'Three spheres, tops lined up' },
  { id: 'one', name: 'C. One-piece', blurb: 'Single long body, one clean arc' },
  { id: 'hump', name: 'D. Grizzly hump', blurb: 'Tall shoulders, even slope to the rump' },
];
export const WALKS = [
  { id: 'snappy', name: '1. Snappy', blurb: '4 frames, current', gait: { frames: 4, swing: 1.15, bob: 1.1, step: true } },
  { id: 'lumber', name: '2. Lumber', blurb: '8 frames, rolling sway', gait: { frames: 8, roll: 1, bob: 0.7, head: 0.8, stride: 28, speed: 0.9 } },
  { id: 'amble', name: '3. Real amble', blurb: '12 frames, one foot at a time', gait: { frames: 12, pairs: [0.25, 0.5, 0.75, 0], roll: 0.7, bob: 0.4, head: 1.1, stride: 30, speed: 0.9, sniff: 0.4 } },
  { id: 'trot', name: '4. Bouncy trot', blurb: '6 frames, springy', gait: { frames: 6, hop: 1.8, bob: 0, swing: 1.25, lift: 1.4, stride: 22, speed: 1.15, breathe: 1.5, step: true } },
];
const BASE = BEARS.find(b => b.id === 'outline'), combos = {};
let BEAR = BASE;
export function setBear(body, walk) {
  const bo = BODIES.find(b => b.id === body) || BODIES[0], wa = WALKS.find(w => w.id === walk) || WALKS[0], key = bo.id + '/' + wa.id;
  if (!combos[key]) combos[key] = Object.assign({}, BASE, { id: key, body: bo.id, gait: Object.assign({}, GAIT, wa.gait) });
  return (BEAR = combos[key]);
}
setBear('dip', 'snappy');

const MODELS = {
  bear: {
    box: [60, 52, 30, 41],
    get frames() { return BEAR.gait.frames; },
    get out() { return BEAR.out; },
    get ramps() { return BEAR.ramps; },
    get look() { return BEAR.look; },
    get gait() { return BEAR.gait; },
    get design() { return BEAR; },
    build(pose, ph, blink, D = BEAR) { return (D.build || stdBear)(D, pose, ph, blink); },
    mix(from, to, t, blink, D = BEAR) { return mixParts(D, from, to, t, blink); },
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

// Two cubs built from the mother's design: shorter, big-headed, bouncy.
const cubD = (fur, furD) => Object.assign({}, BASE, { id: 'cub', body: 'level', len: 0.74, head: 1.24, ear: 1.4, leg: 0.82, bulk: 0.92, snout: 0.8, eye: 1.1,
  look: Object.assign({}, BASE.look, { scale: 0.64 }), ramps: Object.assign({}, BASE.ramps, { fur, furD }),
  gait: Object.assign({}, GAIT, { frames: 6, hop: 2.2, bob: 0, swing: 1.2, lift: 1.3, stride: 13, step: true, breathe: 1.5 }) });
[cubD(BASE.ramps.fur, BASE.ramps.furD), cubD(['#7e4c28', '#aa6c36', '#cf8e4c'], ['#5c3619', '#7e4c28', '#aa6c36'])].forEach((D, i) => {
  MODELS['cub' + i] = { box: MODELS.bear.box, frames: D.gait.frames, out: D.out, ramps: D.ramps, look: D.look, gait: D.gait, design: D, build: (pose, ph, blink, d = D) => stdBear(d, pose, ph, blink), mix: (from, to, t, blink, d = D) => mixParts(d, from, to, t, blink) };
});

// ----- small meadow life (life.js): ducks, squirrels, frogs, songbirds, a hedgehog
const birdM = (fur, chest) => ({
  box: [18, 18, 9, 14], out: '#241a16', frames: 4, look: { scale: 1.3 },
  ramps: { fur, chest, dark: ['#1a1412', '#2a201c'], bill: ['#c88a20', '#f0b840'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', fly = pose === 'fly';
    const hop = walk ? Math.max(0, Math.sin(a * 2)) * 1.6 : 0, pk = pose === 'idle' && Math.sin(a) > 0.72 ? 1 : 0;
    B(0, 0, 2.9 + hop, 2.5, 2.1, 2.1, 'fur');
    B(0.9, 0, 2.5 + hop, 2, 1.8, 1.7, 'chest');
    B(-3 + pk * 0.4, 0, 3.4 + hop + pk * 1.4, 1.7, 0.9, 0.6, 'dark');
    const hx = 1.9 + pk * 1.3, hz = 5.1 + hop - pk * 2.2;
    B(hx, 0, hz, 1.7, 1.6, 1.6, 'fur');
    B(hx + 1.7, 0, hz - 0.2 - pk * 0.5, 0.9, 0.5, 0.45, 'bill');
    for (const s of [-1, 1]) {
      B(hx + 0.7, s * 1.25, hz + 0.3, 0.45, 0.45, 0.45, 'dark');
      if (fly) B(-0.2, s * (2.6 + Math.sin(a * 2) * 0.6), 3.4 + Math.sin(a * 2) * 2.2, 1.7, 1.9, 0.5, 'dark');
      else B(-0.5, s * 1.9, 3 + hop, 1.9, 0.6, 1.3, 'dark');
    }
    return p;
  },
});
Object.assign(MODELS, {
  duck: {
    box: [26, 24, 13, 20], out: '#2a1c12', frames: 4,
    ramps: { fur: ['#5c4228', '#84643c', '#ac8854', '#d0b078'], wing: ['#3e2c1c', '#5c4228', '#84643c'], dark: ['#1c1410', '#2a1e18'], bill: ['#c06a14', '#ee9626', '#ffc050'], white: ['#c8c0b0', '#f2ece0'] },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk';
      const roll = walk ? Math.sin(a) * 0.7 : 0, bob = walk ? Math.abs(Math.sin(a)) * 0.6 : Math.sin(a) * 0.12, look = pose === 'count' ? Math.sin(a * 2) * 1.6 : 0;
      B(0, roll, 4.4 + bob, 5.2, 3.3, 3.1, 'fur');
      B(0.6, roll, 3.4 + bob, 4.2, 2.8, 2.2, 'white');
      B(-5, roll, 5.6 + bob, 2, 1.5, 1.5, 'wing');
      B(3.5, roll, 7.4 + bob, 1.7, 1.6, 2.5, 'fur');
      B(4.5, roll + look, 9.9 + bob, 2.2, 2, 2, 'fur');
      B(6.8, roll + look * 1.4, 9.5 + bob, 1.6, 1.15, 0.6, 'bill');
      for (const s of [-1, 1]) {
        B(5.4, roll + look + s * 1.6, 10.5 + bob, 0.55, 0.55, 0.55, 'dark');
        B(-0.6, roll + s * 2.7, 5 + bob, 3.5, 1, 2.1, 'wing');
        B(0.8 + (walk ? Math.sin(a + (s > 0 ? 0 : Math.PI)) * 1.6 : 0), s * 1.3, 0.7 + (walk ? Math.max(0, Math.cos(a + (s > 0 ? 0 : Math.PI))) * 0.8 : 0), 1.3, 0.9, 0.6, 'bill');
      }
      return p;
    },
  },
  duckling: {
    box: [14, 14, 7, 11], out: '#3a2a10', frames: 4,
    ramps: { fur: ['#b8861c', '#e6b62e', '#ffdc54', '#fff29a'], dark: ['#3a2a14', '#5c4420'], bill: ['#c06a14', '#ee9626'] },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk';
      const hop = walk ? Math.abs(Math.sin(a)) * 1.1 : Math.sin(a) * 0.1, roll = walk ? Math.sin(a) * 0.5 : 0;
      B(0, roll, 2.5 + hop, 2.5, 2.1, 2.1, 'fur');
      B(-2.2, roll, 3.2 + hop, 1, 0.9, 0.9, 'fur');
      B(1.8, roll, 5 + hop, 1.8, 1.7, 1.7, 'fur');
      B(3.5, roll, 4.7 + hop, 0.9, 0.7, 0.4, 'bill');
      for (const s of [-1, 1]) { B(2.5, roll + s * 1.25, 5.4 + hop, 0.42, 0.42, 0.42, 'dark'); B(-0.3, roll + s * 1.9, 2.7 + hop, 1.4, 0.5, 1, 'dark'); }
      return p;
    },
  },
  squirrel: {
    box: [26, 26, 13, 21], out: '#2a140c', frames: 4,
    ramps: { fur: ['#6e2e14', '#9a4a1e', '#c46c2c', '#e69044'], tail: ['#8a3c18', '#b85e26', '#e08a3c', '#ffb868'], white: ['#c8bca8', '#f2e8d8'], dark: ['#1c1210', '#2a1a14'] },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk';
      if (walk) { // bounding run, tail streaming
        const hop = Math.max(0, Math.sin(a)) * 2.6, st = Math.sin(a) * 0.9;
        B(0, 0, 3.2 + hop, 4 + st * 0.5, 2.2, 2.2, 'fur');
        B(0.6, 0, 2.5 + hop, 3, 1.8, 1.5, 'white');
        B(4.5 + st, 0, 4.6 + hop, 2.1, 1.9, 1.9, 'fur');
        B(6.3 + st, 0, 4.2 + hop, 0.6, 0.6, 0.5, 'dark');
        B(-4.8, 0, 4.8 + hop * 1.1, 2.4, 1.6, 1.8, 'tail');
        B(-7.6, 0, 6.6 + hop * 1.2 - st, 2.4, 1.8, 2.1, 'tail');
        for (const s of [-1, 1]) {
          B(4.2 + st, s * 1.2, 6.6 + hop, 0.6, 0.6, 1, 'fur'); B(5.2 + st, s * 1.4, 5 + hop, 0.5, 0.5, 0.5, 'dark');
          B(2.6 + st * 2, s * 1.4, 0.8 + hop * 0.6, 1.1, 0.8, 0.8, 'fur'); B(-2.6 - st * 2, s * 1.6, 0.8 + hop * 0.7, 1.5, 0.9, 0.8, 'fur');
        }
      } else { // sitting up, nibbling; 'alert' stretches tall and still
        const al = pose === 'alert' ? 1 : 0, nib = al ? 0 : Math.sin(a * 3) * 0.3;
        B(0, 0, 3.8 + al * 0.5, 2.7, 2.5, 3.6 + al * 0.6, 'fur');
        B(1.1, 0, 3.8 + al * 0.5, 2, 2, 2.9, 'white');
        B(1.5, 0, 8.6 + al * 1.6, 2.2, 2.05, 2, 'fur');
        B(3.5, 0, 8.1 + al * 1.6, 0.6, 0.6, 0.5, 'dark');
        B(-3.2, 0, 4.6, 1.9, 1.8, 3.4, 'tail');
        B(-3.4, 0, 9.2 + Math.sin(a) * 0.3, 2.3, 2.1, 2.6, 'tail');
        B(-1.8, 0, 11.6 + Math.sin(a) * 0.4, 1.6, 1.6, 1.5, 'tail');
        for (const s of [-1, 1]) {
          B(1, s * 1.3, 10.7 + al * 1.6, 0.6, 0.6, 1.1, 'fur'); B(2.5, s * 1.45, 9 + al * 1.6, 0.5, 0.5, 0.5, 'dark');
          B(2.7, s * 0.7, 6.3 + nib + al * 0.4, 0.75, 0.6, 0.6, 'fur'); B(0.8, s * 2, 0.9, 1.7, 1, 0.9, 'fur');
        }
      }
      return p;
    },
  },
  frog: {
    box: [16, 14, 8, 11], out: '#12280e', frames: 4,
    ramps: { fur: ['#1e5a1c', '#2e8426', '#52ae32', '#8ad648'], white: ['#b8c878', '#e8f0a8', '#ffffd8'], dark: ['#0c140a', '#18200e'] },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk';
      const hop = walk ? Math.sin(ph * Math.PI) * 4.5 : 0, ext = walk ? Math.sin(ph * Math.PI) : 0, puff = pose === 'idle' ? Math.max(0, Math.sin(a)) : 0;
      B(0, 0, 1.9 + hop, 3.1, 2.7, 1.8, 'fur');
      B(2, 0, 2.4 + hop, 2.1, 2.3, 1.6, 'fur');
      B(2.3, 0, 1.4 + hop, 1.6 + puff * 0.8, 1.7 + puff * 0.9, 1.1 + puff * 0.7, 'white');
      for (const s of [-1, 1]) {
        B(2.4, s * 1.5, 3.8 + hop, 0.95, 0.95, 0.95, 'fur'); B(3, s * 1.75, 4 + hop, 0.48, 0.48, 0.48, 'dark');
        B(-2 - ext * 2.4, s * 2.5, 0.8 + hop * 0.5, 1.9 + ext, 1, 0.8, 'fur'); B(2.4, s * 2.3, 0.6 + hop * 0.8, 0.9, 0.7, 0.6, 'fur');
      }
      return p;
    },
  },
  hedgehog: {
    box: [20, 16, 10, 13], out: '#241810', frames: 4, look: { fur: 'noise', furAmt: 0.55 },
    ramps: { spine: ['#3a2a1c', '#5e4830', '#8a7050', '#c0a680'], face: ['#a88462', '#d0ac84', '#ecd0a8'], dark: ['#140e0a', '#1e1610'] },
    build(pose, ph) {
      const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', ball = pose === 'ball';
      const bob = walk ? Math.abs(Math.sin(a)) * 0.4 : 0;
      B(-0.4, 0, 3 + bob, ball ? 4.4 : 4.3, 3.3, ball ? 3.3 : 2.9, 'spine');
      if (ball) return p;
      B(3.7, 0, 2.1 + bob, 1.9, 1.6, 1.4, 'face');
      B(5.4, 0, 2 + bob, 0.6, 0.55, 0.5, 'dark');
      for (const s of [-1, 1]) { B(4.1, s * 1.1, 2.8 + bob, 0.42, 0.42, 0.42, 'dark'); B(2.4 + (walk ? Math.sin(a + s) * 0.8 : 0), s * 1.8, 0.5, 0.8, 0.6, 0.5, 'face'); B(-2.4 - (walk ? Math.sin(a + s) * 0.8 : 0), s * 1.9, 0.5, 0.8, 0.6, 0.5, 'face'); }
      return p;
    },
  },
  bird_r: birdM(['#4a3626', '#6e5236', '#94744e', '#b8986c'], ['#b8481c', '#e86e2a', '#ff9a4a']),
  bird_b: birdM(['#1c3e7a', '#2c62b4', '#4a8ee0', '#8cc0f8'], ['#c8b8a0', '#f0e6d2', '#ffffff']),
  bird_y: birdM(['#7a6a14', '#b8a01e', '#ecd034', '#fff07a'], ['#d8b82a', '#fff07a', '#ffffc8']),
});

// ----- encounter animals (events.js)
// an old badger: low, wide, grey, with the striped face; 'sleep' lays him flat with his chin on the ground
MODELS.badger = {
  box: [46, 32, 23, 25], out: '#1c1410', frames: 6, look: { fur: 'noise', furAmt: 0.3, scale: 1.3 },
  ramps: { fur: ['#3a3836', '#5a5856', '#807c78', '#a8a29a', '#c8c2b6'], white: ['#b8b2a6', '#e4decf', '#fffaf0'], dark: ['#120e0c', '#1e1814', '#2c2420'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', sleep = pose === 'sleep', talk = pose === 'talk';
    const bob = walk ? Math.abs(Math.sin(a)) * 0.5 : sleep ? -1.1 + Math.sin(a) * 0.12 : Math.sin(a) * 0.1, sway = walk ? Math.sin(a) * 0.5 : 0;
    B(-3.6, -sway, 4.5 + bob, 4.8, 4.4, 3.7, 'fur'); B(0.6, 0, 4.3 + bob, 6.4, 4.2, 3.5, 'fur'); B(4.2, sway, 4.1 + bob, 4, 3.7, 3.2, 'fur');
    B(0.4, 0, 2.5 + bob, 6.6, 3.6, 1.9, 'dark');
    B(-8.4, -sway, 4.6 + bob, 1.7, 1.4, 1.2, 'fur');
    const hz = 3.9 + bob + (sleep ? -1.3 : talk ? 1.1 + Math.sin(a * 2) * 0.25 : walk ? -0.2 : 0.3), hx = 7.8;
    B(hx, sway, hz, 3, 2.7, 2.4, 'white'); B(hx + 2.7, sway, hz - 0.6, 1.9, 1.4, 1.2, 'white'); B(hx + 4.4, sway, hz - 0.6, 0.75, 0.7, 0.65, 'dark');
    for (const s of [-1, 1]) {
      B(hx + 0.9, sway + s * 1.75, hz + 0.35, 3.1, 1.15, 1.7, 'dark'); // the stripe through each eye
      B(hx - 1.5, sway + s * 2.3, hz + 2.1, 0.85, 0.85, 0.85, 'dark'); B(hx - 1.5, sway + s * 2.5, hz + 2.6, 0.45, 0.45, 0.45, 'white');
    }
    if (sleep) { for (const s of [-1, 1]) { B(5, s * 4, 0.7, 2, 1, 0.7, 'dark'); B(-5.4, s * 4.2, 0.7, 2, 1.1, 0.7, 'dark'); } return p; }
    legs(B, walk, a, [[4.4, 2.6, 0], [-4.8, -2.7, 0], [4.4, -2.6, 0.5], [-4.8, 2.7, 0.5]], 1.8, 1.1, [1.5, 1.4, 1.9, 'dark'], [1.5, 1.3, 0.9, 'dark', 0.5]);
    return p;
  },
};
// a fawn, a few weeks old: all legs, ears and spots. 'pull' strains against something; 'flinch' shrinks from it
MODELS.fawn = {
  box: [34, 36, 17, 30], out: '#2a1a12', frames: 8,
  ramps: { fur: ['#6a4022', '#96602e', '#c08a44', '#dcae62', '#f0cc88'], belly: ['#b89a70', '#e0c89c', '#f6e8c8'], dark: ['#1c1410', '#2a1c16', '#3a2a20'], white: ['#d8d2c4', '#f8f4e8', '#ffffff'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', pull = pose === 'pull', fl = pose === 'flinch';
    const bob = walk ? Math.sin(a * 2) * 0.5 : pull ? Math.sin(a * 4) * 0.5 : 0, lean = pull ? 1.2 + Math.sin(a * 4) * 0.6 : 0, low = fl ? 1.4 : 0;
    B(0.4 + lean * 0.5, 0, 8.4 + bob - low, 4.4, 2.4, 2.7, 'fur'); B(-2.2 + lean * 0.3, 0, 8.7 + bob - low, 3.2, 2.5, 2.8, 'fur'); B(0.4 + lean * 0.5, 0, 7.2 + bob - low, 3.6, 2, 1.8, 'belly');
    B(-5.3 + lean * 0.2, 0, 9.6 + bob - low, 0.9, 0.9, 1.2, 'white');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B(-2.8 + i * 1.7 + lean * 0.4, s * (2.1 - (i & 1) * 0.35), 9.6 + bob - low + (i & 1) * 0.5, 0.5, 0.4, 0.45, 'white'); // spots
    const hx = 6.2 + lean - low * 0.6, hz = 13.8 + bob - low * 2.6 + (pull ? 0.6 : 0);
    B(4 + lean * 0.8, 0, 10.6 + bob - low * 1.4, 1.6, 1.5, 2.6, 'fur');
    B(hx, 0, hz, 2.3, 1.8, 1.8, 'fur'); B(hx + 2, 0, hz - 0.7, 1.3, 1, 0.9, 'belly'); B(hx + 3.1, 0, hz - 0.6, 0.6, 0.6, 0.55, 'dark');
    for (const s of [-1, 1]) {
      B(hx + 0.7, s * 1.4, hz + 0.5, 0.75, 0.7, 0.75, 'dark');
      if (fl) B(hx - 2.2, s * 1.9, hz + 0.6, 1.5, 0.8, 0.7, 'fur'); else B(hx - 1.4, s * 2.3, hz + 1.9, 0.9, 1.4, 1.4, 'fur'); // ears: up, or laid back
    }
    const amp = pull ? 0 : 2.2;
    legs(B, walk, a, [[3.4, 1.4, 0], [-3.4, -1.4, 0], [3.4, -1.4, 0.5], [-3.4, 1.4, 0.5]], amp, 1.6, [1, 0.95, 3.6 - low * 0.4, 'fur'], [0.75, 0.75, 2.1 - low * 0.3, 'dark', 0.2]);
    return p;
  },
};
// a doe is the deer without his antlers
MODELS.doe = Object.assign({}, MODELS.deer, { build: (pose, ph) => MODELS.deer.build(pose, ph).filter(q => q[6] !== 'antler') });

// a muskrat: a round brown water-rat with a flat bare tail. 'swim' sinks her to the eyes; 'talk' and
// 'beg' sit her up. MODELS.muskit is one of her kits: the same animal, smaller, with a bigger head.
function muskrat(kit) {
  return (pose, ph) => {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', swim = pose === 'swim', up = pose === 'talk' || pose === 'beg';
    const hs = kit ? 1.25 : 1, bob = walk ? Math.abs(Math.sin(a)) * 0.5 : Math.sin(a) * 0.12;
    if (swim) { // only the back, the head and the tail trailing behind
      const w2 = Math.sin(a * 2) * 0.25;
      B(-0.6, 0, 0.5, 4.4, 2.9, 1.5, 'fur'); B(-7, Math.sin(a) * 1.3, 0.2, 3.6, 0.8, 0.4, 'dark');
      B(4.2, 0, 1 + w2, 2.3 * hs, 2.1 * hs, 1.6 * hs, 'fur'); B(6.1 * hs, 0, 0.8 + w2, 1.1, 1, 0.7, 'pale'); B(7 * hs, 0, 0.9 + w2, 0.45, 0.45, 0.4, 'dark');
      for (const s of [-1, 1]) { B(4.9, s * 1.5 * hs, 2 + w2, 0.42, 0.42, 0.42, 'dark'); B(3.3, s * 1.7 * hs, 2.3 + w2, 0.6, 0.5, 0.55, 'fur'); }
      return p;
    }
    if (up) { // sat up on her haunches, paws together, telling you
      const t2 = pose === 'talk' ? Math.sin(a * 2) * 0.3 : 0;
      B(-0.8, 0, 3.2, 3.6, 3.4, 3.2, 'fur'); B(0.4, 0, 5.6, 3, 3, 3, 'fur'); B(0.9, 0, 4.4, 2.2, 2.3, 2.6, 'pale');
      B(-5.6, 0, 0.6, 3.4, 0.8, 0.45, 'dark');
      const hz = 8.6 + t2; B(1.4, 0, hz, 2.3 * hs, 2.2 * hs, 2 * hs, 'fur'); B(3.3 * hs, 0, hz - 0.5, 1.2, 1.05, 0.9, 'pale'); B(4.2 * hs, 0, hz - 0.4, 0.45, 0.45, 0.4, 'dark');
      for (const s of [-1, 1]) { B(2.2, s * 1.5 * hs, hz + 0.7, 0.42, 0.42, 0.42, 'dark'); B(0.5, s * 1.7 * hs, hz + 1.6 * hs, 0.65, 0.5, 0.65, 'fur'); B(2.6, s * 1.1, 5.4 + t2, 0.8, 0.6, 0.6, 'pale'); B(1.4, s * 2.6, 0.7, 1.5, 1, 0.7, 'dark'); }
      return p;
    }
    B(-2.4, 0, 3 + bob, 3.6, 3.3, 2.9, 'fur'); B(0.8, 0, 3.1 + bob, 4.2, 3.2, 2.8, 'fur'); B(0.6, 0, 1.9 + bob, 3.8, 2.6, 1.5, 'pale');
    B(-7.4, walk ? Math.sin(a) * 0.8 : 0, 0.8, 3.8, 0.8, 0.45, 'dark');
    const hz = 3.5 + bob + (walk ? 0 : Math.sin(a * 3) * 0.15);
    B(4.4, 0, hz, 2.3 * hs, 2.1 * hs, 1.9 * hs, 'fur'); B(6.3 * hs, 0, hz - 0.5, 1.2, 1.05, 0.85, 'pale'); B(7.2 * hs, 0, hz - 0.4, 0.45, 0.45, 0.4, 'dark');
    for (const s of [-1, 1]) { B(5.1, s * 1.5 * hs, hz + 0.8, 0.42, 0.42, 0.42, 'dark'); B(3.5, s * 1.7 * hs, hz + 1.5 * hs, 0.65, 0.5, 0.65, 'fur'); }
    legs(B, walk, a, [[2.8, 2.2, 0], [-3, -2.3, 0], [2.8, -2.2, 0.5], [-3, 2.3, 0.5]], 1.4, 0.9, [1.1, 1, 1.4, 'fur'], [1.2, 1, 0.7, 'dark', 0.4]);
    return p;
  };
}
const MUSK = { fur: ['#2c1a12', '#4a2e1e', '#6c462a', '#8e6238', '#b0824c'], pale: ['#7a5a3c', '#b08a5c', '#dcc090'], dark: ['#120c0a', '#221612', '#34241c'] };
MODELS.muskrat = { box: [34, 28, 17, 21], out: '#1c120e', frames: 6, look: { fur: 'noise', furAmt: 0.25, scale: 1.15 }, ramps: MUSK, build: muskrat(false) };
MODELS.muskit = { box: [34, 28, 17, 21], out: '#1c120e', frames: 6, look: { fur: 'noise', furAmt: 0.2, scale: 0.92 }, ramps: MUSK, build: muskrat(true) };

// ----- the old forest's animals (area2.js)
// A beaver: broad, low, a paddle of a tail. 'talk' sits him up; 'slap' beats the tail; 'swim' is a back and a head.
MODELS.beaver = { box: [46, 36, 23, 28], out: '#1c120e', frames: 6, look: { fur: 'noise', furAmt: 0.22, scale: 1.3 },
  ramps: { fur: ['#2a1a12', '#46301e', '#66482c', '#886238', '#a8804a'], pale: ['#6e5236', '#a07e52', '#c8a878'], dark: ['#120c0a', '#241812', '#36261c'], tooth: ['#c87a20', '#f0a030'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', up = pose === 'talk', slap = pose === 'slap';
    if (pose === 'swim') { const w2 = Math.sin(a * 2) * 0.25; B(-1, 0, 0.6, 5.4, 3.6, 1.7, 'fur'); B(-8.6, Math.sin(a) * 1.2, 0.2, 3.8, 2.2, 0.35, 'dark'); B(5, 0, 1.2 + w2, 2.9, 2.7, 2, 'fur'); B(7.4, 0, 0.9 + w2, 1.4, 1.3, 0.9, 'pale'); B(8.5, 0, 1 + w2, 0.55, 0.55, 0.45, 'dark'); for (const s of [-1, 1]) { B(5.9, s * 1.9, 2.4 + w2, 0.45, 0.45, 0.45, 'dark'); B(4, s * 2.2, 2.8 + w2, 0.75, 0.6, 0.6, 'fur'); } return p; }
    if (up) { const t2 = Math.sin(a * 2) * 0.35; B(-1, 0, 3.8, 4.4, 4.2, 3.8, 'fur'); B(0.4, 0, 6.8, 3.6, 3.6, 3.6, 'fur'); B(1.2, 0, 5.4, 2.6, 2.8, 3.2, 'pale'); B(-7, 0, 0.6, 4.2, 2.6, 0.4, 'dark');
      const hz = 10.6 + t2; B(1.6, 0, hz, 2.9, 2.8, 2.5, 'fur'); B(4, 0, hz - 0.7, 1.5, 1.4, 1.1, 'pale'); B(5.1, 0, hz - 0.5, 0.55, 0.55, 0.45, 'dark'); B(4.6, 0, hz - 1.7, 0.5, 0.7, 0.6, 'tooth');
      for (const s of [-1, 1]) { B(2.6, s * 1.9, hz + 0.8, 0.45, 0.45, 0.45, 'dark'); B(0.6, s * 2.2, hz + 2, 0.8, 0.6, 0.75, 'fur'); B(3.2, s * 1.4, 6.6 + t2, 1, 0.7, 0.7, 'dark'); B(1.6, s * 3.2, 0.8, 1.9, 1.2, 0.8, 'dark'); } return p; }
    const bob = walk ? Math.abs(Math.sin(a)) * 0.45 : Math.sin(a) * 0.12, tz = slap ? 0.6 + Math.max(0, Math.sin(a * 2)) * 4.2 : 0.6;
    B(-2.8, 0, 3.6 + bob, 4.6, 4.2, 3.6, 'fur'); B(1.2, 0, 3.6 + bob, 5, 4, 3.4, 'fur'); B(1, 0, 2.2 + bob, 4.6, 3.2, 1.8, 'pale');
    B(-8.6, walk ? Math.sin(a) * 0.7 : 0, tz, 4.2, 2.6, 0.45, 'dark');
    const hz = 4.2 + bob; B(5.6, 0, hz, 2.9, 2.7, 2.4, 'fur'); B(8, 0, hz - 0.7, 1.5, 1.4, 1.05, 'pale'); B(9.1, 0, hz - 0.5, 0.55, 0.55, 0.45, 'dark'); B(8.6, 0, hz - 1.6, 0.45, 0.6, 0.5, 'tooth');
    for (const s of [-1, 1]) { B(6.5, s * 1.9, hz + 0.9, 0.45, 0.45, 0.45, 'dark'); B(4.5, s * 2.2, hz + 1.9, 0.8, 0.6, 0.75, 'fur'); }
    legs(B, walk, a, [[3.6, 2.8, 0], [-3.8, -2.9, 0], [3.6, -2.8, 0.5], [-3.8, 2.9, 0.5]], 1.5, 0.9, [1.3, 1.2, 1.6, 'fur'], [1.5, 1.2, 0.8, 'dark', 0.4]);
    return p;
  } };
// An otter: long, sleek, never still. 'talk' stands it up; 'slide' is flat on its belly; 'swim' is a head and a wake.
function otter(pup) {
  return (pose, ph) => {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', hs = pup ? 1.3 : 1;
    if (pose === 'swim') { const w2 = Math.sin(a * 2) * 0.3; B(-1.5, 0, 0.5, 5.6, 2.2, 1.2, 'fur'); B(-8.5, Math.sin(a) * 1.4, 0.3, 3.6, 0.9, 0.6, 'fur'); B(4.6, 0, 1.2 + w2, 2.2 * hs, 2 * hs, 1.6 * hs, 'fur'); B(6.4 * hs, 0, 0.9 + w2, 1.2, 1.2, 0.8, 'pale'); B(7.3 * hs, 0, 1 + w2, 0.45, 0.45, 0.4, 'dark'); for (const s of [-1, 1]) { B(5.2, s * 1.4 * hs, 2.1 + w2, 0.42, 0.42, 0.42, 'dark'); B(3.6, s * 1.6 * hs, 2.2 + w2, 0.5, 0.45, 0.45, 'fur'); } return p; }
    if (pose === 'talk') { const t2 = Math.sin(a * 2) * 0.4; B(-1, 0, 2.8, 2.8, 2.6, 2.8, 'fur'); B(0, 0, 6, 2.5, 2.4, 3.4, 'fur'); B(0.8, 0, 6, 1.7, 1.8, 3.2, 'pale'); B(-5.5, 0, 0.8, 4, 1, 0.7, 'fur');
      const hz = 10.6 + t2; B(0.8, 0, hz, 2.2 * hs, 2.1 * hs, 1.9 * hs, 'fur'); B(2.7 * hs, 0, hz - 0.5, 1.2, 1.2, 0.9, 'pale'); B(3.6 * hs, 0, hz - 0.3, 0.45, 0.45, 0.4, 'dark');
      for (const s of [-1, 1]) { B(1.6, s * 1.4 * hs, hz + 0.6, 0.42, 0.42, 0.42, 'dark'); B(0, s * 1.6 * hs, hz + 1.3 * hs, 0.5, 0.45, 0.5, 'fur'); B(2.2, s * 1.2, 6.8 + t2 + s * t2, 0.8, 0.6, 0.6, 'dark'); B(0.8, s * 2.2, 0.7, 1.5, 0.9, 0.7, 'dark'); } return p; }
    const flat = pose === 'slide', bob = walk ? Math.sin(a * 2) * 0.7 : Math.sin(a) * 0.12, z = flat ? 1.7 : 3.1;
    B(-3.2, 0, z + (walk ? -bob : 0), 3.6, 2.3, 2, 'fur'); B(0.8, 0, z + bob * 0.6 + (flat ? 0 : 0.5), 4, 2.3, 2, 'fur'); B(0.8, 0, z - 1, 3.6, 1.8, 1.1, 'pale');
    B(-8.8, walk ? Math.sin(a) * 1.2 : 0, flat ? 1 : 1.6, 4.2, 1, 0.8, 'fur');
    const hz = z + (flat ? 0.4 : 1.2) + bob * 0.5; B(5, 0, hz, 2.2 * hs, 2 * hs, 1.8 * hs, 'fur'); B(6.9 * hs, 0, hz - 0.5, 1.2, 1.2, 0.85, 'pale'); B(7.8 * hs, 0, hz - 0.3, 0.45, 0.45, 0.4, 'dark');
    for (const s of [-1, 1]) { B(5.8, s * 1.4 * hs, hz + 0.6, 0.42, 0.42, 0.42, 'dark'); B(4.2, s * 1.6 * hs, hz + 1.3 * hs, 0.5, 0.45, 0.5, 'fur'); }
    if (flat) for (const s of [-1, 1]) { B(4, s * 2.6, 0.7, 1.6, 0.8, 0.6, 'dark'); B(-5.6, s * 2.4, 0.7, 1.8, 0.8, 0.6, 'dark'); }
    else legs(B, walk, a, [[3.2, 1.7, 0], [-4, -1.8, 0], [3.2, -1.7, 0.5], [-4, 1.8, 0.5]], 1.5, 1, [0.95, 0.9, 1.5, 'fur'], [1.1, 0.9, 0.7, 'dark', 0.4]);
    return p;
  };
}
const OTT = { fur: ['#24160e', '#3c2618', '#583a22', '#74502e', '#92683c'], pale: ['#8a6c4a', '#c0a070', '#e8d0a0'], dark: ['#100a08', '#1e1410', '#30201a'] };
MODELS.otter = { box: [44, 34, 22, 27], out: '#1a100c', frames: 6, look: { scale: 1.25 }, ramps: OTT, build: otter(false) };
MODELS.otterpup = { box: [44, 34, 22, 27], out: '#1a100c', frames: 6, look: { scale: 0.78 }, ramps: OTT, build: otter(true) };
// A heron: all leg and neck, grey, patient. 'strike' drives the bill down at the water.
MODELS.heron = { box: [40, 52, 20, 46], out: '#1a1c22', frames: 6, look: { scale: 1.15 },
  ramps: { fur: ['#48525e', '#66727e', '#8a98a4', '#b0bcc6', '#d6dee4'], pale: ['#c8d0d6', '#eef2f4', '#ffffff'], dark: ['#14161c', '#22262e', '#343a44'], bill: ['#c89020', '#f0c040'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', st = pose === 'strike' ? Math.max(0, Math.sin(a)) : 0, sway = Math.sin(a) * 0.2;
    for (const s of [-1, 1]) { const lf = walk ? Math.max(0, Math.sin(a + (s > 0 ? 0 : Math.PI))) * 2 : 0; B(-0.4 + (walk ? Math.cos(a + (s > 0 ? 0 : Math.PI)) * 1.6 : 0), s * 1.1, 4.2 + lf, 0.42, 0.42, 4.4, 'dark'); }
    B(-0.6, 0, 11.2 + sway, 4.4, 2.6, 2.6, 'fur'); B(-4.6, 0, 10.2 + sway, 2.6, 1.6, 1.4, 'dark'); B(1.2, 0, 10.2 + sway, 2.6, 2, 1.8, 'pale');
    const nx = 3 + st * 3.4, nz = 14.4 - st * 6.2 + sway; B(2.6 + st * 1.4, 0, 12.8 - st * 2.6 + sway, 1.1, 1, 2.3, 'pale'); B(nx, 0, nz + 1.6, 1, 0.95, 1.9, 'pale');
    const hx = nx + 0.9 + st * 1.2, hz = nz + 3.6 - st * 2.2; B(hx, 0, hz, 1.5, 1.3, 1.25, 'pale'); B(hx - 1.3, 0, hz + 0.9, 1.6, 0.5, 0.45, 'dark');
    B(hx + 2.6, 0, hz - 0.3 - st * 1.6, 2.4, 0.42, 0.4, 'bill'); for (const s of [-1, 1]) B(hx + 0.6, s * 1, hz + 0.3, 0.38, 0.38, 0.38, 'dark');
    return p;
  } };
// A jay (blue, loud) and a woodpecker (black, white and a red cap): the same small bird, larger than the songbirds.
MODELS.jay = Object.assign(birdM(['#1c3c7c', '#2a5eb6', '#4488e2', '#86bcf8'], ['#b8ac9c', '#e6dccc', '#fffaf0']), { look: { scale: 1.5 } });
MODELS.woodpecker = Object.assign(birdM(['#141418', '#26262e', '#3e3e4a', '#f4f0e8'], ['#c0b8ac', '#ece6da', '#ffffff']), { look: { scale: 1.5 } });
MODELS.woodpecker.ramps = Object.assign({}, MODELS.woodpecker.ramps, { bill: ['#5a5a62', '#8a8a94'], cap: ['#a01c18', '#e03428', '#ff6a50'] });
{ const base = MODELS.woodpecker.build; MODELS.woodpecker.build = (pose, ph) => { const p = base(pose, ph), a = ph * TAU, hop = pose === 'walk' ? Math.max(0, Math.sin(a * 2)) * 1.6 : 0, pk = pose === 'idle' && Math.sin(a) > 0.72 ? 1 : 0; p.push([1.7 + pk * 1.3, 0, 6.35 + hop - pk * 2.2, 1.25, 1.15, 0.75, 'cap']); return p; }; }
MODELS.foxkit = Object.assign({}, MODELS.fox, { look: { scale: 0.6 } });

// the owl of the night camps, and her owlet. She perches upright and turns her whole head to look at you;
// 'talk' nods, 'fly' opens the wings, 'sleep' shuts the eyes. The owlet is a ball of pale down that hops.
function owl(chick) {
  return (pose, ph) => {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, talk = pose === 'talk', fly = pose === 'fly', hop = pose === 'walk', shut = pose === 'sleep';
    const hb = talk ? Math.sin(a * 2) * 0.35 : Math.sin(a) * 0.12, up = hop ? Math.abs(Math.sin(a)) * 1.6 : fly ? 1 : 0, hs = chick ? 1.2 : 1;
    B(0, 0, 6 + up, 3.6, 4, 5.2, 'fur'); B(1.3, 0, 5.4 + up, 2.7, 3.2, 4.3, 'pale');
    B(0.5, 0, 12.2 + up + hb, 3.5 * hs, 4.1 * hs, 3.3 * hs, 'fur'); B(2.4 * hs, 0, 12.2 + up + hb, 1.6, 3.3 * hs, 2.7 * hs, 'pale');
    for (const s of [-1, 1]) {
      if (shut) B(3.7 * hs, s * 1.5 * hs, 12.6 + up + hb, 0.4, 0.9, 0.3, 'dark'); else { B(3.5 * hs, s * 1.5 * hs, 12.7 + up + hb, 0.7, 0.95 * hs, 0.95 * hs, 'eye'); B(4 * hs, s * 1.5 * hs, 12.7 + up + hb, 0.38, 0.42, 0.42, 'dark'); }
      if (!chick) B(0.1, s * 2.7, 15.5 + up + hb, 0.6, 0.6, 1.2, 'fur');
      if (fly) B(-0.2, s * 7.2, 7.5 + up + Math.sin(a * 2) * 3.2, 2.6, 5.2, 0.8, 'wing'); else B(-0.5, s * 3.6, 6.2 + up + (hop ? Math.sin(a * 2) * 0.6 : 0), 2.5, 1, chick ? 2.6 : 4.3, 'wing');
      B(1.2, s * 1.3, 0.5 + (hop ? up * 0.5 : 0), 0.9, 0.55, 0.45, 'eye');
    }
    B(4.3 * hs, 0, 11.5 + up + hb, 0.6, 0.42, 0.5, 'dark');
    if (!chick) B(-3, 0, 2.6 + up, 1.7, 1.9, 1.2, 'wing');
    return p;
  };
}
MODELS.owl = { box: [34, 36, 17, 31], out: '#16100c', frames: 6, look: { fur: 'noise', furAmt: 0.3, scale: 1.25 },
  ramps: { fur: ['#2a2018', '#463626', '#685238', '#8c7250', '#b09672'], pale: ['#9a8a6c', '#cbbf9e', '#f2ead0'], wing: ['#1c1610', '#342818', '#4e3c26', '#6a5436'], eye: ['#b87a08', '#f0b818', '#ffe060'], dark: ['#0c0806', '#181210', '#241a16'] }, build: owl(false) };
MODELS.owlet = { box: [34, 36, 17, 31], out: '#2a2620', frames: 6, look: { fur: 'noise', furAmt: 0.35, scale: 0.92 },
  ramps: { fur: ['#6a665e', '#8e8a80', '#b2aea2', '#d2cec2', '#ecebe0'], pale: ['#c4c0b4', '#e6e4d8', '#ffffff'], wing: ['#56524a', '#76726a', '#96928a', '#b6b2a8'], eye: ['#b87a08', '#f0b818', '#ffe060'], dark: ['#0c0806', '#181210', '#241a16'] }, build: owl(true) };

// the keeper of the mushroom lights: a hedgehog, drawn larger so he can be found in the dark
MODELS.keeper = Object.assign({}, MODELS.hedgehog, { look: Object.assign({}, MODELS.hedgehog.look, { scale: ((MODELS.hedgehog.look || {}).scale || 1) * 1.5 }) });
// the old badger's grand-kits: the same animal at half the size
MODELS.badgerkit = Object.assign({}, MODELS.badger, { look: Object.assign({}, MODELS.badger.look, { scale: ((MODELS.badger.look || {}).scale || 1) * 0.72 }) });

// the lake's large animals. The moose and her calf are still drawn from the deer; the elk has her own frame, below.
{
  const D0 = MODELS.deer, sc = (D0.look && D0.look.scale) || 1, mk = (scale, fur, belly) => Object.assign({}, MODELS.doe, { look: Object.assign({}, D0.look, { scale: sc * scale }), ramps: Object.assign({}, D0.ramps, { fur, belly }) });
  MODELS.moose = mk(1.6, ['#241812', '#3a2618', '#523622', '#6e4a30', '#8a6444'], ['#5a4634', '#7a644c', '#9c866a']);
  MODELS.moosecalf = mk(0.8, ['#4a2e1c', '#6e4428', '#946038', '#b47e4c', '#d0a068'], ['#a88a62', '#d4bc90', '#f0e0bc']);
}
// The cow elk: her own frame. Tall on dark legs, deep in the chest, the long neck carried high under a dark shaggy mane;
// a tawny body, a dark head with a pale muzzle and eye ring, big pale-lined ears, and the cream rump patch that marks her kind.
// Poses: idle (breathing, an ear flicking), walk, graze (the neck swung right down, the muzzle at the ground).
// MODELS.elkold is the matriarch: a little bigger, paler in the coat, grey about the face.
// Her 'graze' is only half a bow: it is the pose she holds while the bear leans on her, and a head at the grass would be hidden behind the bear.
{
  const elk = old => (pose, ph) => {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', graze = pose === 'graze';
    const br = walk ? 0 : Math.sin(a) * 0.22, bob = walk ? Math.sin(a * 2) * 0.45 : 0, z = 16.4 + bob;
    // legs: a dark forearm or thigh, a thin cannon bone, a hoof; the hind pair crooked at the hock
    [[6.3, 2.3, 0, 0], [-7, -2.4, 0, 1], [6.3, -2.3, 0.5, 0], [-7, 2.4, 0.5, 1]].forEach(([fx, sy, off, hind]) => {
      const th = a + off * TAU, sw = walk ? -Math.cos(th) * 3.4 : 0, lf = walk ? Math.max(0, Math.sin(th)) * 2.6 : 0, k = hind ? -1.1 : 0.2;
      B(fx + sw * 0.25 + (hind ? 0.5 : 0), sy, 10.6 + lf * 0.4 + bob, hind ? 2.3 : 1.7, 1.6, 3.9, 'leg');
      B(fx + sw * 0.55 + k, sy, 6.6 + lf * 0.7, 1.15, 1.1, 1.5, 'leg'); // knee, hock
      B(fx + sw * 0.8 + k * 0.5, sy, 3.5 + lf, 0.85, 0.85, 3.3, 'leg');
      B(fx + sw + 0.35, sy, 0.75 + lf, 1.15, 1, 0.8, 'dark');
    });
    // the body: haunch, barrel, a deep chest, the withers standing above the back
    B(-6, 0, z + 0.5, 5.3, 4.3, 5, 'fur'); B(-0.6, 0, z, 8, 4.1, 4.5 + br * 0.5, 'fur'); B(4.8, 0, z - 0.4, 5.2, 4.4, 5.6 + br, 'fur');
    B(4.2, 0, z + 3.8 + br, 3.6, 2.7, 2.3, 'fur');
    B(0.4, 0, z - 3.4, 6.6, 3.2, 1.7, 'under'); // the belly, darker
    B(-0.8, 0, z + 3.9, 6.4, 2.2, 1, 'light'); // light along the back
    B(-9.5, 0, z + 1.5, 2.4, 3.5, 3.6, 'cream'); B(-11.7, 0, z + 1.4, 0.9, 1, 1.9, 'cream'); // rump patch, and the short tail on it
    for (const s of [-1, 1]) B(-8.2, s * 2.9, z - 1.6, 2.2, 1.5, 2.6, 'cream');
    // neck and head: g swings the whole neck down to the grass
    const g = graze ? (old ? 0.5 + Math.sin(a) * 0.02 : 1 + Math.sin(a) * 0.035) : 0, nod = walk ? Math.sin(a * 2 + 0.9) * 0.5 : br * 0.8;
    const sx = 7.4, sz = z + 2.2, hx = 12.6 + g * 3.6 + (walk ? 0.8 : 0), hz = 30.2 - g * 25.6 + nod + bob - (walk ? 1.6 : 0);
    const N = (t, r, off = 0) => [sx + (hx - 1.2 - sx) * t + off * (1 - g * 0.6), sz + (hz - 0.6 - sz) * t - Math.sin(t * Math.PI) * g * 1.2];
    for (const [t, r] of [[0.04, 3.9], [0.2, 3.65], [0.36, 3.35], [0.52, 3.05], [0.68, 2.75], [0.84, 2.5]]) { const [x, zz] = N(t, r); B(x, 0, zz, r * 0.92, r * 0.8, r, 'mane'); }
    for (const [t, r] of [[0.16, 2.5], [0.3, 2.5], [0.44, 2.35], [0.58, 2.1], [0.72, 1.8]]) { const [x, zz] = N(t, r); B(x + 1.9 - g * 0.6, 0, zz - 1.7 - g * 0.8, r * 0.8, r * 0.72, r, 'shag'); } // the mane hanging under her throat
    B(8.6, 0, z - 1.6, 2.6, 3, 3.2, 'mane'); // and running down onto the chest
    const pt = g * 0.95, cp = Math.cos(pt), sp = Math.sin(pt);
    const H = (dx, dy, dz, rx, ry, rz, r, tag) => B(hx + dx * cp + dz * sp, dy, hz + dz * cp - dx * sp, rx * cp + rz * sp, ry, rz * cp + rx * sp, r, tag);
    H(0, 0, 0, 3, 2.25, 2.35, 'head'); H(3.1, 0, -0.9, 2.9, 1.55, 1.5, 'head');
    H(5, 0, -1.3, 1.7, 1.45, 1.3, 'muzzle'); H(3.6, 0, -2.1, 2, 1.1, 0.7, 'cream'); // pale muzzle and chin
    H(6.4, 0, -0.9, 0.75, 0.9, 0.7, 'dark');
    const fl = !walk && !graze && Math.sin(a * 2) > 0.8 ? 1 : 0; // one ear flicks now and then
    for (const s of [-1, 1]) {
      H(0.95, s * 1.75, 0.75, 1.15, 0.75, 1.1, 'cream'); H(1.1, s * 2.15, 0.8, 0.6, 0.55, 0.6, 'dark', 'eye');
      const e = s > 0 ? fl : 0, ex = -2.3 - e * 0.9, ey = s * (3 + e * 0.5), ez = 2.3 - e * 0.7;
      H(ex, ey, ez, 1, 1.8, 1.5, 'head'); H(ex + 0.55, ey + s * 0.25, ez + 0.1, 0.6, 1.25, 1.05, 'cream');
    }
    return p;
  };
  const R = { fur: ['#5a3a20', '#80572e', '#a47640', '#c09458', '#d6b274'], light: ['#a47640', '#c69c5e', '#dcba7c'], under: ['#3a2416', '#553622', '#74502f'],
    mane: ['#20130c', '#352014', '#4c2f1d', '#66432a'], shag: ['#170d08', '#2a180f', '#3f2617'], head: ['#2a190f', '#44291a', '#603d26', '#7c5436'], muzzle: ['#8a7458', '#c4b08c', '#ece0c0'],
    leg: ['#1c110b', '#301d13', '#47301f'], cream: ['#b9a67e', '#e4d6b0', '#fff6dc'], dark: ['#110b08', '#1a110d', '#281a14'] };
  MODELS.elk = { box: [96, 92, 48, 70], out: '#22140d', frames: 8, look: { fur: 'noise', furAmt: 0.14, scale: 1.5 }, ramps: R, build: elk(false) };
  MODELS.elkold = Object.assign({}, MODELS.elk, { look: { fur: 'noise', furAmt: 0.16, scale: 1.62 }, build: elk(true),
    ramps: Object.assign({}, R, { fur: ['#644c36', '#886a48', '#a8895e', '#c4a67c', '#dabf98'], light: ['#a8895e', '#caae84', '#e0c8a2'], head: ['#34241a', '#503a2a', '#6e5440', '#8c7058'], muzzle: ['#a09684', '#d6cebc', '#f6f0e2'], cream: ['#c2b494', '#ece2c6', '#fffaec'], mane: ['#281a12', '#3e2a1c', '#563c2a', '#705440'] }) });
}
// the way down: an old grey wolf (the fox's frame, bigger and grey), a hare caught between coats, the yellow songbird of the first morning
// The old wolf: his own frame. Long legs, long muzzle, pale chest and muzzle, a darker saddle; head and tail carried low.
// Poses: idle, walk, sit, lie (sphinx, head up), liehead (chin on his paws), talk (lying, jaw working), look (lying, head turned).
MODELS.wolf = {
  box: [84, 64, 42, 50], out: '#16141a', frames: 8, look: { scale: 1.3 },
  ramps: {
    fur: ['#3a3a42', '#56565e', '#787880', '#9c9ca4', '#bebec6'],
    pale: ['#a6a29a', '#d4d0c8', '#f2f0ea'],
    saddle: ['#1e1e26', '#34343e', '#4e4e5a'],
    dark: ['#121016', '#1c1a22', '#2a2832'],
  },
  build(pose, ph, blink) {
    const p = [], B = (...v) => p.push(v), a = ph * TAU, walk = pose === 'walk', br = Math.sin(a) * 0.18;
    // the head, built about its own centre so it can turn and drop
    const head = (hx, hy, hz, turn, drop, jaw, shut) => {
      const ct = Math.cos(turn), st = Math.sin(turn), H = (dx, dy, dz, rx, ry, rz, r, tag) => B(hx + dx * ct - dy * st, hy + dx * st + dy * ct, hz + dz - dx * drop, rx, ry, rz, r, tag);
      H(0, 0, 0, 2.9, 2.5, 2.4, 'fur');
      H(-0.8, 0, 1.2, 2.2, 2.1, 1.5, 'saddle');
      for (const s of [-1, 1]) { H(-1.1, s * 1.7, 2.9, 0.85, 0.75, 1.7, 'saddle'); H(-0.9, s * 1.6, 2.6, 0.45, 0.4, 1, 'pale'); H(-0.6, s * 2.2, -0.9, 1.5, 0.9, 1.4, 'pale'); H(1.7, s * 1.5, 0.8, 0.55, 0.55, 0.55, shut ? 'fur' : 'dark', 'eye'); }
      H(3.2, 0, -0.5, 2.7, 1.35, 1.15, 'pale'); H(3.4, 0, 0.3, 2.3, 1.1, 0.6, 'fur');
      H(3.0, 0, -1.5 - jaw, 2.1, 1, 0.5, 'pale');
      H(5.7, 0, -0.2, 0.8, 0.8, 0.7, 'dark');
    };
    const tail = (x, z, down) => { B(x, 0, z, 1.5, 1.4, 1.5, 'fur'); B(x - 1.3, 0, z - down * 0.5, 1.5, 1.3, 1.5 + down * 0.25, 'fur'); B(x - 2.3, 0, z - down, 1.3, 1.2, 1.3 + down * 0.2, 'saddle'); B(x - 3 - (down < 1 ? 1.6 : 0), 0, z - down * 1.5, 1.1, 1, 1.1, 'dark'); };
    if (pose === 'lie' || pose === 'liehead' || pose === 'talk' || pose === 'look') {
      const z0 = 3.4 + br * 0.5;
      B(-6, 0, z0, 3.6, 3, 2.9, 'fur'); B(-1.4, 0, z0 + 0.3, 5.6, 2.9, 2.9, 'fur'); B(3.6, 0, z0 + 0.8, 4, 3, 3.3, 'fur');
      B(-1.6, 0, z0 + 2.2, 6.4, 2.3, 1.5, 'saddle'); B(5.6, 0, z0 - 0.4, 2.4, 2.3, 2.3, 'pale');
      for (const s of [-1, 1]) { B(8.6, s * 1.8, 1.1, 3.6, 1, 1.05, 'fur'); B(11.9, s * 1.8, 0.95, 1.25, 1.05, 0.95, 'pale'); B(-5.2, s * 3, 1.5, 2.8, 1.3, 1.5, 'fur'); B(-2.9, s * 3.4, 0.9, 1.3, 1, 0.9, 'pale'); }
      B(-9.4, 1.6, 1.6, 2.6, 1.3, 1.3, 'fur'); B(-8.4, 3.6, 1.4, 2.4, 1.2, 1.2, 'saddle'); B(-6, 4.6, 1.2, 1.3, 1, 1, 'dark');
      if (pose === 'liehead') { B(7.2, 0, z0 + 0.6, 2.8, 2.3, 2.1, 'fur'); head(10.2, 0, 3.3 + br * 0.3, 0, 0.12, 0, true); }
      else { B(6.4, 0, z0 + 3.2, 2.4, 2.2, 2.9, 'fur'); B(7.1, 0, z0 + 2.2, 1.6, 1.9, 2.2, 'pale'); head(8.6, 0, z0 + 6.9 + br * 0.4, pose === 'look' ? 0.85 : 0, 0.1, pose === 'talk' ? Math.max(0, Math.sin(a * 2)) * 0.8 : 0, blink); }
      return p;
    }
    if (pose === 'sit') {
      B(-4.6, 0, 4.4, 3.6, 3.1, 3.6, 'fur'); B(-1.4, 0, 7.6 + br, 4.4, 2.8, 3.4, 'fur'); B(2.4, 0, 10.6 + br, 3.6, 2.9, 3.4, 'fur');
      B(-2.6, 0, 9.6 + br, 4, 2.2, 1.6, 'saddle'); B(4.2, 0, 9.4 + br, 2, 2.2, 3, 'pale');
      for (const s of [-1, 1]) { B(4.6, s * 1.7, 4.6, 1.05, 1, 4.6, 'fur'); B(5.2, s * 1.7, 1, 1.2, 1, 1, 'pale'); B(-2.6, s * 3, 2.2, 2.6, 1.3, 2.2, 'fur'); B(-0.4, s * 3.2, 0.9, 1.5, 1, 0.9, 'pale'); }
      B(-8.4, 0, 1.4, 2.6, 1.3, 1.3, 'fur'); B(-11, 0, 1.2, 1.8, 1.1, 1.1, 'saddle'); B(-12.6, 0, 1.1, 1, 0.9, 0.9, 'dark');
      B(4.6, 0, 13.4 + br, 2.3, 2.1, 2.6, 'fur'); head(6.6, 0, 16 + br, 0, 0.14, 0, blink);
      return p;
    }
    // standing and walking: an old dog's gait, short steps, the head below the shoulder
    const bob = walk ? Math.sin(a * 2) * 0.35 : br, z = 11.2 + bob;
    legs(B, walk, a, [[5.4, 1.9, 0], [-5.6, -1.9, 0], [5.4, -1.9, 0.5], [-5.6, 1.9, 0.5]], 2.2, 1.5, [1.1, 1.05, 4.5, 'fur'], [1.15, 1, 1.1, 'pale', 0.4]);
    B(-5.6, 0, z - 0.2, 3.5, 2.7, 3.1, 'fur'); B(-1.2, 0, z, 5.8, 2.6, 2.9, 'fur'); B(3.8, 0, z + 0.2, 4.2, 2.9, 3.5, 'fur');
    B(-1.4, 0, z + 1.9, 6.6, 2.2, 1.5, 'saddle'); B(-0.4, 0, z - 2.1, 5, 2, 1.2, 'pale'); B(6.4, 0, z - 1.2, 2.2, 2.2, 2.6, 'pale');
    B(7.6, 0, z + 0.9, 2.6, 2.2, 2.5, 'fur');
    head(10.6, 0, z + 1.2 + (walk ? Math.sin(a * 2 + 1) * 0.3 : 0), 0, 0.16, 0, blink);
    tail(-8.6, z - 0.6, 2.6 + (walk ? Math.sin(a) * 0.3 : 0));
    return p;
  },
};
// the hare between coats: brown saddle, crown and ears; white flanks, legs and tail
MODELS.hare = Object.assign({}, MODELS.rabbit, {
  look: Object.assign({}, MODELS.rabbit.look, { scale: ((MODELS.rabbit.look || {}).scale || 1) * 1.3 }),
  ramps: { fur: ['#5e4a38', '#86694c', '#aa8a66', '#c4a680'], white: ['#b8b4ac', '#ece8e0', '#ffffff'], dark: ['#1c1410', '#1c1410'] },
  build(pose, ph) {
    const p = [], B = (...v) => p.push(v), walk = pose === 'walk', a = ph * TAU;
    const hop = walk ? Math.max(0, Math.sin(a)) * 3.2 : 0, st = walk ? Math.sin(a) * 0.8 : 0;
    B(0, 0, 3.4 + hop, 4 + st, 2.8, 3, 'white'); B(-1.4, 0, 3.8 + hop, 3.2, 2.9, 3.2, 'white');
    B(-0.8, 0, 5.6 + hop, 3.6 + st, 2.3, 1.7, 'fur'); B(-2.6, 0, 5 + hop, 1.8, 2.2, 1.6, 'fur');
    B(-4.3, 0, 4.2 + hop, 1.3, 1.3, 1.3, 'white');
    B(3.8 + st, 0, 5.6 + hop, 2.4, 2.1, 2.1, 'white'); B(3.4 + st, 0, 6.6 + hop, 2.1, 1.9, 1.3, 'fur');
    for (const s of [-1, 1]) {
      B(3 + st, s * 0.9, 9.4 + hop, 0.9, 0.7, 3, 'fur');
      B(5.2 + st, s * 1.4, 6.1 + hop, 0.6, 0.6, 0.6, 'dark');
      B(2.4 + st * 2, s * 1.6, 0.9 + hop * 0.7, 1.4, 1, 0.9, 'white');
      B(-2.6 - st * 2, s * 2, 0.9 + hop * 0.8, 2, 1.1, 0.9, 'white');
    }
    return p;
  },
});
MODELS.snowhare = Object.assign({}, MODELS.rabbit, { ramps: Object.assign({}, MODELS.rabbit.ramps, { fur: ['#a8a8b4', '#d0d0d8', '#eeeef2', '#ffffff'] }) });
MODELS.songbird = Object.assign(birdM(['#8a6a10', '#c89a1c', '#f0c838', '#ffe880'], ['#c8b890', '#f0e4c0', '#fffbe8']), { look: { scale: 1.25 } });
export const DIRS = 16;
export const modelOf = kind => MODELS[kind];

export class Creature {
  constructor(kind, S) {
    const m = this.m = MODELS[kind]; this.kind = kind; this.S = S; this.cache = new Map();
    const tm = S.creatureTint || [1, 1, 1], rs = m.ramps;
    this.ramps = {};
    for (const k in rs) this.ramps[k] = ramp(rs[k]).map(c => tint(c, tm));
    this.out = tint(rgb(m.out), tm);
    this.frames = m.frames; this.look = m.look || {}; this.gait = m.gait || GAIT; this.D = m.design;
    this.pitch = Math.asin(S.ysc);
    [this.w, this.h, this.ax, this.ay] = m.box;
  }
  sprite(dir, pose, frame, blink = false) {
    const key = dir + pose + frame + (blink ? 'b' : '');
    let s = this.cache.get(key);
    if (!s) { s = this.render(dir / DIRS * TAU, pose, frame / this.frames, blink, frame); this.cache.set(key, s); }
    return s;
  }
  // a named pose from the rig at phase u (0..1), quantised to that pose's own frame count
  pose(dir, name, u, blink = false) {
    const n = poseFrames(name) || this.frames;
    let f = Math.floor(u * n); if (f >= n) f = n - 1; else if (f < 0) f = 0;
    const key = dir + '|' + name + '|' + f + (blink ? 'b' : '');
    let s = this.cache.get(key);
    if (!s) { s = this.render(dir / DIRS * TAU, name, f / n, blink, f); this.cache.set(key, s); }
    return s;
  }
  // one of three in-between frames from one pose to another (step 1..3)
  mix(dir, from, to, step, blink = false) {
    if (!this.m.mix) return this.pose(dir, to, 0, blink);
    const mc = this.mixes || (this.mixes = new Map()), key = dir + from + '>' + to + step + (blink ? 'b' : '');
    let s = mc.get(key);
    if (!s) { if (mc.size > 260) mc.clear(); s = this.render(dir / DIRS * TAU, to, 0, blink, 0, this.m.mix(from, to, step / 4, blink, this.D)); mc.set(key, s); }
    return s;
  }
  render(yaw, pose, ph, blink, frame = 0, pre = null) {
    const parts = pre || this.m.build(pose, ph, blink, this.D), S = this.S, K = this.look;
    const q = K.px || 1, sc = (K.scale || 1) / q, w = Math.ceil(this.w / q), h = Math.ceil(this.h / q), ax = this.ax / q, ay = this.ay / q;
    const c = Math.cos(yaw), s = Math.sin(yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const Dx = cp * s, Dy = cp * c, Dz = sp; // toward the camera, in model space
    let Lx = S.light[0] * 0.75, Ly = 0.35, Lz = 0.8; const ln = Math.hypot(Lx, Ly, Lz); Lx /= ln; Ly /= ln; Lz /= ln;
    const buf = new Buf(w, h), depth = new Float32Array(w * h).fill(-1e9), pid = new Int16Array(w * h).fill(-1);
    const dith = S.flat ? 0 : (K.dither === undefined ? 0.1 : K.dither), boil = K.outline === 'boil';
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      let sx = (px + 0.5 - ax) / sc, sy = (py + 0.5 - ay) / sc;
      if (boil) { sx += (hash2(py >> 1, frame * 13 + 1, 4) - 0.5) * 1.5; sy += (hash2(px >> 1, frame * 17 + 2, 5) - 0.5) * 1.2; }
      const xr = sx, yr = sy * sp, zz = -sy * cp;
      const Ax = xr * c + yr * s, Ay = -xr * s + yr * c;
      let best = -1e9, bi = -1, nX = 0, nY = 0, nZ = 1;
      for (let i = 0; i < parts.length; i++) {
        const P = parts[i];
        const qx = (Ax - P[0]) / P[3], qy = (Ay - P[1]) / P[4], qz = (zz - P[2]) / P[5];
        const dx = Dx / P[3], dy = Dy / P[4], dz = Dz / P[5];
        if (P[7] === 'box') { // slab test; we want the face nearest the camera
          let tf = 1e9, tn = -1e9, axis = 0;
          const Q = [qx, qy, qz], Dd = [dx, dy, dz];
          for (let k = 0; k < 3; k++) {
            if (Math.abs(Dd[k]) < 1e-6) { if (Math.abs(Q[k]) > 1) { tf = -1e9; break; } continue; }
            const t1 = (-1 - Q[k]) / Dd[k], t2 = (1 - Q[k]) / Dd[k], hi = Math.max(t1, t2), lo = Math.min(t1, t2);
            if (hi < tf) { tf = hi; axis = k; } if (lo > tn) tn = lo;
          }
          if (tn > tf || tf <= best) continue;
          best = tf; bi = i; nX = nY = nZ = 0;
          const sg = Math.sign(Dd[axis]); if (axis === 0) nX = sg; else if (axis === 1) nY = sg; else nZ = sg;
          continue;
        }
        const a = dx * dx + dy * dy + dz * dz, b = qx * dx + qy * dy + qz * dz, cc = qx * qx + qy * qy + qz * qz - 1;
        const disc = b * b - a * cc;
        if (disc < 0) continue;
        const t = (-b + Math.sqrt(disc)) / a;
        if (t > best) { best = t; bi = i; nX = (qx + t * dx) / P[3]; nY = (qy + t * dy) / P[4]; nZ = (qz + t * dz) / P[5]; }
      }
      if (bi < 0) continue;
      const nl = Math.hypot(nX, nY, nZ);
      const nx = (nX * c - nY * s) / nl, ny = (nX * s + nY * c) / nl, nz = nZ / nl;
      const r = this.ramps[parts[bi][6]];
      let v = 0.5 + 0.5 * (nx * Lx + ny * Ly + nz * Lz);
      v = (v - 0.67) * 1.7 + 0.5;
      if (K.flat) v = 0.5;
      if (K.hard) v = nz > 0.5 ? 0.95 : ny > 0.5 ? 0.55 : nx * Lx > 0 ? 0.7 : 0.2;
      const Hx = Ax + best * Dx, Hy = Ay + best * Dy, Hz = zz + best * Dz;
      let col = -1;
      if (K.fur === 'noise') v += (hash2(Math.floor(Hx * 1.1 + Hy * 0.6), Math.floor(Hz * 1.25 + Hy * 0.5), 5) - 0.5) * K.furAmt;
      else if (K.fur === 'strand') { if (hash2(Math.floor(Hx * 0.8 + Hy * 0.5), Math.floor(Hz * 0.42 + Hy * 0.2), 7) < 0.16) v += K.furAmt; }
      else if (K.fur === 'hatch' && v < 0.42 && (px + py + frame) % 3 === 0) col = this.out;
      v += (bayer(px, py) - 0.5) * dith;
      buf.px(px, py, col !== -1 ? col : r[clamp(Math.floor(v * r.length), 0, r.length - 1)]);
      depth[px + py * w] = best; pid[px + py * w] = bi;
    }
    if (K.crease !== false) { // darken creases where one body part sits well in front of another
      for (let py = 0; py < h - 1; py++) for (let px = 1; px < w - 1; px++) {
        const i = px + py * w;
        if (pid[i] < 0) continue;
        for (const j of [i + 1, i - 1, i + w]) {
          if (pid[j] >= 0 && pid[j] !== pid[i] && depth[j] - depth[i] > 2.2) { buf.d[i] = this.ramps[parts[pid[i]][6]][0]; break; }
        }
      }
    }
    if (K.shine) { // catch-light in the top-left of each eye
      for (let py = 1; py < h; py++) for (let px = 1; px < w; px++) {
        const i = px + py * w, e = j => pid[j] >= 0 && parts[pid[j]][7] === 'eye';
        if (e(i) && !e(i - 1) && !e(i - w) && !blink) buf.d[i] = 0xffffff;
      }
    }
    const lit = S.light[0] < 0 ? -1 : 1, O = K.outline || 'full';
    if (O === 'ragged') { // tufts of fur break up the silhouette
      const add = [];
      for (let py = 1; py < h - 1; py++) for (let px = 1; px < w - 1; px++) {
        if (buf.get(px, py) !== -1) continue;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = buf.get(px + ox, py + oy);
          if (n !== -1 && hash2(px, py, 9) > 0.58) { add.push([px, py, n]); break; }
        }
      }
      for (const [x, y, n] of add) buf.px(x, y, n);
      buf.outline(this.out);
    } else if (O === 'select') { // line only underneath and on the shadow side
      const add = [];
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        if (buf.get(px, py) === -1 && (buf.get(px, py - 1) !== -1 || buf.get(px + lit, py) !== -1)) add.push(px + py * w);
      }
      for (const i of add) buf.d[i] = this.out;
    } else if (O === 'rim') { // edge pixels facing the light catch a glow
      const rc = tint(rgb(K.rimCol), S.creatureTint || [1, 1, 1]), add = [];
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        if (buf.get(px, py) !== -1 && pid[px + py * w] >= 0 && parts[pid[px + py * w]][7] !== 'eye' && (buf.get(px + lit, py) === -1 || buf.get(px, py - 1) === -1 && hash2(px, 3, 1) > 0.25)) add.push(px + py * w);
      }
      for (const i of add) buf.d[i] = rc;
    } else if (O !== 'none') for (let i = 0; i < (K.ow || 1); i++) buf.outline(this.out);
    if (q === 1) return buf.toCanvas();
    const big = new Buf(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) big.d[x + y * this.w] = buf.get((x / q) | 0, (y / q) | 0);
    return big.toCanvas();
  }
}
