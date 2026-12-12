// The bear rig. Every pose of the level-backed storybook bear (mother and cubs) is one
// small "spec": three body ellipsoids, a tail, a head with a direction, four legs given
// as hip and paw, and a few whole-body transforms. Because every pose has the same
// shape, any two can be blended, which gives sit-downs, lie-downs and get-ups for free.
//   bearParts(D, pose, ph, blink)        -> ellipsoid list for Creature.render
//   mixParts(D, from, to, t, blink)      -> a blend of two poses, t in 0..1
//   poseFrames(name)                     -> frames in that pose's cycle (0 = the gait's own)
// A pose name may carry a head modifier: 'sit+yawn', 'lie+lookL', 'idle+sniff'.
const TAU = Math.PI * 2, PI = Math.PI;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const pl = (u, i = 0.25, o = 0.75) => sm(0, i, u) * (1 - sm(o, 1, u)); // rise, hold, fall

// ---------- base stances
function quad(D, z = 0, br = 1) {
  const k = D.bulk, L = D.len, lg = D.leg, up = (lg - 1) * 5 + z, hz = 10.4 * lg - 1.6;
  const leg = (fx, sy) => [fx - 0.8, sy, hz, fx + 0.8, sy, 1.6, 1];
  return {
    B: [[-4.6 * L, 0, 9.8 + up, 7.4 * L, 6.5 * k, 6.3 * k * br], [0.5 * L, 0, 10 + up, 8.5 * L, 6.5 * k, 6.2 * k * br], [5.2 * L, 0, 10 + up, 6.4 * L, 6.3 * k, 6.2 * k * br]],
    T: [-11.4 * L, 0, 10.6 + up],
    H: [11.2 * L, 0, 10.6 + up + (D.head - 1) * 2 + (D.headLow || 0), 0, 0, 0, 0, 0], // x y z yaw pitch jaw ears-back eyes-shut
    Lg: [leg(6.4 * L, 4.2 * k), leg(-6 * L, -4.2 * k), leg(6.4 * L, -4.2 * k), leg(-6 * L, 4.2 * k)], // front+ hind- front- hind+
    X: [0, 0, 0, 0, 0, 0], // roll, pitch, lift, curl, wag, wag phase
  };
}
function sit(D, s1 = 0, br = 1) {
  const k = D.bulk, L = D.len, hs = D.head;
  return {
    B: [[-4.5 * L, 0, 6.6, 7 * L, 6.7 * k, 6.2 * k], [0.2 * L, 0, 9.4 + s1, 7.2 * L, 6.4 * k, 6.5 * k * br], [3.8 * L, 0, 12.6 + s1, 6 * L, 6.2 * k, 6.3 * k * br]],
    T: [-10.6 * L, 0, 5],
    H: [7.6 * L, 0, 17.4 + s1 + (hs - 1) * 2, 0, 0, 0, 0, 0],
    Lg: [[4.6 * L, 3.7 * k, 10.8, 6.6 * L, 3.7 * k, 1.6, 0.97], [-6.6 * L, -4.6 * k, 7.2, -0.6 * L, -5.8 * k, 1.7, 1.1], [4.6 * L, -3.7 * k, 10.8, 6.6 * L, -3.7 * k, 1.6, 0.97], [-6.6 * L, 4.6 * k, 7.2, -0.6 * L, 5.8 * k, 1.7, 1.1]],
    X: [0, 0, 0, 0, 0, 0],
  };
}
function stand(D, s1 = 0, br = 1) {
  const k = D.bulk, L = D.len, hs = D.head;
  return {
    B: [[-1.2 * L, 0, 10.4, 6.4 * k, 6.6 * k, 6.6 * k], [-0.4 * L, 0, 16.4 + s1, 6 * k, 6.4 * k, 6.6 * k * br], [0.6 * L, 0, 21.6 + s1, 5.7 * k, 6.1 * k, 5.8 * k * br]],
    T: [-6.4 * k, 0, 8],
    H: [3 * L, 0, 28 + s1 + (hs - 1) * 2, 0, 0, 0, 0, 0],
    Lg: [[2.2 * k, 5.3 * k, 21.6 + s1, 6.6 * k, 4.7 * k, 17.6 + s1, 0.74], [-2.6 * L, -3.7 * k, 7.7, 0.6 * L, -3.7 * k, 1.5, 1.08], [2.2 * k, -5.3 * k, 21.6 + s1, 6.6 * k, -4.7 * k, 17.6 + s1, 0.74], [-2.6 * L, 3.7 * k, 7.7, 0.6 * L, 3.7 * k, 1.5, 1.08]],
    X: [0, 0, 0, 0, 0, 0],
  };
}
function lie(D, s1 = 0, br = 1) {
  const k = D.bulk, L = D.len, hs = D.head;
  return {
    B: [[-4.6 * L, 0, 5.1, 7.4 * L, 6.9 * k, 5 * k * br], [0.5 * L, 0, 5.3, 8.5 * L, 6.9 * k, 5 * k * br], [5.2 * L, 0, 5.2, 6.4 * L, 6.6 * k, 4.9 * k * br]],
    T: [-11.4 * L, 0, 5.4],
    H: [10.6 * L, 0, 5 + (hs - 1) * 2 + s1 * 0.5, 0, -0.1, 0, 0, 0],
    Lg: [[7 * L, 4.6 * k, 3.4, 9.4 * L, 5 * k, 1.4, 1.25], [-6 * L, -5 * k, 3.4, -7.4 * L, -5.6 * k, 1.5, 1.15], [7 * L, -4.6 * k, 3.4, 9.4 * L, -5 * k, 1.4, 1.25], [-6 * L, 5 * k, 3.4, -7.4 * L, 5.6 * k, 1.5, 1.15]],
    X: [0, 0, 0, 0, 0, 0],
  };
}
function stride(S, D, a, pairs, amp, lift) {
  for (let i = 0; i < 4; i++) {
    const th = a + pairs[i] * TAU, sw = -Math.cos(th) * amp, lf = Math.max(0, Math.sin(th)) * lift, l = S.Lg[i];
    l[0] -= sw * 0.1; l[3] += sw; l[5] += lf;
  }
}

