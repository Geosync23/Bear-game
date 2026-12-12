// Needs: hunger, tiredness, cold and fear for the mother and both cubs, and the three small
// faces that show them. No bars, no numbers: a face only appears when it has something to say.
//   G.needs.get(who)            -> live state { hunger, tired, cold, fear } (each 0..1)
//   G.needs.add(who, key, amt)  -> nudge one need (amt may be negative)
//   G.needs.feed(who, amt)      -> lowers hunger; who = 'family' shares it, cubs first, mother last
//   G.needs.worst(who)          -> 'hungry' | 'tired' | 'cold' | 'scared' | null
//   G.needs.mood(cub)           -> { lag: 0..1, sit: bool, close: bool } for the cub brain
//   who: 'mother' | 'bramble' | 'moss' | 0 | 1 | world.bear | a cub object
import { clamp, makeCanvas } from './util.js';

const KEYS = ['hunger', 'tired', 'cold', 'fear'], NAME = { hunger: 'hungry', tired: 'tired', cold: 'cold', fear: 'scared' };
const TH = 0.6; // a need at or past this shows on the face and in behaviour

// ----- the faces: tiny storybook-outline bear heads, one canvas per (bear, state, frame)
const FUR = [
  { o: '#2a1810', f: '#a8622e', l: '#c9843e', m: '#f0c88c', big: 1 }, // mother
  { o: '#2a1810', f: '#96542a', l: '#b87238', m: '#ecc084' },         // Bramble, darker
  { o: '#2a1810', f: '#c08a46', l: '#dca85c', m: '#f8dca4' },         // Moss, lighter
];
function face(C, state, fr) {
  const r = C.big ? 7 : 6, W = 19, H = 18, cv = makeCanvas(W, H), x = cv.getContext('2d');
  const cx = 9 + (state === 'cold' ? (fr ? 1 : -1) : 0), cy = 9 + (state === 'hungry' ? 1 : 0) + (state === 'tired' ? 1 : 0);
  const R = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const disc = (c, ox, oy, rr, sq = 1) => { for (let j = -rr; j <= rr; j++) { const w = Math.round(Math.sqrt(rr * rr - j * j + rr * 0.6) * sq); R(c, ox - w, oy + j, w * 2 + 1, 1); } };
  const flat = state === 'scared', droop = state === 'hungry' || state === 'tired';
  // ears
  for (const s of [-1, 1]) {
    const ex = cx + s * (r - 1), ey = cy - r + (flat ? 4 : droop ? 2 : 1);
    if (flat) { R(C.o, ex - 2 + s * 2, ey - 1, 5, 4); R(C.f, ex - 1 + s * 2, ey, 3, 2); }
    else { disc(C.o, ex, ey, 3); disc(C.f, ex, ey, 2); R(C.m, ex, ey, 1, 1); }
  }
  // head
  disc(C.o, cx, cy, r + 1, 1.08); disc(C.f, cx, cy, r, 1.08);
  R(C.l, cx - 3, cy - r + 1, 5, 1); R(C.l, cx - r + 1, cy - 3, 2, 2);
  // muzzle and nose
  const my = cy + 2;
  R(C.m, cx - 3, my, 7, 4); R(C.m, cx - 2, my - 1, 5, 1); R(C.m, cx - 2, my + 4, 5, 1);
  R(C.o, cx - 1, my, 3, 2); R(C.o, cx, my + 2, 1, 1);
  // eyes and mouth by state
  const ey = cy - 2, el = cx - 4, er = cx + 3;
  if (state === 'tired') { R(C.o, el, ey + 1, 2, 1); R(C.o, er, ey + 1, 2, 1); R(C.l, el, ey, 2, 1); R(C.l, er, ey, 2, 1); R(C.o, cx - 1, my + 3, 3, 1); }
  else if (state === 'scared') { R('#fff', el - 1, ey - 1, 3, 3); R('#fff', er, ey - 1, 3, 3); R(C.o, el, ey, 1, 1); R(C.o, er + 1, ey, 1, 1); R(C.o, cx, my + 3, 1, 2); }
  else if (state === 'cold') { R(C.o, el, ey, 2, 1); R(C.o, er, ey, 2, 1); R(C.o, el + 1, ey + 1, 1, 1); R(C.o, er, ey + 1, 1, 1); R('#bfe6ff', cx - 2, my + 3, 5, 1); R('#bfe6ff', cx - r - 3 + (fr ? 1 : 0), cy + 1, 1, 2); R('#bfe6ff', cx + r + 3 - (fr ? 1 : 0), cy - 1, 1, 2); }
  else if (state === 'hungry') { R(C.o, el, ey, 2, 2); R(C.o, er, ey, 2, 2); R(C.o, el - 1, ey - 2, 2, 1); R(C.o, er + 1, ey - 2, 2, 1); R(C.o, cx - 1, my + 3, 3, 2); R('#e0506a', cx, my + 4, 1, 1); }
  else { R(C.o, el, ey, 2, 2); R(C.o, er, ey, 2, 2); R('#fff', el, ey, 1, 1); R('#fff', er, ey, 1, 1); R(C.o, cx - 1, my + 3, 1, 1); R(C.o, cx + 1, my + 3, 1, 1); }
  return cv;
}

