// Needs: hunger, tiredness, cold, fear and health for the mother and both cubs, and the panel
// that shows them: three small faces, each over three bars (health, food, comfort). Tap the
// faces to open the panel with names and labels. A cub's face shrinks as the cub gets further
// from her, and goes faint when the cub is out of sight.
//   G.needs.get(who)            -> live state { hunger, tired, cold, fear, health } (each 0..1)
//   G.needs.bars(who)           -> { health, food, comfort } (each 0..1, 1 is good)
//   G.needs.hurt(who, amt)      -> knock health down (a fall, a scare that lands)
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

const BAR = [['health', '#e2506c', '#ffc2cc'], ['food', '#f0c84a', '#fff4b8'], ['comfort', '#58b8d8', '#d0f0ff'], ['fat', '#eadcb8', '#fffaf0']];
const LABEL = { health: 'Health', food: 'Food', comfort: 'Comfort', fat: 'Winter fat' }, WHO = ['Mother', 'Bramble', 'Moss'];
const SAY = { hungry: 'hungry', tired: 'tired', cold: 'cold', scared: 'frightened' };
const FONT = '"Pixelify Sans", ui-monospace, monospace';
// 5x5 icons: a heart, a berry, a moon
const ICON = {
  health: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  food: ['..+..', '.###.', '#####', '#####', '.###.'],
  comfort: ['.###.', '###..', '##...', '###..', '.###.'],
  fat: ['..+..', '#####', '.###.', '.###.', '..#..'],
};