// ---------- head modifiers, usable on any base
const MODN = { sniff: 8, lookL: 8, lookR: 8, yawn: 8, flies: 6, droop: 4, shift: 6, peer: 6, shut: 4, dizzy: 6 };
function applyMod(S, mod, u, D, quadruped) {
  const a = u * TAU, H = S.H;
  if (mod === 'sniff') { const p = pl(u, 0.2, 0.8); H[4] += 0.55 * p + Math.sin(a * 4) * 0.09 * p; H[2] += 2.3 * p; H[0] += 0.6 * p; }
  else if (mod === 'lookL' || mod === 'lookR') {
    const s = mod === 'lookL' ? 1 : -1, p = pl(u, 0.22, 0.78);
    H[3] += s * (quadruped ? 2.05 : 1.5) * p; H[1] += s * 2.4 * p; if (quadruped) { H[0] -= 2.4 * p; S.X[3] += s * 0.7 * p; }
  } else if (mod === 'yawn') { const p = pl(u, 0.3, 0.72); H[4] += 0.45 * p; H[2] += 1.4 * p; H[5] = p; H[7] = p > 0.35 ? 1 : 0; H[6] += 0.5 * p; }
  else if (mod === 'flies') { H[3] += Math.sin(a * 3) * 0.45; H[6] = 0.5 + 0.5 * Math.sin(a * 2); S.T[1] += Math.sin(a * 2) * 1.6; }
  else if (mod === 'droop') { H[2] -= 3 + Math.sin(a) * 0.5; H[4] -= 0.5; H[6] = 0.7; H[7] = 1; H[0] += 0.6; }
  else if (mod === 'shift') { const s = Math.sin(a); for (const b of S.B) b[1] += s * 0.8; H[1] += s * 0.9; S.Lg[0][5] += Math.max(0, s) * 2.2; S.Lg[0][3] += Math.max(0, s) * 0.8; }
  else if (mod === 'peer') { H[3] += Math.sin(a) * 0.4; H[2] += 0.6; H[0] += 0.5; }
  else if (mod === 'shut') H[7] = 1;
  else if (mod === 'dizzy') { H[3] += Math.sin(a) * 0.7; H[1] += Math.sin(a) * 1.6; H[2] -= 0.6; for (const b of S.B) b[1] += Math.cos(a) * 0.5; }
}