export function install(G) {
  const world = G.world, b = world.bear, cubs = world.cubs;
  const st = [
    { hunger: 0.3, tired: 0.05, cold: 0, fear: 0 },
    { hunger: 0.2, tired: 0.05, cold: 0, fear: 0 },
    { hunger: 0.24, tired: 0.08, cold: 0, fear: 0 },
  ];
  const ix = who => who === 'mother' || who === b ? 0 : who === 0 || who === 'bramble' || who === cubs[0] ? 1 : who === 1 || who === 'moss' || who === cubs[1] ? 2 : -1;
  const moods = [0, 1, 2].map(() => ({ lag: 0, sit: false, close: false }));
  const cache = new Map();
  let alpha = 0, showT = 0;

  const N = G.needs = {
    TH, state: st,
    get(who) { return st[ix(who)]; },
    add(who, key, amt) { const s = st[ix(who)]; if (s && key in s) { s[key] = clamp(s[key] + amt); showT = Math.max(showT, 2.5); } return s; },
    // food for one bear, or shared: the cubs take what they need first and the mother has what is left
    feed(who, amt) {
      showT = Math.max(showT, 3.5);
      if (who !== 'family') { const s = st[ix(who)]; if (!s) return amt; const e = Math.min(s.hunger, amt); s.hunger -= e; return amt - e; }
      for (let pass = 0; pass < 2 && amt > 0.001; pass++) {
        const share = amt / 2;
        for (const i of [1, 2]) { const e = Math.min(Math.max(0, st[i].hunger - 0.05), pass ? amt : share); st[i].hunger -= e; amt -= e; }
      }
      const e = Math.min(st[0].hunger, amt); st[0].hunger -= e;
      return amt - e;
    },
    worst(who) { const s = st[ix(who)]; if (!s) return null; let k = null, m = TH; for (const q of KEYS) if (s[q] >= m) { m = s[q]; k = q; } return k && NAME[k]; },
    mood(cub) {
      const i = ix(cub), s = st[i], m = moods[i]; if (!s) return moods[0];
      const v = Math.max(s.hunger, s.tired);
      m.lag = clamp((v - 0.5) / 0.4); m.sit = v > 0.88; m.close = s.fear > 0.5 || s.cold > 0.6;
      return m;
    },
    show(sec = 3) { showT = Math.max(showT, sec); },
    reset() { const z = [[0.3, 0.05], [0.2, 0.05], [0.24, 0.08]]; st.forEach((q, i) => { q.hunger = z[i][0]; q.tired = z[i][1]; q.cold = 0; q.fear = 0; }); }, // a new morning
  };

  world.ext.push({
    update(dt) {
      // hunger climbs all day: an unfed cub is plainly hungry about three minutes in
      st[0].hunger += dt * 0.0011; st[1].hunger += dt * 0.0023; st[2].hunger += dt * 0.0025;
      const rest = !b.moving && b.idle > 3;
      for (let i = 0; i < 3; i++) {
        const s = st[i], e = i ? cubs[i - 1] : b, k = i ? 1 : 0.5;
        s.tired += dt * k * (rest ? -0.006 : b.moving ? (b.run ? 0.0034 : 0.0011) : 0);
        const wet = world.kindAt(e.x, e.y) === 2;
        s.cold += dt * (wet ? (i ? 0.045 : 0.008) : -0.02);
        s.fear -= dt * (rest ? 0.05 : 0.025);
        for (const q of KEYS) s[q] = s[q] < 0 ? 0 : s[q] > 1 ? 1 : s[q];
      }
      let any = false;
      for (let i = 0; i < 3 && !any; i++) for (const q of KEYS) if (st[i][q] >= TH - 0.05) { any = true; break; }
      showT -= dt;
      alpha += ((any || showT > 0 ? 1 : 0) - alpha) * Math.min(1, dt * 2.5);
    },
    overlay(ctx, view) {
      if (alpha < 0.03) return;
      const fr = (view.t * 9) & 1, y0 = 22;
      ctx.globalAlpha = alpha * 0.55; ctx.fillStyle = '#08120e';
      ctx.fillRect(3, y0 + 1, 58, 18); ctx.fillRect(4, y0, 56, 20);
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 3; i++) {
        const state = N.worst(i === 0 ? 'mother' : i - 1) || 'ok', key = i + state + (state === 'cold' ? fr : 0);
        let c = cache.get(key); if (!c) { c = face(FUR[i], state, fr); cache.set(key, c); }
        ctx.drawImage(c, 4 + i * 19, y0 + 1);
      }
      ctx.globalAlpha = 1;
    },
  });
}
