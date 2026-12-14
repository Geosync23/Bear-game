// life system: the small animals of an area, their voices, and the talk that passes between them.
// See game.js for the extension interface. Exposes on G:
//   G.say(entity, text, opts) -> seconds until that bubble has finished
//       entity: anything with { x, y } in world pixels (optional z, bh = bubble height above its feet)
//       opts:   { delay, dur, h }   delay before it shows, how long it stays, height override
//   G.hush(seconds)      no ambient cross-talk for a while (use around scripted moments)
//   G.gossip(about, lines, opts) -> true if someone spoke
//       a small animal near `about` ({x, y}) says `lines` (strings, in order); if none is close a
//       songbird flies in to say it. For moments whose own cast will not explain themselves.
//       opts: { delay, r }   seconds before the first line, how near the speaker must be
//   G.life               this system (G.life.ents, G.life.duck, G.life.frogsQuiet, G.life.stage)
import { rng, clamp } from './util.js';
import { Creature } from './creatures.js';

const TAU = Math.PI * 2;
const FONT = '7px "Pixelify Sans", ui-monospace, Menlo, Consolas, monospace';
const INK = '#2a1c14', PAPER = '#fff8e4';
// how far above its feet each kind of animal carries a bubble
const BH = { squirrel: 20, frog: 9, bird: 11, duck: 21, duckling: 10, hedgehog: 12, rabbit: 17, deer: 40, fox: 24 };

// ----- what they say. Short, dry, kind. Nobody explains anything.
const SOLO = {
  bird: ['Bears. Late ones.', 'Oh. A big one.', 'Mind the nest!', 'Still down here?', 'Look at their feet.', 'Spring is half gone, you know.', 'Everyone else went up.'],
  squirrel: ['Mine. All of this. Mine.', 'Do not dig there.', 'Not scared. Busy.', 'Big. Very big.', 'I buried that.'],
  rabbit: ['So loud.', 'They squeak.', 'Is it looking at me?', 'Stay still. Stay still.', 'The small one sneezed.'],
  frog: ['Splashers.', 'Too many feet.', 'It was quiet.', 'Wet enough for you?'],
  hedgehog: ['No.', 'I am a rock.', 'Hm.'],
  duck: ['Stay in line.', 'Eleven. Still eleven.', 'Paddle, dear. Paddle.'],
};
// [kindA, kindB, [who, line] ...]; `after` = seconds into the day before it may play
const CONVOS = [
  ['bird', 'squirrel', [0, 'Bears.'], [1, 'Late ones.'], [0, 'Very.']],
  ['squirrel', 'bird', [0, 'The small one is watching me.'], [1, 'He watches everything.']],
  ['rabbit', 'rabbit', [0, 'The loud one fell over.'], [1, 'Again?'], [0, 'Again.']],
  ['frog', 'frog', [0, 'Bear.'], [1, 'Bear.'], [0, '…Bear.']],
  ['rabbit', 'bird', [0, 'Why are they still down here?'], [1, 'Slept in.']],
  ['squirrel', 'squirrel', [0, 'She looks thin.'], [1, 'Long winter.']],
  ['bird', 'rabbit', [0, 'First day out. Look at them go.'], [1, 'They will learn.']],
  ['frog', 'bird', [0, 'Tell them to walk softer.'], [1, 'You tell them.']],
  ['bird', 'frog', [0, 'The little one sneezed at a butterfly.'], [1, 'Bless him.']],
  ['hedgehog', 'rabbit', [0, 'Is it gone?'], [1, 'No.'], [0, '…Now?']],
  ['rabbit', 'squirrel', [0, 'You ran.'], [1, 'I climbed. It is different.']],
  ['bird', 'bird', [0, 'She keeps looking back at them.'], [1, 'They do that.']],
];
const WATER = {
  bird: ['Up the stream, bears. Up!', 'The lake is at the top of the water.', 'Keep the stream on one side of you.'],
  squirrel: ['Stream is that way. Not here. That way.', 'Everything big follows the water up.'],
  rabbit: ['Stay by the water. It is easy to get turned round.', 'The stream goes where you are going.'],
  frog: ['The water came from the lake. Go and ask it.', 'Lost? Listen. It is never quiet, the stream.'],
  hedgehog: ['Water. Up. Go.'],
};
// after dark there are fewer voices, and they keep them down
const NIGHT_SOLO = {
  frog: ['Dark enough for you?', 'Mind the edge. It is deeper than it looks.', 'We sing so you can hear the water.', 'Bears. At this hour.'],
  hedgehog: ['Late.', 'Hm. Bears.', 'I am busy. It is my morning.', 'Mind the slugs.'],
  rabbit: ['Should be asleep.', 'Shh.', 'Is it morning? No.'],
};
const NIGHT_WATER = {
  frog: ['Keep the water on one side of you.', 'Up. The lake is up. A way yet.', 'Lost? Listen for us. We are always by the water.'],
  hedgehog: ['Stream. That way. Loud thing.', 'Everything goes up the water. Even at night.'],
  rabbit: ['The stream is never quiet. Follow that.'],
};
const FLUSH = ['Rude.', 'Honestly.', 'Every time.', 'I was eating!'];
const VOICE_SFX = { bird: 'chirp', duck: 'quack', duckling: 'peep', frog: 'frog', squirrel: 'squeak', rabbit: 'bubble', hedgehog: 'bubble', badger: 'grumble', doe: 'bleat', deer: 'bleat', fawn: 'bleat', muskrat: 'chitter', muskit: 'peep' };

function drawEnt(ctx, sx, sy, world) { world.game.life.draw(ctx, this, sx, sy); }