// ---------- the poses
const N = { eat: 6, nose: 6, swim: 6, sit: 4, stand: 4, lie: 4, sleep: 4, curl: 4, cower: 4, scratch: 6, dig: 6, heave: 6, swipe: 6, rub: 8, shake: 6, reach: 6,
  snap: 6, stretch: 8, pounce: 10, leap: 4, tumbleL: 8, tumbleR: 8, chaseL: 6, chaseR: 6, sneeze: 8, wrestleA: 6, wrestleB: 6, slip: 6, nuzzL: 6, nuzzR: 6, paddle: 6 };
export function poseFrames(name) {
  const i = name.indexOf('+');
  if (i > 0) return MODN[name.slice(i + 1)] || N[name.slice(0, i)] || 0;
  return N[name] || 0;
}

function spec(D, pose, u) {
  const G = D.gait, a = u * TAU, k = D.bulk, L = D.len, lg = D.leg, hs = D.head;
  const s1 = Math.sin(a) * 0.25 * G.breathe, br = 1 + Math.sin(a) * 0.035 * G.breathe;
  let base = pose, mod = null; const pi = pose.indexOf('+');
  if (pi > 0) { base = pose.slice(0, pi); mod = pose.slice(pi + 1); }
  // a modifier runs on its own clock, so the stance under it just breathes
  const bs1 = mod ? 0 : s1, bbr = mod ? 1 : br;
  let S, q4 = true;
  switch (base) {
    case 'walk': case 'run': case 'chaseL': case 'chaseR': {
      const run = base !== 'walk', hopA = run ? Math.max(1.5, G.hop * 1.25) : G.hop;
      const hop = hopA ? Math.abs(Math.sin(a)) * hopA : 0, bob = hop + Math.sin(a * 2) * 0.5 * G.bob, roll = Math.sin(a) * G.roll;
      S = quad(D, bob);
      S.B[0][1] = -roll * 0.5; S.B[2][1] = roll * 0.5; S.T[1] = -roll;
      S.H[2] += -bob + hop - Math.sin(a * 2 + 0.6) * 0.5 * G.head; S.H[1] = roll * 1.2;
      const pairs = run ? [0, 0.5, 0.08, 0.58] : G.pairs || (G.bound ? [0, 0.5, 0, 0.5] : [0, 0, 0.5, 0.5]);
      stride(S, D, a, pairs, 3.3 * lg * G.swing * (run ? 1.3 : 1), 2.4 * G.lift * (run ? 1.2 : 1));
      if (run) { S.H[6] = 0.9; S.H[2] -= 0.7; S.H[0] += 0.6; S.X[1] = Math.sin(a) * 0.09; S.T[2] += 1; }
      if (base === 'chaseL' || base === 'chaseR') { const s = base === 'chaseL' ? 1 : -1; S.X[3] = 2.5 * s; S.H[3] = 1.45 * s; S.H[0] -= 2.2; S.H[1] += 2.2 * s; S.H[5] = 0.45; S.H[6] = 0.2; S.T[1] += s * 1.2; }
      break;
    }
    case 'swim': case 'paddle': { // only the top of this shows above the water
      S = quad(D, Math.sin(a) * 0.45);
      stride(S, D, a, [0, 0.5, 0.5, 0], 2.6, 1.4);
      S.H[2] += 2.3 + Math.sin(a + 1) * 0.3; S.H[4] = 0.32; S.H[6] = 0.35; S.X[1] = 0.1; S.T[2] += 0.6;
      break;
    }
    case 'eat': {
      S = quad(D, bs1, bbr); const e = 6.4 + Math.sin(a * 2) * 0.6;
      S.H[0] -= e * 0.25; S.H[2] -= e; S.H[4] = -0.35; S.H[5] = 0.5 + 0.5 * Math.sin(a * 2 + 1); S.B[2][2] -= 0.5;
      break;
    }
    case 'nose': {
      S = quad(D, bs1, bbr);
      S.H[0] -= 1.2; S.H[2] -= 5.7 + Math.sin(a * 2) * 0.35; S.H[4] = -0.4; S.H[3] = Math.sin(a) * 0.32; S.H[1] = Math.sin(a) * 0.9;
      break;
    }
    case 'nuzzL': case 'nuzzR': {
      const s = base === 'nuzzL' ? 1 : -1;
      S = quad(D, bs1, bbr);
      S.H[3] = s * 1.15; S.H[4] = -0.5; S.H[2] -= 4.2 + Math.sin(a) * 0.7; S.H[0] -= 1.8; S.H[1] += s * 2.6; S.H[7] = 1; S.X[3] = s * 0.5;
      break;
    }
    case 'sit': S = sit(D, bs1, bbr); q4 = false; break;
    case 'stand': S = stand(D, bs1, bbr); S.H[2] += mod ? 0 : Math.sin(a * 3) * 0.3; q4 = false; break;
    case 'lie': S = lie(D, bs1, bbr); q4 = false; break;
    case 'sleep': { // on her side of the bed, head down, slow breath
      S = lie(D, 0, 1 + Math.sin(a) * 0.06); q4 = false;
      S.H[3] = 0.55; S.H[1] += 1.6; S.H[2] -= 0.7; S.H[7] = 1; S.H[6] = 0.25;
      break;
    }
    case 'curl': { // nose to tail
      S = lie(D, 0, 1 + Math.sin(a) * 0.07); q4 = false;
      S.X[3] = 2.5; S.H[3] = 1.75; S.H[0] -= 3.6 * L; S.H[1] += 3.4; S.H[2] -= 0.4; S.H[7] = 1; S.H[6] = 0.3; S.T[0] += 2.5; S.T[1] += 2.6;
      break;
    }
    case 'cower': { // low, ears flat, a little tremble
      const tr = Math.sin(a * 2) * 0.28;
      S = quad(D, -2.5);
      for (const l of S.Lg) { l[2] -= 2.4; l[4] *= 1.18; }
      for (const b of S.B) b[1] += tr;
      S.H[2] -= 1.4; S.H[4] = -0.28; S.H[6] = 1; S.H[1] += tr; S.T[2] -= 3; S.T[0] += 1.6;
      break;
    }
    case 'scratch': { // sitting, a hind paw going at an ear
      S = sit(D, 0, 1); q4 = false;
      S.H[1] += 1.7; S.H[2] -= 1.1; S.H[3] = 0.28; S.H[7] = 1; S.H[6] = 0.3;
      const l = S.Lg[3]; l[3] = S.H[0] - 2.6; l[4] = S.H[1] + 3.3 * hs; l[5] = S.H[2] - 1.2 + Math.sin(a * 2) * 1.7; l[6] = 0.8; l[0] += 2; l[2] += 1;
      S.B[0][1] -= 0.8; S.B[1][1] -= 0.4;
      break;
    }
    case 'dig': { // chest down, rump up, front paws scooping in turn
      S = quad(D, 0);
      S.B[2][2] -= 2.7 - Math.sin(a * 2) * 0.4; S.B[1][2] -= 1.2; S.B[0][2] += 0.9; S.T[2] += 1.6;
      S.H[2] -= 6.6 + Math.sin(a * 2) * 0.5; S.H[0] -= 1; S.H[4] = -0.6; S.H[6] = 0.3;
      for (const i of [0, 2]) { const th = a + (i ? PI : 0), l = S.Lg[i]; l[2] -= 2.6; l[3] += -Math.cos(th) * 3.3 - 0.6; l[5] += Math.max(0, Math.sin(th)) * 2.8; }
      break;
    }
    case 'heave': { // shoulder under the log, hind legs driving
      const hv = Math.max(0, Math.sin(a));
      S = quad(D, 0);
      S.B[2][2] -= 3 - hv * 2.4; S.B[1][2] -= 1.5 - hv * 1.2; S.B[0][2] += 0.5; S.B[2][0] += hv * 0.8;
      S.H[2] -= 7 - hv * 3.2; S.H[0] += 1.4 + hv; S.H[4] = -0.3 + hv * 0.5; S.H[6] = 0.6; S.H[7] = hv > 0.5 ? 1 : 0;
      for (const i of [0, 2]) { S.Lg[i][3] += 2.4; S.Lg[i][2] -= 2.6 - hv * 2; }
      for (const i of [1, 3]) { S.Lg[i][3] -= 2 + hv * 1.2; }
      break;
    }
    case 'swipe': { // one paw up, then down hard into the water
      const r = sm(0, 0.3, u) * (1 - sm(0.42, 0.56, u)), d = sm(0.42, 0.56, u) * (1 - sm(0.8, 1, u));
      S = quad(D, 0);
      S.B[2][2] += 2 * r - 1.4 * d; S.B[1][2] += 0.8 * r - 0.5 * d;
      S.H[2] += 1.6 * r - 4.4 * d; S.H[4] = 0.15 * r - 0.6 * d; S.H[0] += d; S.H[6] = 0.4 * d;
      const l = S.Lg[0]; l[3] += 1.5 * r + 5.4 * d; l[5] += 9.6 * r; l[2] += 2.2 * r - 1 * d; l[4] += 1.2 * r;
      S.Lg[2][3] += 1.2 * d;
      break;
    }
    case 'rub': { // upright, back to the bark, side to side
      const sw = Math.sin(a), sq = Math.abs(Math.sin(a)) * 0.9;
      S = stand(D, 0, 1); q4 = false;
      S.B[0][1] += sw * 1.1; S.B[1][1] += sw * 1.9; S.B[2][1] += sw * 1.5; S.B[1][2] -= sq; S.B[2][2] -= sq;
      S.H[1] += sw * 1.3; S.H[2] -= sq + 0.4; S.H[4] = 0.5; S.H[7] = 1;
      for (const i of [0, 2]) { const l = S.Lg[i]; l[5] += 2.8 - sq; l[3] -= 1.2; l[1] += sw * 1.5; l[4] += sw * 1.5; l[2] -= sq; }
      break;
    }
    case 'shake': { // the wave runs nose to tail
      S = quad(D, 0);
      S.X[4] = 2.1; S.X[5] = a; S.H[3] = -Math.sin(a) * 0.55; S.H[6] = 0.5 + 0.5 * Math.sin(a * 2); S.H[7] = 1;
      for (const l of S.Lg) l[4] *= 1.16;
      break;
    }
    case 'reach': { // nose up toward something tall
      S = quad(D, bs1, bbr);
      S.H[0] += 1.6; S.H[2] += 2.6 + Math.sin(a) * 0.3; S.H[4] = 0.55; S.B[2][2] += 0.8;
      const p = Math.max(0, Math.sin(a)); S.Lg[0][5] += 2.6 * p; S.Lg[0][3] += 1.4 * p;
      break;
    }
    case 'snap': { // up on the hind legs for a moment, jaws going
      S = quad(D, 0);
      S.X[1] = 0.34 + Math.sin(a) * 0.07; S.H[4] = 0.5; S.H[5] = 0.5 + 0.5 * Math.sin(a * 2); S.H[2] += 0.6;
      S.Lg[0][5] += Math.sin(a) * 1.6; S.Lg[2][5] -= Math.sin(a) * 1.6; S.Lg[0][3] += 1; S.Lg[2][3] += 1;
      break;
    }
    case 'stretch': { // bow, then the yawn
      const p = pl(u, 0.25, 0.8), y = pl(u, 0.42, 0.72);
      S = quad(D, 0);
      S.B[2][2] -= 4 * p; S.B[1][2] -= 2 * p; S.B[0][2] += 1.3 * p; S.T[2] += 2.4 * p;
      S.H[2] -= 2.2 * p; S.H[4] = 0.4 * p; S.H[5] = y; S.H[7] = y > 0.3 ? 1 : 0; S.H[6] = 0.5 * y;
      for (const i of [0, 2]) { S.Lg[i][2] -= 4 * p; S.Lg[i][3] += 5 * p; }
      break;
    }
    case 'pounce': { // crouch, wiggle, leap, land
      const c = sm(0, 0.12, u) * (1 - sm(0.46, 0.54, u)), v = cl((u - 0.5) / 0.36), arc = u > 0.5 && u < 0.86 ? Math.sin(PI * v) : 0, ld = sm(0.84, 0.9, u) * (1 - sm(0.9, 1, u));
      const wig = Math.sin(u * TAU * 5.5) * 1.4 * c;
      S = quad(D, -1.4 * ld);
      S.B[2][2] -= 3 * c; S.B[1][2] -= 1.5 * c; S.B[0][2] += 1.1 * c; S.B[0][1] += wig; S.T[1] += wig * 1.4; S.T[2] += 2.6 * c;
      S.H[2] -= 2.6 * c - 0.6 * arc; S.H[6] = 0.85 * arc; S.H[4] = -0.15 * c + 0.2 * arc;
      for (const i of [0, 2]) { S.Lg[i][2] -= 3 * c; S.Lg[i][3] += 1.5 * c + 4.2 * arc + 1.5 * ld; S.Lg[i][5] += 1.2 * arc; }
      for (const i of [1, 3]) { S.Lg[i][3] -= 3.8 * arc; S.Lg[i][5] += 0.8 * arc; }
      S.X[2] = 7.5 * arc; S.X[1] = arc ? 0.26 * Math.cos(PI * v) : 0;
      break;
    }
    case 'leap': { // off the bank
      const arc = Math.sin(PI * (u * 0.8 + 0.1));
      S = quad(D, 0);
      S.X[2] = 6.5 * arc; S.X[1] = 0.32 * Math.cos(PI * (u * 0.8 + 0.1)); S.H[6] = 0.9;
      for (const i of [0, 2]) { S.Lg[i][3] += 4.2; S.Lg[i][5] += 1; }
      for (const i of [1, 3]) { S.Lg[i][3] -= 3.6; S.Lg[i][5] += 0.6; }
      break;
    }
    case 'tumbleL': case 'tumbleR': { // a full roll over one shoulder
      S = lie(D, 0, 1); q4 = false;
      for (const l of S.Lg) { l[3] = l[0] + (l[3] - l[0]) * 0.5; l[5] += 0.8; }
      S.X[0] = (base === 'tumbleL' ? 1 : -1) * sm(0, 1, u) * TAU; S.H[7] = u > 0.2 && u < 0.8 ? 1 : 0; S.H[6] = 0.5;
      S.X[2] = Math.sin(PI * u) * 1.2;
      break;
    }
    case 'sneeze': { // the long wind-up, the snap, the surprise
      const w = sm(0, 0.42, u) * (1 - sm(0.5, 0.57, u)), s = sm(0.5, 0.57, u) * (1 - sm(0.68, 0.9, u));
      S = sit(D, 0, 1); q4 = false;
      S.H[4] = 0.75 * w - 0.7 * s; S.H[2] += 1.5 * w - 2.6 * s; S.H[0] += 2.3 * s - 0.9 * w; S.H[7] = u > 0.18 && u < 0.72 ? 1 : 0; S.H[6] = s; S.H[5] = 0.45 * w + 0.4 * s;
      S.B[2][2] += 0.9 * w - 1.1 * s; S.B[1][2] += 0.4 * w - 0.5 * s;
      break;
    }
    case 'wrestleA': { // the one on top, batting
      S = quad(D, 0);
      S.X[1] = 0.36 + Math.sin(a) * 0.07; S.H[4] = -0.6; S.H[2] -= 1; S.H[5] = 0.5 + 0.3 * Math.sin(a * 2); S.H[6] = 0.3;
      S.Lg[0][5] += Math.sin(a) * 2.6; S.Lg[2][5] -= Math.sin(a) * 2.6; S.Lg[0][3] += 1.6; S.Lg[2][3] += 1.6;
      break;
    }
    case 'wrestleB': { // the one underneath, all four paws in the air
      S = lie(D, 0, 1); q4 = false;
      S.X[0] = PI + Math.sin(a) * 0.38; S.H[3] = Math.sin(a) * 0.5; S.H[5] = 0.6; S.H[2] += 1;
      S.Lg.forEach((l, i) => { l[5] -= 2.4 - Math.sin(a + i * 1.7) * 1.9; l[3] += Math.cos(a + i * 1.3) * 1.4 - (i & 1 ? -1.5 : 1.5); l[4] *= 0.8; l[6] = 0.95; });
      break;
    }
    case 'slip': { // every leg its own way
      const p = pl(u, 0.18, 0.7);
      S = quad(D, -4.3 * p);
      S.Lg.forEach((l, i) => { l[2] -= 4.3 * p; l[3] += (i & 1 ? -3.6 : 3.6) * p; l[4] *= 1 + 0.45 * p; });
      S.H[2] += 1.2 * p; S.H[4] = 0.25 * p; S.H[6] = p; S.H[5] = 0.35 * p; S.T[2] += 2 * p;
      break;
    }
    default: // idle: breathing, and whatever the gait likes to do with its nose
      S = quad(D, bs1, bbr); S.H[2] += -bs1 + (mod ? 0 : Math.sin(a) * 0.2 + Math.sin(a * 3) * G.sniff);
  }
  if (mod) applyMod(S, mod, u, D, q4);
  return S;
}