export function install(G) {
  const world = G.world, b = world.bear, cubs = world.cubs, ysc = world.ysc;
  const st = [
    { hunger: 0.62, tired: 0.05, cold: 0, fear: 0, health: 1 },
    { hunger: 0.52, tired: 0.05, cold: 0, fear: 0, health: 1 },
    { hunger: 0.53, tired: 0.08, cold: 0, fear: 0, health: 1 },
  ];
  // on the way down the family is laying on fat for the winter: a fourth value that only ever grows
  const DOWN = !!(world.S && world.S.down), NB = DOWN ? 4 : 3, SHOW = DOWN ? [0, 1, 3] : [0, 1]; // comfort is still felt (cold, fear, tiredness change how they behave) but is no longer a bar
  let stash = null; try { stash = JSON.parse(localStorage.getItem('bear-fat') || 'null'); } catch (e) { stash = null; }
  const f0 = DOWN && stash && Array.isArray(stash.f) && (G.area === 'home' || stash.area === G.area) ? stash.f : G.area === 'home' ? [0.62, 0.6, 0.58] : [0.1, 0.1, 0.08];
  st.forEach((q, i) => { q.fat = DOWN ? clamp(+f0[i] || 0) : 0; });
  const keep = () => { if (DOWN) try { localStorage.setItem('bear-fat', JSON.stringify({ area: G.area, f: st.map(q => +q.fat.toFixed(3)) })); } catch (e) { /* private mode: fat lasts the session */ } };
  const fatten = (i, amt) => { if (DOWN && amt > 0) { st[i].fat = clamp(st[i].fat + amt); keep(); } };
  const ix = who => who === 'mother' || who === b ? 0 : who === 0 || who === 'bramble' || who === cubs[0] ? 1 : who === 1 || who === 'moss' || who === cubs[1] ? 2 : -1;
  const moods = [0, 1, 2].map(() => ({ lag: 0, sit: false, close: false }));
  const cache = new Map();
  const comfortOf = s => 1 - Math.max(s.cold, s.fear, s.tired * 0.85);
  const target = (i, k) => k === 0 ? st[i].health : k === 1 ? 1 - st[i].hunger : k === 2 ? comfortOf(st[i]) : st[i].fat;
  // what is drawn: eased bar values, a flash when one jumps, how long things have been bad
  const ui = [0, 1, 2].map(i => ({ v: [1, 1 - st[i].hunger, 1, st[i].fat], last: [1, 1 - st[i].hunger, 1, st[i].fat], fl: [0, 0, 0, 0], low: 0, size: 1, a: 1, far: false, ang: 0 }));
  const hud = { open: false, k: 0, in: 0, hq: 2, q: 2, x: 3, y: 23, w: 66, h: DOWN ? 36 : 33, pw: 130, ph: 106, key: '' };

  const N = G.needs = {
    TH, state: st,
    get(who) { return st[ix(who)]; },
    add(who, key, amt) { const s = st[ix(who)]; if (s && key in s) s[key] = clamp(s[key] + amt); return s; },
    hurt(who, amt) { const s = st[ix(who)]; if (s) s.health = clamp(s.health - amt); return s; },
    bars(who) { const i = ix(who), s = st[i]; return s ? { health: s.health, food: 1 - s.hunger, comfort: comfortOf(s) } : null; },
    // food for one bear, or shared: the cubs take what they need first and the mother has what is left
    feed(who, amt) {
      if (who !== 'family') { const s = st[ix(who)]; if (!s) return amt; fatten(ix(who), amt * 0.3); const e = Math.min(s.hunger, amt); s.hunger -= e; return amt - e; }
      for (let i = 0; i < 3; i++) fatten(i, amt * 0.18);
      for (let pass = 0; pass < 2 && amt > 0.001; pass++) {
        const share = amt / 2;
        for (const i of [1, 2]) { const e = Math.min(Math.max(0, st[i].hunger - 0.05), pass ? amt : share); st[i].hunger -= e; amt -= e; }
      }
      const e = Math.min(st[0].hunger, amt); st[0].hunger -= e;
      return amt - e;
    },
    // winter fat, 0..1: with no argument, the least of the three
    fat(who) { if (who === undefined) return Math.min(st[0].fat, st[1].fat, st[2].fat); const s = st[ix(who)]; return s ? s.fat : 0; },
    addFat(who, amt) { const i = ix(who); if (i >= 0) fatten(i, amt); },
    down: DOWN,
    worst(who) { const s = st[ix(who)]; if (!s) return null; let k = null, m = TH; for (const q of KEYS) if (s[q] >= m) { m = s[q]; k = q; } return k && NAME[k]; },
    mood(cub) {
      const i = ix(cub), s = st[i], m = moods[i]; if (!s) return moods[0];
      const v = Math.max(s.hunger, s.tired);
      m.lag = clamp((v - 0.5) / 0.4); m.sit = v > 0.88; m.close = s.fear > 0.5 || s.cold > 0.6;
      return m;
    },
    show() { /* the panel is always up now; kept so old callers still work */ },
    reset() { const z = [[0.62, 0.05], [0.52, 0.05], [0.53, 0.08]]; st.forEach((q, i) => { q.hunger = z[i][0]; q.tired = z[i][1]; q.cold = 0; q.fear = 0; q.health = Math.min(1, q.health + 0.2); }); }, // a new morning
    get open() { return hud.open; }, set open(v) { hud.open = !!v; },
  };

  // the panel is drawn in its own pixels, the size of an art pixel at normal zoom, so pinching the world does not resize it
  const measure = (ctx, view) => {
    const cv = ctx.canvas, key = cv.width + ':' + cv.height + ':' + innerWidth + ':' + innerHeight;
    if (key !== hud.key) {
      hud.key = key;
      const css = Math.max(2, Math.round(Math.sqrt(innerWidth * innerHeight) / 330)), dpc = cv.width / (cv.clientWidth || cv.width);
      hud.hq = Math.max(1, Math.round(css * dpc)); hud.HW = cv.width / hud.hq; hud.HH = cv.height / hud.hq;
      const bar = document.getElementById('hud'), r = bar && bar.getBoundingClientRect();
      hud.y = r && r.height ? Math.ceil(r.bottom / css) + 1 : 23;
      hud.pw = Math.max(96, Math.min(132, Math.floor(hud.HW) - 6));
    }
    hud.q = view.q;
  };
  const faceOf = (i, fr) => {
    const state = N.worst(i === 0 ? 'mother' : i - 1) || 'ok', key = i + state + (state === 'cold' ? fr : 0);
    let c = cache.get(key); if (!c) { c = face(FUR[i], state, fr); cache.set(key, c); }
    return c;
  };
  const icon = (ctx, k, x, y, col, hi) => { const rows = ICON[k]; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const ch = rows[j][i]; if (ch === '.') continue; ctx.fillStyle = ch === '+' ? '#7fae36' : (i + j < 3 && ch === '#' ? hi : col); ctx.fillRect(x + i, y + j, 1, 1); } };
  const bar = (ctx, u, k, x, y, w, h, t, alpha) => {
    const v = clamp(u.v[k]), fw = Math.max(v > 0.02 ? 1 : 0, Math.round(w * v)), low = v < 0.3 && k < 3;
    ctx.globalAlpha = alpha; ctx.fillStyle = '#120c0a'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = low && Math.sin(t * 6) > 0 ? '#5a1c22' : '#3a2a24'; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = alpha * (low ? 0.7 + 0.3 * Math.sin(t * 6) : 1);
    ctx.fillStyle = BAR[k][1]; ctx.fillRect(x, y, fw, h);
    if (h > 1) { ctx.fillStyle = BAR[k][2]; ctx.fillRect(x, y, fw, 1); }
    if (u.fl[k] > 0) { ctx.globalAlpha = alpha * Math.min(1, u.fl[k] * 2.2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, Math.max(fw, 2), h); }
    ctx.globalAlpha = 1;
  };
  const card = (ctx, x, y, w, h, a) => {
    ctx.globalAlpha = a; ctx.fillStyle = '#08120e'; ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2); ctx.globalAlpha = 1;
  };

  world.ext.push({
    tap(wx, wy) {
      if (G.intro || hud.in < 0.5) return false;
      const k = hud.q / hud.hq, sx = (wx - world.cam.x) * k, sy = (wy - world.cam.y) * k;
      if (hud.open) { hud.open = false; return true; } // anywhere closes it, and the tap goes no further
      if (sx >= hud.x - 2 && sx <= hud.x + hud.w + 2 && sy >= hud.y - 2 && sy <= hud.y + hud.h + 2) { hud.open = true; G.sfx('bubble'); return true; }
      return false;
    },
    update(dt) {
      // hunger climbs all day: an unfed cub is plainly hungry about three minutes in
      // they wake hungry; after that hunger creeps, so one proper meal carries the family through an area
      const hk = DOWN ? 2 : 1; st[0].hunger += dt * 0.0003 * hk; st[1].hunger += dt * 0.0004 * hk; st[2].hunger += dt * 0.00042 * hk;
      const rest = !b.moving && b.idle > 3;
      for (let i = 0; i < 3; i++) {
        const s = st[i], e = i ? cubs[i - 1] : b, k = i ? 1 : 0.5, u = ui[i];
        if (DOWN) e.plump = i ? s.fat : s.fat * 0.9; // the mother too: a little rounder with every meal
        s.tired += dt * k * (rest ? -0.006 : b.moving ? (b.run ? 0.0034 : 0.0011) : 0);
        const wet = world.kindAt(e.x, e.y) === 2;
        // a swim chills a bear a little, never much: it tops out low, and a minute of dry walking clears it
        if (wet) { const cap = i ? 0.3 : 0.18; if (s.cold < cap) s.cold = Math.min(cap, s.cold + dt * (i ? 0.03 : 0.008)); } else s.cold -= dt * 0.02;
        s.fear -= dt * (rest ? 0.05 : 0.025);
        for (const q of KEYS) s[q] = s[q] < 0 ? 0 : s[q] > 1 ? 1 : s[q];
        // health moves slowly: it only falls after food or comfort has been very low for a while
        const food = 1 - s.hunger, comf = comfortOf(s);
        if (food < 0.12) u.low += dt; else u.low = Math.max(0, u.low - dt * 2); // health follows food alone now
        if (u.low > 20) s.health -= dt * 0.0007; else if (food > 0.4) s.health += dt * 0.0025;
        s.health = s.health < 0 ? 0 : s.health > 1 ? 1 : s.health;
        for (let j = 0; j < NB; j++) {
          const tg = target(i, j);
          if (Math.abs(tg - u.last[j]) > 0.045) u.fl[j] = 0.55;
          u.last[j] = tg; u.v[j] += (tg - u.v[j]) * Math.min(1, dt * 3.5); if (u.fl[j] > 0) u.fl[j] -= dt;
        }
        // how far the cub is from her: its face shrinks with distance and fades when it is out of sight
        if (i) {
          const d = Math.hypot(e.x - b.x, (e.y - b.y) / ysc), off = e.x < world.cam.x - 4 || e.x > world.cam.x + world.W + 4 || e.y < world.cam.y - 2 || e.y > world.cam.y + world.H + 12;
          const far = d > 260 || (off && d > 90), size = 1 - 0.42 * clamp((d - 40) / 180) ** 0.85;
          u.far = far; u.ang = Math.atan2(e.y - b.y, e.x - b.x);
          u.size += (size - u.size) * Math.min(1, dt * 4); u.a += ((far ? 0.38 : 1) - u.a) * Math.min(1, dt * 4);
        }
      }
      hud.in += ((G.intro ? 0 : 1) - hud.in) * Math.min(1, dt * 1.6);
      hud.k += ((hud.open ? 1 : 0) - hud.k) * Math.min(1, dt * 12);
    },
    overlay(ctx, view) {
      if (hud.in < 0.03) return;
      measure(ctx, view);
      const hq = hud.hq, t = view.t, fr = (t * 9) & 1, x0 = hud.x, y0 = hud.y;
      ctx.setTransform(hq, 0, 0, hq, 0, 0);
      const A = hud.in, col = 1 - hud.k;
      if (col > 0.03) { // collapsed: three faces, three bars under each
        card(ctx, x0, y0, hud.w, hud.h, 0.6 * A * col);
        for (let i = 0; i < 3; i++) {
          const u = ui[i], c = faceOf(i, fr), sx = x0 + 2 + i * 21, s = i ? u.size : 1, w = Math.round(c.width * s), h = Math.round(c.height * s), al = A * col * u.a;
          ctx.globalAlpha = al; ctx.drawImage(c, sx + ((19 - w) >> 1), y0 + 1 + (18 - h), w, h);
          if (i && u.far) { ctx.fillStyle = '#f3ea78'; ctx.globalAlpha = A * col * (0.6 + 0.4 * Math.sin(t * 5)); ctx.fillRect(Math.round(sx + 9 + Math.cos(u.ang) * 9), Math.round(y0 + 10 + Math.sin(u.ang) * 8), 2, 2); }
          SHOW.forEach((k, n) => bar(ctx, u, k, sx + 2, y0 + 20 + n * 3, 15, 2, t, A * col * (i && u.far ? 0.55 : 1)));
          ctx.globalAlpha = A * col * (i && u.far ? 0.55 : 0.9); ctx.font = `5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#e8f0d0'; ctx.fillText(WHO[i], sx + 9.5, y0 + 20 + SHOW.length * 3); ctx.textAlign = 'left';
        }
      }
      if (hud.k > 0.03) { // open: a row each, with names and labels
        const pw = hud.pw, rh = DOWN ? 33 : 26, ph = hud.ph = rh * 3 + 5, a = A * hud.k, px = x0, py = y0 - Math.round((1 - hud.k) * 4);
        card(ctx, px, py, pw, ph, 0.9 * a);
        ctx.globalAlpha = a; ctx.fillStyle = '#f3ea78'; ctx.fillRect(px + 1, py, pw - 2, 1);
        ctx.textBaseline = 'top'; ctx.textAlign = 'left';
        for (let i = 0; i < 3; i++) {
          const u = ui[i], ry = py + 4 + i * rh, c = faceOf(i, fr), s = st[i];
          if (i) { ctx.globalAlpha = a * 0.25; ctx.fillStyle = '#e8f0d0'; ctx.fillRect(px + 4, ry - 2, pw - 8, 1); }
          ctx.globalAlpha = a * (i ? Math.max(0.5, u.a) : 1); ctx.drawImage(c, px + 3, ry + 5);
          ctx.globalAlpha = a; ctx.font = `600 8px ${FONT}`; ctx.fillStyle = '#f3ea78'; ctx.fillText(WHO[i], px + 25, ry);
          const w0 = N.worst(i === 0 ? 'mother' : i - 1), say = i && u.far ? 'far away' : w0 ? SAY[w0] : s.health < 0.5 ? 'weak' : '';
          if (say) { ctx.font = `7px ${FONT}`; ctx.fillStyle = say === 'far away' ? '#9cc08a' : '#ffb0a0'; ctx.textAlign = 'right'; ctx.fillText(say, px + pw - 5, ry + 1); ctx.textAlign = 'left'; }
          for (let n = 0; n < SHOW.length; n++) {
            const k = SHOW[n], ly = ry + 10 + n * 7, key = BAR[k][0];
            ctx.globalAlpha = a; icon(ctx, key, px + 25, ly + 1, BAR[k][1], BAR[k][2]);
            ctx.font = `7px ${FONT}`; ctx.fillStyle = '#e8f0d0'; ctx.fillText(LABEL[key], px + 33, ly);
            bar(ctx, u, k, px + (DOWN ? 78 : 68), ly + 2, pw - (DOWN ? 84 : 74), 3, t, a);
          }
        }
      }
      ctx.globalAlpha = 1; ctx.setTransform(view.q, 0, 0, view.q, 0, 0);
    },
  });
}