class Life {
  constructor(G) {
    const w = this.w = G.world, R = this.R = rng(w.S.seed * 7 + 3), sp = G.spots || {};
    this.G = G; this.C = {}; this.ents = []; this.vis = []; this.bub = []; this.rects = [];
    this.quiet = 0; this.chatT = 10 + R() * 8; this.used = new Set(); this.lastSay = -99; this.mobT = 14 + R() * 10; this.tick = 0;
    this.frogsQuiet = 0;

    // places a bird might come down: the named perches, and all along the trail
    const perch = this.perch = (sp.perches || []).map(p => [p[0], p[1]]);
    for (const path of w.S.world.paths || []) for (let i = 0; i < path.length - 1; i++) for (let u = 0.25; u < 1; u += 0.5) {
      const x = path[i][0] + (path[i + 1][0] - path[i][0]) * u, y = path[i][1] + (path[i + 1][1] - path[i][1]) * u;
      if (this.ok(x, y)) perch.push([x, y]);
    }
    for (const id in w.props) { const p = w.props[id]; if (p.type === 'log' || p.type === 'rock') perch.push([p.x, p.y + 5]); }

    const add = (kind, x, y, o) => { const e = Object.assign({ k: 3, kind, x, y, yaw: R() * TAU, ph: R(), t: R() * 3, z: 0, state: 'idle', voice: kind.slice(0, 4) === 'bird' ? 'bird' : kind, far: 0, draw: drawEnt }, o); e.bh = BH[e.voice]; this.ents.push(e); return e; };
    const night = this.night = !!w.S.night; // after dark: squirrels and songbirds are asleep; hedgehogs are out
    const home = G.area === 'home'; // first snow: nearly everyone is asleep or gone
    for (let i = 0; i < (night ? 0 : home ? 1 : 9); i++) { const p = this.land(); if (p) add('squirrel', p[0], p[1], { state: 'forage', sh: 4, roam: true }); }
    for (let i = 0; i < (night ? 8 : home ? 0 : 3); i++) { const p = this.land(); if (p) add('hedgehog', p[0], p[1], { state: 'walk', sh: 5, roam: true }); }
    for (let i = 0; i < (night ? 0 : home ? 3 : 20); i++) {
      const q = perch.length ? perch[(R() * perch.length) | 0] : null, p = q && i % 3 ? this.land(q[0], q[1], 26) : this.land();
      if (p) add(['bird_r', 'bird_b', 'bird_y'][i % 3], p[0], p[1], { state: 'ground', sh: 2, roam: true });
    }
    // frogs live on the banks: find dry points right at the water, and the water beside each
    const B = w.bounds, banks = [];
    for (let i = 0; i < 7000 && banks.length < 20; i++) {
      const x = B[0] + R() * (B[2] - B[0]), y = B[1] + R() * (B[3] - B[1]);
      if (w.inside(x, y) < 4 || w.kindAt(x, y) === 2) continue;
      const wd = w.waterAt(x, y); if (wd > -2.5 || wd < -9) continue;
      if (banks.some(b => Math.hypot(b[0] - x, b[1] - y) < 20)) continue;
      let wp = null;
      for (let a = 0; a < 16 && !wp; a++) for (const l of [8, 13, 18]) { const wx = x + Math.cos(a / 16 * TAU) * l, wy = y + Math.sin(a / 16 * TAU) * l * w.ysc; if (w.kindAt(wx, wy) === 2 && w.waterAt(wx, wy) > 2) { wp = [wx, wy]; break; } }
      if (wp) banks.push([x, y, wp[0], wp[1]]);
    }
    if (!home) for (const b of banks) add('frog', b[0], b[1], { state: 'sit', hx: b[0], hy: b[1], wx: b[2], wy: b[3], sh: 3 });

    // ----- the trail is the busiest place: more squirrels and rabbits along it
    const trail = (w.S.world.paths || [])[0] || [], seg = []; let tlen = 0;
    for (let i = 0; i < trail.length - 1; i++) { const l = Math.hypot(trail[i + 1][0] - trail[i][0], (trail[i + 1][1] - trail[i][1]) / w.ysc); seg.push([tlen, l]); tlen += l; }
    const along = s => { s = clamp(s, 0, tlen - 0.01); for (let i = 0; i < seg.length; i++) if (s < seg[i][0] + seg[i][1]) { const u = (s - seg[i][0]) / seg[i][1]; return [trail[i][0] + (trail[i + 1][0] - trail[i][0]) * u, trail[i][1] + (trail[i + 1][1] - trail[i][1]) * u]; } return trail[trail.length - 1]; };
    if (tlen > 0) {
      for (let i = 0; i < (night || home ? 0 : 5); i++) { const q = along((i + 0.3 + R() * 0.5) / 5 * tlen), p = this.land(q[0], q[1], 46); if (p) add('squirrel', p[0], p[1], { state: 'forage', sh: 4, roam: true }); }
      if (w.kinds.rabbit) for (let i = 0; i < 7; i++) { const q = along((i + 0.2 + R() * 0.6) / 7 * tlen), p = this.land(q[0], q[1], 52); if (p) w.critters.push({ k: 2, kind: 'rabbit', x: p[0], y: p[1], tx: p[0], ty: p[1], yaw: R() * TAU, state: 'idle', t: R() * 4, ph: R(), heart: 0 }); }
    }

    // ----- the story, in other animals' mouths, staged up the trail from the den to the far end.
    // Each waits where a walker will pass, says its piece once, then goes back to being an animal.
    const stage = this.stage = []; this.hinted = {}; this.hintT = 3; this.live = 0; this.seenNotes = new Set(); this.fell = 0; this.fellT = 0;
    const beat = (e, r, lines, after, delay, reply) => { if (e) stage.push({ e, r, lines, after, delay: delay || 0, done: false, rel: 0, reply }); };
    this.along = along; this.tlen = tlen; this.trail = trail;
    // everything staged below belongs to the Den Meadow; any other area gets the animals, the talk and nothing scripted
    const den = G.area === 'den-meadow';
    if (den && sp.wake && tlen > 300) { // a songbird comes down by the den the moment the family is out: the first voice of the game
      const p = this.land(sp.wake[0] + 70, sp.wake[1] - 150, 30) || [sp.wake[0] + 60, sp.wake[1] - 120];
      this.guide = { e: add('bird_y', p[0], p[1], { state: 'staged', sh: 2 }), state: 'wait', t: 0, s: 0, s0: 0, nag: 0, at: [sp.wake[0] + 30, sp.wake[1] - 30] };
    }
    if (den && tlen > 300) { // a rabbit beside the trail, a little way up
      const q = along(250), p = this.land(q[0] - 22, q[1] - 4, 9) || this.land(q[0], q[1], 30);
      if (p) beat(add('rabbit', p[0], p[1], { state: 'staged', sh: 4, voice: 'rabbit' }), 96, ["Still down here? Best hurry.", "The lake won't wait.", 'Mind my burrow, little ones.', "They're very... bouncy."], 'critter', 0, ['He says that to everyone.', 'He has never left this field.']);
    }
    { // a frog on the pond bank nearest the trail
      const pond = (w.S.world.ponds || [])[0]; let f = null, fd = 1e9;
      if (den && pond && tlen) for (const e of this.ents) if (e.kind === 'frog' && Math.abs(e.x - pond[0]) < pond[2] + 30 && Math.abs(e.y - pond[1]) < pond[3] + 30) { let m = 1e9; for (let s = 0; s < tlen; s += 30) { const q = along(s); m = Math.min(m, Math.hypot(q[0] - e.x, (q[1] - e.y) / w.ysc)); } if (m < fd) { fd = m; f = e; } }
      if (f) { f.staged = true; beat(f, 92, ['Follow the water up.', "That's all there is to it.", "I'd come too. But. Legs.", 'Tell the lake I said hello.'], 'sit', 0, ['He says hello to the lake every year.', 'It has never answered.']); }
    }
    if (den && tlen > 600) { // where the stream comes in under the trees: the way out, and three small animals to say so
      const ex = (w.S.world.exits || [])[0], q = ex ? [ex.x, ex.y] : along(tlen - 40), at = (dx, dy, r) => this.land(q[0] + dx, q[1] + dy, r) || this.land(q[0], q[1] + 40, 40);
      const p1 = at(-30, 34, 12), p2 = at(22, 40, 12), p3 = at(-4, 56, 12);
      this.exitBeat = { x: q[0], y: q[1], done: false, who: [p1 && add('squirrel', p1[0], p1[1], { state: 'staged', sh: 4 }), p2 && add('bird_b', p2[0], p2[1], { state: 'staged', sh: 2 }), p3 && add('rabbit', p3[0], p3[1], { state: 'staged', sh: 4, voice: 'rabbit' })].filter(Boolean) };
    }

    // the duck and her eleven
    const dw = sp.duckWalk;
    if (den && dw && dw.length) {
      // they wait a little way off the trail, somewhere no tree crown hides them
      let s0 = dw[0], bs = -1;
      for (let a = 0; a < 16; a++) {
        const x = dw[0][0] + Math.cos(a / 16 * TAU) * 44, y = dw[0][1] + Math.sin(a / 16 * TAU) * 44 * w.ysc; if (!this.ok(x, y) || w.kindAt(x, y) === 1) continue;
        let m = 1e9; for (const tr of w.trees) { const dy = tr.y - y; if (dy > -12 && dy < 110) m = Math.min(m, Math.abs(tr.x - x) - (tr.s.cw || 30) * 0.9 + (dy < 0 ? 20 : 0)); }
        m = Math.min(m, 30) - (x > dw[0][0] ? 6 : 0); if (m > bs) { bs = m; s0 = [x, y]; }
      }
      const mom = add('duck', s0[0], s0[1], { state: 'duck', sh: 6, yaw: Math.atan2((dw[0][1] - s0[1]) / w.ysc, dw[0][0] - s0[0]) });
      const kids = [];
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, l = 6 + (i % 3) * 3; kids.push(add('duckling', s0[0] - 8 + Math.cos(a) * l, s0[1] + 3 + Math.sin(a) * l * 0.5, { state: 'duck', sh: 2 })); }
      this.duck = { state: 'wait', mom, kids, route: dw, leg: 0, t: 0, late: 0, cubT: 0 };
    }
  }

  cr(kind) { return this.C[kind] || (this.C[kind] = new Creature(kind, this.w.S)); }
  ok(x, y) { const w = this.w; return w.inside(x, y) > 8 && w.kindAt(x, y) !== 2; }
  // a random walkable point: anywhere, or within r of (cx, cy)
  land(cx, cy, r) {
    const w = this.w, R = this.R, B = w.bounds;
    for (let i = 0; i < 40; i++) {
      let x, y;
      if (cx === undefined) { x = B[0] + R() * (B[2] - B[0]); y = B[1] + R() * (B[3] - B[1]); }
      else { const a = R() * TAU, l = (0.3 + 0.7 * R()) * r; x = cx + Math.cos(a) * l; y = cy + Math.sin(a) * l * w.ysc; }
      if (this.ok(x, y)) return [x, y];
    }
    return null;
  }
  // just out of sight of the bear, so the forest is never empty where the player is
  ring() {
    const w = this.w, R = this.R, b = w.bear, r0 = Math.max(w.W, w.H / w.ysc) * 0.62 + 16;
    for (let i = 0; i < 12; i++) { const a = R() * TAU, l = r0 + R() * 130, x = b.x + Math.cos(a) * l, y = b.y + Math.sin(a) * l * w.ysc; if (this.ok(x, y)) return [x, y]; }
    return null;
  }
  step(e, tx, ty, sp, dt, stride) {
    const ysc = this.w.ysc, dx = tx - e.x, dy = (ty - e.y) / ysc, d = Math.hypot(dx, dy);
    if (d < 1.5) return true;
    const st = Math.min(d, sp * dt);
    e.x += dx / d * st; e.y += dy / d * st * ysc;
    let da = Math.atan2(dy, dx) - e.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); e.yaw += clamp(da, -dt * 14, dt * 14);
    e.ph = (e.ph + dt * sp / stride) % 1; e.mv = true;
    return false;
  }
  face(e, x, y, dt) { let da = Math.atan2((y - e.y) / this.w.ysc, x - e.x) - e.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); e.yaw += clamp(da, -dt * 8, dt * 8); }
  dist(e, o) { return Math.hypot(e.x - o.x, (e.y - o.y) / this.w.ysc); }
  // distance to the nearest bear of the family, and whether that bear is the mother
  nearBear(e) { const w = this.w; let d = this.dist(e, w.bear); for (const c of w.cubs) d = Math.min(d, this.dist(e, c) + 16); return d; }

  // ---------- speech
  say(e, text, o = {}) {
    const now = this.w.t; let start = now + (o.delay || 0);
    if (o.cut) { this.bub = this.bub.filter(b => b.e !== e || b.start <= now); for (const b of this.bub) if (b.e === e) b.end = Math.min(b.end, now + 0.15); } // a reaction: drop what she had queued
    for (const b of this.bub) if (b.e === e && b.end > start - 0.2) start = b.end + 0.25;
    // story voices take turns: one gold bubble at a time, whoever asked first. (A held line, like the elk's, does not hold the floor.)
    const gold = o.ring !== undefined ? o.ring : !!(e && e.E);
    const dur0 = o.dur || clamp(1.5 + text.length * 0.075, 2, 5.5);
    if (gold && !o.over) { let moved = true; while (moved) { moved = false; for (const b of this.bub) if (b.ring && b.e !== e && b.end - b.start < 20 && b.start < start + dur0 + 0.3 && b.end > start - 0.4) { start = b.end + 0.5; moved = true; } }
      for (const b of this.bub) if (b.e === e && b.end > start - 0.2) start = Math.max(start, b.end + 0.25); }
    const dur = o.dur || clamp(1.5 + text.length * 0.075, 2, 5.5);
    // an animal with a story to tell (anyone in an encounter) speaks in a gold-ringed bubble
    this.bub.push({ e, text, start, end: start + dur, h: o.h, ring: o.ring !== undefined ? o.ring : !!(e && e.E) });
    this.lastSay = Math.max(this.lastSay, start + dur);
    return start + dur - now;
  }
  speakers() {
    const w = this.w, out = [], x0 = w.cam.x + 14, x1 = w.cam.x + w.W - 14, y0 = w.cam.y + 34, y1 = w.cam.y + w.H - 8;
    const on = e => e.x > x0 && e.x < x1 && e.y > y0 && e.y < y1;
    for (const e of this.ents) {
      if (e.hidden || !on(e) || e.kind === 'duckling') continue;
      if (e.kind === 'duck' ? this.duck.state !== 'swim' : !(e.state === 'forage' || e.state === 'alert' || e.state === 'ground' || e.state === 'sit' || e.state === 'walk' || e.state === 'ball')) continue;
      out.push(e);
    }
    for (const c of w.critters) if (c.kind === 'rabbit' && c.state !== 'flee' && on(c)) { c.voice = 'rabbit'; c.bh = BH.rabbit; out.push(c); }
    return out;
  }
  chat() {
    const R = this.R, sp = this.speakers();
    if (!sp.length) return false;
    if (R() < 0.36 || (this.G.tutorial && this.G.tutorial.far > 6)) { // keep to the water: said often, never the same way twice
      const GW = this.G.waterLines, WT = GW ? (typeof GW === 'function' ? GW() : GW) : this.night ? NIGHT_WATER : WATER, who = sp.filter(s => WT[s.voice] && WT[s.voice].some(l => !this.used.has(l)));
      if (who.length) { const s = who[(R() * who.length) | 0], free = WT[s.voice].filter(l => !this.used.has(l)), line = free[(R() * free.length) | 0]; this.used.add(line); this.say(s, line); return true; }
    }
    if (!this.night && R() < 0.6) {
      const order = CONVOS.map((c, i) => i).sort(() => R() - 0.5);
      for (const i of order) {
        const c = CONVOS[i], opt = typeof c[c.length - 1][0] === 'number' ? {} : c[c.length - 1];
        if (this.used.has('c' + i) || (opt.after && this.w.t < opt.after)) continue;
        for (const a of sp) {
          if (a.voice !== c[0]) continue;
          const b = sp.find(o => o !== a && o.voice === c[1] && this.dist(a, o) < 150);
          if (!b) continue;
          let at = 0;
          for (let j = 2; j < c.length; j++) { if (typeof c[j][0] !== 'number') break; at = this.say(c[j][0] ? b : a, c[j][1], { delay: at + (j > 2 ? 0.35 : 0) }); }
          this.used.add('c' + i);
          return true;
        }
      }
    }
    const e = sp[(R() * sp.length) | 0], pool = (this.night ? NIGHT_SOLO : SOLO)[e.voice]; if (!pool) return false;
    let free = pool.filter(l => !this.used.has(l));
    if (!free.length) { for (const l of pool) this.used.delete(l); free = pool; }
    const line = free[(R() * free.length) | 0];
    this.used.add(line); this.say(e, line);
    return true;
  }

  // someone small and nearby remarks on `about`; failing that, a bird comes over to do it
  gossip(about, lines, o = {}) {
    const w = this.w, R = this.R; let e = null, bd = o.r || 170, at = o.delay || 0;
    for (const s of this.speakers()) { if (s === about) continue; const d = this.dist(s, about); if (d < bd) { bd = d; e = s; } }
    if (!e) {
      bd = 460;
      for (const s of this.ents) if (s.voice === 'bird' && s.state === 'ground') { const d = this.dist(s, about); if (d < bd) { bd = d; e = s; } }
      let g = null;
      for (let i = 0; e && i < 14 && !g; i++) { const p = this.land(about.x, about.y, 58); if (p && Math.hypot(p[0] - about.x, (p[1] - about.y) / w.ysc) > 30 && Math.hypot(p[0] - w.bear.x, (p[1] - w.bear.y) / w.ysc) > 48) g = p; }
      if (!e || !g) return false;
      const dd = Math.hypot(g[0] - e.x, (g[1] - e.y) / w.ysc);
      e.state = 'fly'; e.u = 0; e.fx = e.x; e.fy = e.y; e.gx = g[0]; e.gy = g[1]; e.T = 0.5 + dd / 130; e.zh = 20 + dd * 0.08; e.tx = undefined; e.calm = 8;
      e.yaw = Math.atan2((g[1] - e.y) / w.ysc, g[0] - e.x); at += e.T + 0.2;
    }
    for (let i = 0; i < lines.length; i++) at = this.say(e, lines[i], { delay: at + (i ? 0.3 : 0) });
    this.quiet = Math.max(this.quiet, at + 4);
    return true;
  }
  // the songbird by the den: says what the day is about, then shows the way a few hops at a time
  guiding(dt) {
    const g = this.guide; if (!g || g.state === 'done') return;
    const w = this.w, b = w.bear, e = g.e, G = this.G;
    const prog = () => { let best = 0, bd = 1e9; for (let s = 0; s <= this.tlen; s += 12) { const q = this.along(s), d = Math.hypot(q[0] - b.x, (q[1] - b.y) / w.ysc); if (d < bd) { bd = d; best = s; } } return [best, bd]; };
    const flyTo = (x, y) => { const dd = Math.hypot(x - e.x, (y - e.y) / w.ysc); e.state = 'fly'; e.u = 0; e.fx = e.x; e.fy = e.y; e.gx = x; e.gy = y; e.T = 0.35 + dd / 150; e.zh = 10 + dd * 0.12; e.tx = undefined; e.yaw = Math.atan2((y - e.y) / w.ysc, x - e.x); G.sfx('chirp', { x: e.x, y: e.y, vol: 0.5 }); };
    if (e.state === 'ground') e.state = 'staged'; // landed: she waits, and is not scared off
    // why the family is walking at all, in four breaths
    const goal = at => { for (const [l, d] of [['Hard winter. Your den opened late.', 2.9], ["Everyone's gone up to the lake.", 2.7], ['Follow the stream up. Come on!', 2.7]]) at = this.say(e, l, { delay: at + 0.25, dur: d }); return at; };
    if (e.state === 'staged') this.face(e, b.x, b.y, dt);
    g.t += dt;
    if (g.state === 'wait') { if (this.live > 0.7) { flyTo(g.at[0], g.at[1]); g.state = 'come'; g.t = 0; } }
    else if (g.state === 'come') {
      if (e.state !== 'staged') return;
      // first things first: they have been asleep all winter, and there are berries a few steps away
      const B0 = g.bush = G.food && G.food.berries && G.food.berries.find(B => B.p && B.p.id === 'berry0');
      let at = this.say(e, "Oh! Someone's still here.", { delay: 0.2, dur: 2.2 });
      g.s0 = prog()[0];
      if (B0 && B0.bites < 4) {
        at = this.say(e, "You've been in there a long time.", { delay: at + 0.25, dur: 2.6 });
        at = this.say(e, 'You must be starving. All three of you.', { delay: at + 0.25, dur: 2.9 });
        at = this.say(e, 'Berries. Right here. Look.', { delay: at + 0.25, dur: 2.6 });
        g.state = 'tobush'; g.t = 0; g.end = at - 2.4; this.quiet = Math.max(this.quiet, at + 30);
      } else { at = goal(at); g.state = 'talk'; g.t = 0; g.end = at; this.quiet = Math.max(this.quiet, at + 8); }
    } else if (g.state === 'tobush') {
      if (g.t > g.end) { e.z = 0; flyTo(g.bush.x + 1, g.bush.y - 1); g.state = 'bush'; g.t = 0; g.hintT = 0; g.perch = true; }
    } else if (g.state === 'bush') {
      const B0 = g.bush;
      if (e.state === 'staged' && g.perch) { e.z += (B0.r * 1.25 - e.z) * Math.min(1, dt * 10); e.x = B0.x + 1; e.y = B0.y - 1; } // up on top of it
      g.hintT -= dt; if (g.hintT < 0 && e.state === 'staged') { g.hintT = 5.5; G.food.hint('berries'); }
      if (B0.bites >= 4) { g.state = 'ate'; g.t = 0; return; }
      if (g.t > 8 && !g.nudge && e.state === 'staged') { g.nudge = 1; this.say(e, 'Go on. Eat.'); }
      if (prog()[0] > g.s0 + 90) { // she has gone without eating: say the rest on the wing
        e.z = 0; g.perch = false; this.say(e, 'Not hungry? Well. There is food all up the stream.'); const at = goal(3.2);
        g.state = 'talk'; g.t = 0; g.end = at; g.s0 = prog()[0];
      }
    } else if (g.state === 'ate') {
      // both cubs get their noses in, then the reason for the day
      const B0 = g.bush;
      w.cubs.forEach((c, i) => { if (g.t < 4.2) { if (!c.lead || c.leadBy === 'guide') { c.lead = { x: B0.x + (i ? 11 : -12), y: B0.y + 6 + i }; c.leadBy = 'guide'; if (this.dist(c, c.lead) < 5) { c.pose = 'eat'; c.poseBy = 'guide'; c.yaw = Math.atan2((B0.y - c.y) / w.ysc, B0.x - c.x); } } } else if (c.leadBy === 'guide') { c.lead = null; c.leadBy = null; if (c.poseBy === 'guide') { c.pose = null; c.poseBy = null; } } });
      if (g.t > 1.6 && !g.told) {
        g.told = 1; let at = this.say(e, 'Better. Now you know what to look for.', { dur: 2.8 });
        at = this.say(e, 'Eat when you come to a new place. Once is plenty.', { delay: at + 0.25, dur: 3.2 });
        g.end = goal(at); this.quiet = Math.max(this.quiet, g.end + 8);
      }
      if (g.told && g.t > 4.3) { g.state = 'talk'; g.t = 4.3 - 1.6; g.s0 = prog()[0]; e.z = 0; g.perch = false; }
    } else if (g.state === 'talk') {
      // she starts to lead as she finishes, or at once if the family is already on its way
      if (g.t > g.end - 1.2 || prog()[0] > g.s0 + 34) { g.state = 'lead'; g.s = g.s0; g.t = 9; }
    } else if (g.state === 'lead') {
      if (e.state !== 'staged') return;
      const [ps, pd] = prog();
      if (ps > g.s0 + 270 && pd < 90) { this.say(e, "That's it. Keep to the water."); g.state = 'done'; this.stageOut = w.t + 4; return; }
      // hop on ahead whenever she has nearly caught up (or straight away, the first time)
      if (g.t > 8.5 || ps > g.s - 34 && pd < 70) { g.s = Math.max(g.s, ps) + 62; let q = this.along(g.s); const bg = G.spots && G.spots.badger; if (bg && Math.hypot(q[0] - bg[0], (q[1] - bg[1]) / w.ysc) < 44) { g.s += 46; q = this.along(g.s); } flyTo(q[0] + 9, q[1] - 2); g.t = 0; g.nag += 0; }
      else if (g.t > 7 && g.nag < 2 && ps < g.s - 50) { g.nag++; g.t = 0; this.say(e, g.nag === 1 ? 'This way!' : 'Up the stream. Come on.'); }
      if (this.live > 150) { g.state = 'done'; this.stageOut = w.t + 1; }
    }
  }
  onScreen(e) { const w = this.w; return e.x > w.cam.x + 12 && e.x < w.cam.x + w.W - 12 && e.y > w.cam.y + 30 && e.y < w.cam.y + w.H - 8; }
  // the staged voices of day one, and the small remarks that follow things the family does
  // true until the songbird by the den has said her piece: everyone else holds their tongue
  get opening() { const g = this.guide; return !!g && (g.state === 'wait' || g.state === 'come' || g.state === 'tobush' || g.state === 'bush' || g.state === 'ate' || g.state === 'talk' && g.t < g.end); }
  story(dt) {
    const w = this.w, G = this.G, b = w.bear, D = this.duck;
    this.live += dt;
    if (this.stageOut && w.t > this.stageOut) { this.stageOut = 0; if (this.guide.e.state === 'staged') { this.guide.e.state = 'ground'; this.guide.e.t = 1; this.guide.e.roam = true; } }
    const X = this.exitBeat;
    if (X && X.who.length) { // nearly there: everyone at the far end says the same thing, their own way
      for (const e of X.who) { if (e.state === 'staged') this.face(e, b.x, b.y, dt); if (e.kind === 'squirrel' && e.state === 'staged') e.pose = 'alert'; }
      if (!X.done && !this.opening && !(G.events && G.events.busy) && !(D && (D.state === 'cross' || D.state === 'count')) && Math.hypot(b.x - X.x, (b.y - X.y) / w.ysc) < 170 && this.onScreen(X.who[0])) {
        X.done = true; const [a1, a2, a3] = [X.who[0], X.who[1] || X.who[0], X.who[2] || X.who[0]];
        let at = this.say(a1, 'You made it!', { delay: 0.2 });
        at = this.say(a2, "That's the way up. Straight through the brush.", { delay: at + 0.3 });
        at = this.say(a1, 'Just follow the stream. It goes right through.', { delay: at + 0.3 });
        at = this.say(a3, "Don't leave the water and you can't get lost.", { delay: at + 0.3 });
        at = this.say(a2, 'Go on, bears. Up!', { delay: at + 0.3 });
        this.quiet = Math.max(this.quiet, at + 6); X.rel = w.t + at + 2;
      }
      if (X.rel && w.t > X.rel) { X.rel = 0; for (const e of X.who) if (e.state === 'staged') { e.state = e.kind === 'squirrel' ? 'forage' : e.voice === 'bird' ? 'ground' : 'staged'; e.t = 1; e.roam = e.voice === 'bird'; } }
    }
    for (const s of this.stage) {
      const e = s.e;
      if (s.done) {
        if (s.rel && w.t > s.rel) { // back to being an animal
          s.rel = 0; e.staged = false;
          if (s.after === 'critter') { const i = this.ents.indexOf(e); if (i >= 0) this.ents.splice(i, 1); w.critters.push({ k: 2, kind: 'rabbit', x: e.x, y: e.y, tx: e.x, ty: e.y, yaw: e.yaw, state: 'idle', t: 1.5, ph: e.ph, heart: 0 }); }
          else if (e.state === 'staged') { e.state = s.after; e.t = 0.6; }
        }
        continue;
      }
      if (e.state === 'staged') this.face(e, b.x, b.y, dt);
      if (e.kind === 'squirrel' && e.state === 'staged') e.pose = 'alert';
      if (this.live < s.delay || e.hidden || this.dist(e, b) > s.r || !this.onScreen(e)) continue;
      if (this.opening || (G.events && G.events.busy)) continue;
      if (D && (D.state === 'cross' || D.state === 'count')) continue;
      let at = 0; for (let i = 0; i < s.lines.length; i++) at = this.say(e, s.lines[i], { delay: at + (i ? 0.35 : 0) });
      if (s.reply) { const rp = s.reply; this.after = this.after || []; this.after.push([w.t + at + 0.5, () => this.gossip(e, rp, { r: 120 })]); at += 1; } // someone nearby has an opinion about that
      s.done = true; s.rel = w.t + at + 1.2; this.quiet = Math.max(this.quiet, at + 6);
    }
    if (this.after) for (let i = this.after.length - 1; i >= 0; i--) if (w.t > this.after[i][0]) { const f = this.after[i][1]; this.after.splice(i, 1); f(); }
    this.guiding(dt);
    // things an animal can say better than a tooltip: once each, when the family first comes near
    this.hintT -= dt;
    if (this.hintT <= 0 && !(D && (D.state === 'cross' || D.state === 'count')) && !this.opening && !(G.events && G.events.busy)) {
      this.hintT = 1.5;
      const f = G.food || {}, noted = id => G.notes.some(n => n.id === id), sp = G.spots || {}, near = (list, ok) => { for (const o of list || []) if (ok(o) && this.dist(o, b) < 74) return o; return null; };
      const H = this.hinted, tryIt = (id, o, lines) => { if (!H[id] && o && this.gossip(o, lines, { delay: 0.5, r: 150 })) H[id] = w.t; };
      if (!noted('logs')) tryIt('log', near(f.logs, L => !L.flipped), ["There's grubs under that.", "If you're strong."]);
      if (!noted('berries')) tryIt('berry', near(f.berries, B => B.bites < 4), ['Ripe, those. Go on.']);
      if (!noted('fish') && sp.riffle) tryIt('fish', near([{ x: sp.riffle[0], y: sp.riffle[1] }], () => true), ['Fish come up through there.', 'Stand in the shallows. Be quick.']);
      if (!noted('rub') && f.rubTree) tryIt('rub', near([f.rubTree], () => true), ['Good scratching tree, that.']);
      const sc = f.scent; if (!noted('dig') && sc && sc.a > 0.5 && sc.d < 130) tryIt('dig', { x: sc.x, y: sc.y }, ["Something's buried there.", 'Follow your nose.']);
      if (G.day && G.day.phase === 'day' && G.day.t > 0.67) tryIt('sleep', b, ["Light's going.", 'Find somewhere soft.']);
    }
    // remarks
    for (const n of G.notes) {
      if (this.seenNotes.has(n.id)) continue; this.seenNotes.add(n.id);
      if (n.id === 'salamander') this.gossip(b, ['Nobody eats the salamander.', 'He knows it, too.'], { delay: 2 });
      else if (n.id === 'fish') this.gossip(b, ['Missed.', 'They all miss, the first day.'], { delay: 1.2 });
    }
    const M = G.mother; this.fellT -= dt;
    if (M && M.standing && M.st > 2.7 && this.fell < 2 && this.fellT <= 0) { if (this.gossip(w.cubs[0], this.fell ? ['Again.'] : ['Down he goes.', 'They always try.'])) { this.fell++; this.fellT = 70; } else this.fellT = 6; }
  }

  // ---------- simulation
  update(dt) {
    const w = this.w, R = this.R, b = w.bear, t = w.t;
    this.tick++;
    if (this.G.intro) this.quiet = Math.max(this.quiet, 1.5); else this.story(dt);
    for (const bb of this.bub) if (!bb.snd && bb.start <= t) { bb.snd = 1; this.G.sfx(VOICE_SFX[bb.e.voice] || 'bubble', { x: bb.e.x, y: bb.e.y, vol: 0.6 }); }
    for (const e of this.ents) {
      e.mv = false; e.pose = undefined;
      const d = e.hidden && e.state !== 'up' && e.state !== 'under' ? 1e9 : this.nearBear(e);
      if (e.kind === 'squirrel') this.squirrel(e, dt, d);
      else if (e.kind === 'frog') this.frog(e, dt, d);
      else if (e.kind === 'hedgehog') this.hedgehog(e, dt, d);
      else if (e.voice === 'bird') this.bird(e, dt, d);
      if (!e.mv && e.state !== 'duck') e.ph = (e.ph + dt * (e.kind === 'frog' ? 0.22 : e.kind === 'squirrel' ? 0.5 : 0.55)) % 1;
      // far from the family and doing nothing: slip round to somewhere the player will soon be
      if (e.roam) {
        if (this.dist(e, b) > Math.max(w.W, w.H / w.ysc) * 0.62 + 190 && (e.state === 'forage' || e.state === 'ground' || e.state === 'walk')) { e.far += dt; if (e.far > 5 + (e.x % 7)) { // only if the family's surroundings are short of its kind
            let n = 0; for (const o of this.ents) if (o.kind === e.kind && !o.hidden && this.dist(o, b) < 230) n++;
            const p = n < (e.voice === 'bird' ? 5 : 3) ? this.ring() : null; if (p) { e.x = p[0]; e.y = p[1]; e.tx = undefined; } e.far = 0; } }
        else e.far = 0;
      }
    }
    if (this.duck) this.ducks(dt);
    // now and then a few birds go up together over nothing at all
    this.mobT -= dt;
    if (this.mobT < 0) {
      this.mobT = 16 + R() * 18;
      const on = this.ents.filter(e => e.voice === 'bird' && e.state === 'ground' && Math.abs(e.x - b.x) < w.W * 0.6 && Math.abs(e.y - b.y) < w.H * 0.6);
      if (on.length >= 2) { const c = on[(R() * on.length) | 0]; let n = 0; for (const e of on) if (n < 5 && this.dist(e, c) < 110) { n++; e.state = 'swirl'; e.t = 2.6 + R() * 1.2; e.cx = c.x; e.cy = c.y; e.a = R() * TAU; e.r = 12 + R() * 16; e.bx = e.x; e.by = e.y; } }
    }
    // cross-talk
    this.quiet -= dt; this.frogsQuiet -= dt;
    this.chatT -= dt * (b.moving ? 1 : 0.6);
    if (this.chatT <= 0 && this.quiet <= 0 && !this.opening && t > this.lastSay + 3) this.chatT = this.chat() ? 20 + R() * 18 : 3;
    if (this.bub.length && this.bub[0].end < t) this.bub.shift();
    for (let i = this.bub.length - 1; i > 0; i--) if (this.bub[i].end < t) this.bub.splice(i, 1);
  }

  squirrel(e, dt, d) {
    const w = this.w, R = this.R, b = w.bear;
    if (e.state === 'forage') {
      if (e.tx !== undefined) { if (this.step(e, e.tx, e.ty, 38, dt, 11)) { e.tx = undefined; e.t = 0.8 + R() * 3.5; } }
      else { e.t -= dt; if (e.t <= 0) { const p = this.land(e.x, e.y, 46); if (p) { e.tx = p[0]; e.ty = p[1]; } else e.t = 1; } }
      let scare = d < 56 || d < 92 && b.run;
      if (!scare && (this.tick + (e.x | 0)) % 20 === 0) for (const c of w.critters) if (c.kind === 'rabbit' && c.state !== 'idle' && this.dist(e, c) < 20) { scare = true; break; }
      if (scare) this.bolt(e); else if (d < 96) { e.state = 'alert'; e.tx = undefined; }
    } else if (e.state === 'alert') {
      e.pose = 'alert'; this.face(e, b.x, b.y, dt);
      if (d < 56 || d < 84 && b.run) this.bolt(e); else if (d > 112) { e.state = 'forage'; e.t = 0.5; }
    } else if (e.state === 'bolt') {
      if (this.step(e, e.tr.x + e.side * 2, e.tr.y + 1.5, 104, dt, 13)) { e.state = 'climb'; e.x = e.tr.x + e.side * 2; e.y = e.tr.y + 1.5; e.yaw = -Math.PI / 2; e.top = clamp((e.tr.s.cBot || 20) + 5, 14, 64); }
    } else if (e.state === 'climb') {
      e.z += 46 * dt; e.ph = (e.ph + dt * 4) % 1; e.mv = true; e.yaw = -Math.PI / 2;
      if (e.z >= e.top) { e.hidden = true; e.state = 'up'; e.t = 5 + R() * 8; }
    } else if (e.state === 'up') {
      e.t -= dt; if (e.t <= 0 && d > 96) { e.hidden = false; e.state = 'down'; }
    } else if (e.state === 'down') {
      e.z -= 34 * dt; e.ph = (e.ph + dt * 3) % 1; e.mv = true; e.yaw = Math.PI / 2;
      if (d < 50) { e.state = 'climb'; return; }
      if (e.z <= 0) { e.z = 0; e.state = 'forage'; e.t = 0.6; if (d < 150 && R() < 0.25 && w.t > this.lastSay + 6 && this.quiet <= 0) this.say(e, 'Is it gone?'); }
    }
  }
  bolt(e) {
    const w = this.w; let best = null, bd = 1e9;
    for (const tr of w.trees) { const dx = tr.x - e.x, dy = tr.y - e.y; if (Math.abs(dx) > 160 || Math.abs(dy) > 90) continue; const d = dx * dx + dy * dy * 4; if (d < bd && w.inside(tr.x, tr.y) > -24) { bd = d; best = tr; } }
    if (!best) { e.state = 'forage'; const p = this.land(e.x, e.y, 90); if (p) { e.tx = p[0]; e.ty = p[1]; } return; }
    e.state = 'bolt'; e.tr = best; e.side = e.x < best.x ? -1 : 1; e.tx = undefined; this.G.sfx('rustle', { x: e.x, y: e.y, vol: 0.5 });
    for (const o of this.ents) if (o.voice === 'bird' && o.state === 'ground' && this.dist(o, e) < 26) this.flush(o, e);
  }

  frog(e, dt, d) {
    const w = this.w, R = this.R;
    if (e.state === 'sit') {
      e.t -= dt;
      if (d < (e.staged ? 15 : 48)) { e.state = 'dive'; this.frogsQuiet = 6; this.G.sfx('plop', { x: e.x, y: e.y }); return; }
      if (e.t <= 0) { e.t = 3 + R() * 7; if (R() < 0.5) { const a = R() * TAU, x = e.hx + Math.cos(a) * 9, y = e.hy + Math.sin(a) * 5; if (this.ok(x, y)) { e.tx = x; e.ty = y; e.state = 'hop'; } } }
    } else if (e.state === 'hop') {
      if (d < 48) { e.state = 'dive'; return; }
      if (this.step(e, e.tx, e.ty, 26, dt, 9)) { e.state = 'sit'; e.ph = R(); }
    } else if (e.state === 'dive') {
      if (this.step(e, e.wx, e.wy, 78, dt, 13) || w.kindAt(e.x, e.y) === 2 && w.waterAt(e.x, e.y) > 2) { w.ripples.push({ x: e.x, y: e.y, t: 0 }); e.hidden = true; e.state = 'under'; e.t = 7 + R() * 9; }
    } else if (e.state === 'under') {
      e.t -= dt;
      if (e.t <= 0 && d > 84) { e.hidden = false; e.x = e.wx; e.y = e.wy; w.ripples.push({ x: e.x, y: e.y, t: 0 }); e.tx = e.hx; e.ty = e.hy; e.state = 'hop'; }
    }
  }

  hedgehog(e, dt, d) {
    const R = this.R;
    if (e.state === 'ball') { e.pose = 'ball'; if (d > 62) { e.t -= dt; if (e.t <= 0) e.state = 'walk'; } else e.t = 1.6; return; }
    if (d < 34) { e.state = 'ball'; e.t = 1.6; e.tx = undefined; return; }
    if (e.tx !== undefined) { if (this.step(e, e.tx, e.ty, 9, dt, 7)) { e.tx = undefined; e.t = 1 + R() * 4; } }
    else { e.t -= dt; if (e.t <= 0) { const p = this.land(e.x, e.y, 40); if (p) { e.tx = p[0]; e.ty = p[1]; } else e.t = 2; } }
  }

  bird(e, dt, d) {
    const w = this.w, R = this.R;
    if (e.state === 'ground') {
      if (e.calm > 0) e.calm -= dt;
      if (d < (e.calm > 0 ? 20 : 44)) { this.flush(e, w.bear); this.G.sfx('chirp', { x: e.x, y: e.y, vol: 0.5 }); if (R() < 0.14 && w.t > this.lastSay + 9 && this.quiet <= 0) this.say(e, FLUSH[(R() * FLUSH.length) | 0], { delay: 0.5 }); return; }
      if (e.tx !== undefined) { if (this.step(e, e.tx, e.ty, 30, dt, 6)) { e.tx = undefined; e.t = 0.5 + R() * 2.5; } }
      else { e.t -= dt; if (e.t <= 0) { const p = this.land(e.x, e.y, 14); if (p) { e.tx = p[0]; e.ty = p[1]; } else e.t = 1; } }
    } else if (e.state === 'fly') {
      e.u += dt / e.T; e.pose = 'fly'; e.mv = true; e.ph = (e.ph + dt * 5) % 1;
      const u = Math.min(1, e.u), s = u * u * (3 - 2 * u);
      e.x = e.fx + (e.gx - e.fx) * s; e.y = e.fy + (e.gy - e.fy) * s; e.z = Math.sin(Math.PI * u) * e.zh;
      if (u >= 1) { e.z = 0; e.state = 'ground'; e.t = 0.6 + R() * 2; }
    } else if (e.state === 'swirl') {
      e.t -= dt; e.a += dt * 3.4; e.pose = 'fly'; e.mv = true; e.ph = (e.ph + dt * 5) % 1;
      const k = Math.min(1, (3.8 - e.t) * 1.5, e.t * 1.2), tx = e.cx + Math.cos(e.a) * e.r, ty = e.cy + Math.sin(e.a) * e.r * 0.5;
      e.x += (tx - e.x) * Math.min(1, dt * 4); e.y += (ty - e.y) * Math.min(1, dt * 4); e.z = Math.max(0, k) * (16 + e.r * 0.5); e.yaw = e.a + Math.PI / 2;
      if (e.t <= 0) { e.state = 'fly'; e.u = 0; e.fx = e.x; e.fy = e.y; e.gx = e.bx; e.gy = e.by; e.T = 0.7; e.zh = e.z * 1.3; e.yaw = Math.atan2((e.gy - e.fy) / w.ysc, e.gx - e.fx); }
    }
  }
  // take off away from whatever startled it and come down somewhere else
  flush(e, from) {
    const w = this.w, R = this.R; let g = null;
    for (let i = 0; i < 10 && !g; i++) {
      const q = this.perch.length && R() < 0.7 ? this.perch[(R() * this.perch.length) | 0] : null, p = q ? this.land(q[0], q[1], 22) : this.land(e.x, e.y, 200);
      if (p) { const dd = Math.hypot(p[0] - e.x, (p[1] - e.y) / w.ysc), fd = Math.hypot(p[0] - from.x, (p[1] - from.y) / w.ysc); if (dd > 70 && dd < 380 && fd > 90) g = p; }
    }
    if (!g) g = this.land(e.x, e.y, 160) || [e.x, e.y];
    const dd = Math.hypot(g[0] - e.x, (g[1] - e.y) / w.ysc);
    e.state = 'fly'; e.u = 0; e.fx = e.x; e.fy = e.y; e.gx = g[0]; e.gy = g[1]; e.T = 0.5 + dd / 110; e.zh = 22 + dd * 0.1; e.tx = undefined;
    e.yaw = Math.atan2((g[1] - e.y) / w.ysc, g[0] - e.x);
  }

  // ---------- the duck and her eleven
  ducks(dt) {
    const D = this.duck, w = this.w, G = this.G, R = this.R, m = D.mom, K = D.kids, b = w.bear, cub = w.cubs[0];
    const swim = e => { const s = w.kindAt(e.x, e.y) === 2; if (s && !e.swim && e === m) w.ripples.push({ x: e.x, y: e.y, t: 0 }); e.swim = s; };
    // the line: each duckling keeps a little behind the one in front
    const follow = (n, sp) => { for (let i = 0; i < n; i++) { const k = K[i], l = i ? K[i - 1] : m, d = this.dist(k, l); if (d > 8.5) this.step(k, l.x, l.y, Math.min(sp, 8 + d * 3), dt, 5); } };
    D.t += dt;
    if (D.state === 'wait') {
      for (const k of K) { k.t -= dt; if (k.t < 0) { k.t = 1 + R() * 3; k.yaw = R() * TAU; } }
      const on = m.x > w.cam.x + 18 && m.x < w.cam.x + w.W - 18 && m.y > w.cam.y + 40 && m.y < w.cam.y + w.H - 14; // she waits until the player can see her
      const dm = this.dist(m, b);
      if (!G.intro && w.t > 2 && (on && dm < 215 || dm < 105)) { D.state = 'cross'; D.t = 0; G.hush(30); G.sfx('quack', { x: m.x, y: m.y }); }
    } else if (D.state === 'cross') {
      const done = this.step(m, D.route[0][0], D.route[0][1], 20, dt, 8);
      follow(10, 30); K[10].t -= dt; if (K[10].t < 0) { K[10].t = 0.7 + R(); K[10].yaw += 1.5; } // the last one is looking at something
      if (done) { D.state = 'count'; D.t = 0; D.said = 0; this.say(m, '…eight, nine, ten…', { dur: 2.6 }); }
    } else if (D.state === 'count') {
      m.pose = 'count'; m.ph = (m.ph + dt * 0.35) % 1;
      // for the count they stand in one neat row across the open ground, left to right, and she stands at the end of it facing them
      const cx = D.route[0][0] + 4, cy = D.route[0][1] + 5, slot = i => [cx - 30 + i * 7, cy + (i & 1)];
      if (this.dist(m, { x: cx - 42, y: cy - 1 }) > 2.5) this.step(m, cx - 42, cy - 1, 22, dt, 8); else this.face(m, K[5].x, K[5].y, dt);
      for (let i = 0; i < 10; i++) { const k = K[i], q = slot(i); if (Math.hypot(k.x - q[0], (k.y - q[1]) / w.ysc) > 2) this.step(k, q[0], q[1], 34, dt, 5); else k.yaw = Math.PI / 2 + Math.sin(D.t * 2 + i) * 0.25; }
      const late = K[10], lq = slot(10);
      if (D.t > 2.6) { if (!D.gos) { D.gos = 1; G.sfx('peep', { x: late.x, y: late.y }); this.gossip(late, ['There is always one.'], { delay: 0.3 }); } if (Math.hypot(late.x - lq[0], (late.y - lq[1]) / w.ysc) > 2.5) this.step(late, lq[0], lq[1], 58, dt, 5); else { late.yaw = Math.PI / 2; if (!D.said) D.said = 1; } }
      if (D.said === 1 || !D.said && D.t > 9) {
        D.said = 2;
        let at = this.say(m, 'Nine, ten, eleven. Good.', { delay: 0.3 });
        at = this.say(m, 'There were twelve eggs.', { delay: at + 0.9, dur: 2.6 }); // her own loss; nobody remarks on it
        at = this.say(m, 'Only just out?', { delay: at + 1.1 });
        at = this.say(m, 'Everyone went up weeks ago, dear. Weeks.', { delay: at + 0.2, dur: 4.2 });
        D.end = D.t + at + 0.4; D.cubT = at + 5; G.note('duck', 'The duck and her eleven'); G.hush(at + 10);
      }
      if (D.said === 2) { if (D.t > D.end - 6.6) this.face(m, b.x, b.y, dt * 2); if (D.t > D.end) { D.state = 'go'; D.leg = 1; D.t = 0; } }
    } else if (D.state === 'go') {
      const p = D.leg < D.route.length ? D.route[D.leg] : D.pond;
      if (!p) { // somewhere out on the nearest water
        for (let i = 0; i < 60 && !D.pond; i++) { const x = m.x + (R() - 0.3) * 220, y = m.y + (R() - 0.5) * 90; if (w.kindAt(x, y) === 2 && w.waterAt(x, y) > 12) D.pond = [x, y]; }
        if (!D.pond) D.pond = [m.x, m.y];
      } else if (this.step(m, p[0], p[1], m.swim ? 15 : 20, dt, 8)) { if (D.leg < D.route.length) D.leg++; else { D.state = 'swim'; D.t = 0; D.home = D.pond; } }
      follow(11, 34);
    } else if (D.state === 'swim') {
      if (D.to) { if (this.step(m, D.to[0], D.to[1], 11, dt, 9)) { D.to = null; D.t = -R() * 4; } }
      else if (D.t > 2) for (let i = 0; i < 20 && !D.to; i++) { const x = D.home[0] + (R() - 0.5) * 190, y = D.home[1] + (R() - 0.5) * 70; if (w.kindAt(x, y) === 2 && w.waterAt(x, y) > 9) D.to = [x, y]; }
      follow(11, 22);
      if (R() < dt * 0.5) { const k = K[(R() * 11) | 0]; if (k.swim) w.ripples.push({ x: k.x, y: k.y, t: 0 }); }
    }
    swim(m); for (const k of K) { swim(k); if (!k.mv) k.ph = (k.ph + dt * 0.3) % 1; }
    if (!m.mv && D.state !== 'count') m.ph = (m.ph + dt * 0.3) % 1;
    // Bramble joins the end of the line for a little while
    if (D.cubT > 0 && cub) {
      D.cubT -= dt; const l = K[10], hx = Math.cos(l.yaw), hy = Math.sin(l.yaw);
      const mine = !cub.lead || cub.leadBy === 'duck';
      if (D.cubT > 0 && !l.swim && mine) { cub.lead = { x: l.x - hx * 11, y: l.y - hy * 11 * w.ysc }; cub.leadBy = 'duck'; } else { if (cub.leadBy === 'duck') { cub.lead = null; cub.leadBy = null; } D.cubT = 0; }
    }
  }

  // ---------- drawing
  things(cx, cy, W, H) {
    const v = this.vis; v.length = 0;
    for (const e of this.ents) if (!e.hidden && e.x > cx - 16 && e.x < cx + W + 16 && e.y > cy - 8 && e.y - e.z < cy + H + 30) v.push(e);
    return v;
  }
  draw(ctx, e, sx, sy) {
    const w = this.w, C = this.cr(e.kind), pose = e.pose || (e.mv ? 'walk' : 'idle');
    const spr = C.sprite(w.dirOf(e.yaw), pose, (e.ph * C.frames) | 0);
    if (e.swim) { ctx.drawImage(spr, 0, 0, C.w, C.ay - 2, sx - C.ax, sy - C.ay + 3, C.w, C.ay - 2); return; }
    if (e.sh && e.state !== 'climb' && e.state !== 'down') w.shadow(ctx, Math.round(sx), Math.round(sy), e.z > 4 ? Math.max(1, e.sh - 1) : e.sh);
    ctx.drawImage(spr, sx - C.ax, sy - C.ay - Math.round(e.z));
  }
  overlay(ctx, view) {
    const t = this.w.t, { W, H } = view, rects = this.rects; rects.length = 0;
    const gd = this.guide;
    if (gd && gd.state === 'bush' && gd.bush) { // the first meal: a ring of light that nobody could miss
      const B0 = gd.bush, [sx, sy] = view.fine(B0.x, B0.y - B0.r * 0.6), ph = (t * 0.9) % 1;
      for (const [u, a0] of [[ph, 0.9], [(ph + 0.5) % 1, 0.9]]) {
        const rad = B0.r * (0.9 + u * 1.3); ctx.globalAlpha = a0 * (1 - u * u); ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2; ctx.fillRect(Math.round(sx + Math.cos(a) * rad) - 1, Math.round(sy + Math.sin(a) * rad * 0.62), 2, 2); }
      }
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff2a0'; // and a warm glow under it
      for (let k = 0; k < 4; k++) { const rad = B0.r * (1.5 - k * 0.28); ctx.globalAlpha = 0.07 + 0.04 * Math.sin(t * 4); for (let j = -rad * 0.62; j <= rad * 0.62; j++) { const hw = Math.sqrt(Math.max(0, rad * rad - (j / 0.62) ** 2)); ctx.fillRect(Math.round(sx - hw), Math.round(sy + j), Math.round(hw * 2), 1); } }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) { const a = t * 1.3 + i * 1.047, rad = B0.r * 1.05; ctx.fillRect(Math.round(sx + Math.cos(a) * rad), Math.round(sy + Math.sin(a) * rad * 0.62), 1, 1); ctx.fillRect(Math.round(sx + Math.cos(a) * rad) - 1, Math.round(sy + Math.sin(a) * rad * 0.62), 3, 1); ctx.fillRect(Math.round(sx + Math.cos(a) * rad), Math.round(sy + Math.sin(a) * rad * 0.62) - 1, 1, 3); }
      ctx.globalAlpha = 1;
    }
    ctx.font = FONT; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    for (const b of this.bub) {
      if (b.start > t || b.end < t || b.e.hidden) continue;
      const [ex, ey0] = view.fine(b.e.x, b.e.y), ey = ey0 - (b.h || b.e.bh || 14) - (b.e.z || 0);
      if (ex < -30 || ex > W + 30 || ey < -10 || ey0 > H + 40) continue;
      // wrap
      const words = b.text.split(' '), lines = []; let cur = '', mw = 0;
      for (const wd of words) { const tr = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(tr).width > 86) { lines.push(cur); cur = wd; } else cur = tr; }
      lines.push(cur);
      for (const l of lines) mw = Math.max(mw, ctx.measureText(l).width);
      const bw = Math.ceil(mw) + 8, bh = lines.length * 8 + 5;
      let x = Math.round(clamp(ex - bw / 2, 2, W - bw - 2)), y = Math.round(Math.max(2, ey - bh - 4));
      for (let pass = 0; pass < 3; pass++) for (const r of rects) if (x < r[0] + r[2] + 2 && x + bw + 2 > r[0] && y < r[1] + r[3] + 2 && y + bh + 5 > r[1]) y = Math.max(2, r[1] - bh - 6);
      rects.push([x, y, bw, bh]);
      const age = t - b.start, left = b.end - t, pop = age < 0.1 ? 1 : 0;
      ctx.globalAlpha = clamp(left / 0.35);
      if (b.ring) { ctx.fillStyle = Math.sin(t * 3) > 0.6 ? '#ffe08a' : '#f0a030'; ctx.fillRect(x, y - 2 + pop, bw, bh + 4 - pop); ctx.fillRect(x - 2, y + pop, bw + 4, bh - pop); ctx.fillRect(x - 1, y - 1 + pop, bw + 2, bh + 2 - pop); }
      ctx.fillStyle = INK; ctx.fillRect(x + 1, y - 1 + pop, bw - 2, bh + 2 - pop); ctx.fillRect(x - 1, y + 1 + pop, bw + 2, bh - 2 - pop); ctx.fillRect(x, y + pop, bw, bh - pop);
      const tx = Math.round(clamp(ex, x + 4, x + bw - 5));
      ctx.fillRect(tx - 2, y + bh, 5, 2); ctx.fillRect(tx - 1, y + bh + 2, 3, 1); ctx.fillRect(tx, y + bh + 3, 1, 1);
      ctx.fillStyle = PAPER; ctx.fillRect(x + 1, y + pop, bw - 2, bh - pop); ctx.fillRect(x, y + 1 + pop, bw, bh - 2 - pop);
      ctx.fillRect(tx - 1, y + bh - 1, 3, 2); ctx.fillRect(tx, y + bh + 1, 1, 1);
      ctx.fillStyle = INK;
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], x + 4, y + 2 + i * 8 + pop);
      ctx.globalAlpha = 1;
    }
  }
}

export function install(G) {
  const L = new Life(G);
  G.life = L;
  G.say = (e, text, opts) => L.say(e, text, opts);
  // is a story voice speaking, or about to? Companions who chatter as they walk wait for the floor
  G.floorBusy = (but) => L.bub.some(b => b.ring && b.e !== but && b.end - b.start < 20 && b.end > G.world.t - 0.6);
  G.hush = s => { L.quiet = Math.max(L.quiet, s); };
  G.gossip = (about, lines, opts) => L.gossip(about, lines, opts);
  G.world.ext.push(L);
}