function lerpSpec(A, B, t) {
  const m = (x, y) => x.map((v, i) => v + (y[i] - v) * t);
  return { B: A.B.map((b, i) => m(b, B.B[i])), T: m(A.T, B.T), H: m(A.H, B.H), Lg: A.Lg.map((l, i) => m(l, B.Lg[i])), X: m(A.X, B.X) };
}

// ---------- spec -> ellipsoids
function emit(D, S, blink) {
  const p = [], k = D.bulk, L = D.len, hs = D.head, sl = D.snout, es = D.ear, ey = D.eye || 1;
  const put = (x, y, z, rx, ry, rz, ramp, tag) => { const q = [x, y, z, rx, ry, rz, ramp]; if (tag) q.push(tag); p.push(q); };
  for (const b of S.B) put(b[0], b[1], b[2], b[3], b[4], b[5], 'fur');
  put(S.T[0], S.T[1], S.T[2], 1.6, 1.6, 1.6, 'fur');
  if (D.belly) put(S.B[1][0], S.B[1][1], S.B[1][2] - 2.6, 7 * L, 5.4 * k, 4.4 * k, 'snout');
  // the head looks along f; l is its left, u its up
  const [hx, hy, hz, yaw, pit, jaw, ear, shut] = S.H;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
  const P = (f, l, u) => [hx + cy * cp * f - sy * l - cy * sp * u, hy + sy * cp * f + cy * l - sy * sp * u, hz + sp * f + cp * u];
  const ax = Math.abs(cy * cp), ay = Math.abs(sy * cp), az = Math.abs(sp), mixR = (w, r, s) => s + (r - s) * w;
  put(hx, hy, hz, 5 * hs, 4.9 * hs, 4.6 * hs, 'fur');
  const sf = 4.2 * hs + (sl - 1) * 1.5, SL = 3 * sl * hs;
  let q = P(sf, 0, -1.3 * hs);
  put(q[0], q[1], q[2], mixR(ax, SL, 2.4 * hs), mixR(ay, SL, 2.4 * hs), mixR(az, SL, 2.1 * hs), 'snout');
  q = P(sf + 2.5 * sl * hs, 0, -0.7 * hs); put(q[0], q[1], q[2], 1.25, 1.25, 1.05, 'dark');
  if (jaw > 0.08) { // an open mouth: dark inside, the lower jaw dropped, a tongue when it is wide
    q = P(sf + 0.9, 0, -(2.3 + jaw * 1.2) * hs); put(q[0], q[1], q[2], mixR(ax, 2.2 * sl * hs, 1.7 * hs), mixR(ay, 2.2 * sl * hs, 1.7 * hs), (0.5 + jaw * 0.9) * hs, 'dark');
    q = P(sf - 0.2, 0, -(2.7 + jaw * 2.3) * hs); put(q[0], q[1], q[2], mixR(ax, 2.3 * sl * hs, 1.8 * hs), mixR(ay, 2.3 * sl * hs, 1.8 * hs), 0.95 * hs, 'snout');
    if (jaw > 0.6 && D.ramps.tongue) { q = P(sf + 1.3, 0, -(2.4 + jaw * 1.7) * hs); put(q[0], q[1], q[2], 1.5 * hs, 1.1 * hs, 0.6 * hs, 'tongue'); }
  }
  const eyeR = D.ramps.eye ? 'eye' : 'dark';
  for (const s of [-1, 1]) {
    q = P(-(1.6 + ear * 1.7) * hs, s * (3.9 + ear * 0.3) * hs, (4.1 - ear * 2) * hs);
    put(q[0], q[1], q[2], 1.7 * es, 1.6 * es, 1.8 * es * (1 - ear * 0.3), 'furD');
    q = P(2.7 * hs, s * 3.3 * hs, 1.3 * hs);
    if (shut > 0.5) put(q[0], q[1], q[2] - 0.2, ey, ey * 1.15, ey * 0.4, 'furD', 'eye'); else put(q[0], q[1], q[2], ey, ey, ey, blink ? 'fur' : eyeR, 'eye');
  }
  for (const l of S.Lg) {
    const dx = Math.abs(l[3] - l[0]), dz = Math.abs(l[2] - l[5]), ps = l[6], us = 0.55 + 0.45 * ps;
    put((l[0] + l[3]) / 2, (l[1] + l[4]) / 2, (l[2] + l[5]) / 2, (3.3 * k + Math.min(2.2, dx * 0.25)) * us, 3.1 * k * us, Math.max(2.4, dz / 2 + 1.8), D.darkLegs ? 'furD' : 'fur');
    put(l[3], l[4], l[5], 3.4 * k * ps, 2.9 * k * Math.min(1.05, ps), 1.8, 'furD');
  }
  // whole-body transforms: the travelling wag, the curl, a roll, a rear, a lift
  const [roll, pitch, lift, curl, wag, wph] = S.X;
  if (wag || curl) for (const e of p) e[1] += wag * Math.sin(e[0] * 0.36 - wph) + curl * (e[0] / 10) * (e[0] / 10);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), rc = 5.2; for (const e of p) { const y = e[1], z = e[2] - rc; e[1] = y * c - z * s; e[2] = rc + y * s + z * c; } }
  if (pitch) { const c = Math.cos(pitch), s = Math.sin(pitch), x0 = -5.2 * L, z0 = 1.6; for (const e of p) { const x = e[0] - x0, z = e[2] - z0; e[0] = x0 + x * c - z * s; e[2] = z0 + x * s + z * c; } }
  if (lift) for (const e of p) e[2] += lift;
  return p;
}

export function bearParts(D, pose, ph, blink) { return emit(D, spec(D, pose, ph), blink); }
export function mixParts(D, from, to, t, blink) {
  const e = t * t * (3 - 2 * t);
  return emit(D, lerpSpec(spec(D, from, 0), spec(D, to, 0), e), blink);
}
