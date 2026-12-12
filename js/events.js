// Encounters: the longer things that happen to you on the way. Someone on the trail who wants to
// talk; someone in trouble a little way off it. A minute or three each, played in the world with
// the player in control throughout: walk off and it waits, or winds itself up without you.
//
// ----- how to write one ------------------------------------------------------------------------
//   const E = new Encounter(G, {
//     id: 'badger',
//     home: E => ({ x, y }),            where it is happening now (for walking away and coming back)
//     leave: 190, back: 110,            bear further than `leave` for 3 s = away; inside `back` = returned
//     setup(E) { ... },                 make actors with E.actor(kind, x, y, {...}); they draw themselves
//     first: 'sun',
//     states: {
//       sun:   { update(E, dt) { if (E.near(E.bd, 70)) E.go('hello'); } },
//       hello: { live: true,            live states are the ones that can be walked away from
//                enter(E) { E.say(E.bd, ['Hm?', 'Oh.']); },
//                update(E, dt) { if (!E.talking) E.go('next'); } },
//     },
//     away(E) { ... },  back(E) { ... },   called once each time the player leaves / returns
//     idle(E, dt) { ... },                 runs every frame whatever the state (and while away)
//     things(E, out) { ... },  overlay(E, ctx, view) { ... },  tap(E, wx, wy) -> true
//   });
// Helpers on E: go(state), say(actor, lines, {delay, gap}) -> seconds, talking, once(key, fn),
// after(sec, fn), dist(a, b), near(a, r), walk(actor, x, y, speed, dt) -> arrived, face(actor, x, y, dt),
// onScreen(actor), bearAt(x, y, r), t (seconds in this state).
// The bears never speak. The mother answers by what the player does.
import { Creature } from './creatures.js';
import { rng, clamp, rgb } from './util.js';
import * as SP from './sprites.js';

const TAU = Math.PI * 2;
const STRIDE = { badger: 11, doe: 22, deer: 22, fawn: 12 }, SHADOW = { badger: 7, doe: 9, deer: 9, fawn: 5 }, TALL = { badger: 15, doe: 41, deer: 41, fawn: 27 };

function drawActor(ctx, sx, sy, world) {
  const C = this.E.sys.cr(this.kind), pose = this.pose || (this.mv ? 'walk' : 'idle');
  if (this.sh) world.shadow(ctx, Math.round(sx), Math.round(sy), this.sh);
  ctx.drawImage(C.sprite(world.dirOf(this.yaw), pose, (this.ph * C.frames) | 0), sx - C.ax + Math.round(this.jx || 0), sy - C.ay - Math.round(this.z || 0));
}

export class Encounter {
  constructor(sys, def) {
    this.sys = sys; this.G = sys.G; this.w = sys.G.world; this.def = def; this.id = def.id;
    this.actors = []; this.flags = {}; this.timers = []; this.talk = 0; this.t = 0; this.awayT = 0; this.gone = false; this.done = false; this.state = null;
    if (def.setup) def.setup(this);
    this.go(def.first);
  }
  actor(kind, x, y, o) { const e = Object.assign({ k: 3, E: this, kind, x, y, yaw: 1, ph: 0, z: 0, mv: false, pose: null, hidden: false, sh: SHADOW[kind] || 5, bh: TALL[kind] || 14, voice: kind, draw: drawActor }, o); this.actors.push(e); return e; }
  go(name) { this.state = name; this.t = 0; const s = this.def.states[name]; if (s && s.enter) s.enter(this); }
  // one speaker, several bubbles one after another. Returns how long until the last one is gone.
  say(e, lines, o = {}) {
    let at = o.delay || 0; const list = [].concat(lines);
    for (let i = 0; i < list.length; i++) { const l = list[i]; if (typeof l === 'number') { at += l; continue; } at = this.G.say(e, l, { delay: at + (i ? (o.gap == null ? 0.35 : o.gap) : 0) }); }
    this.talk = Math.max(this.talk, at); if (this.G.hush) this.G.hush(at + 4);
    return at;
  }
  get talking() { return this.talk > 0; }
  once(key, fn) { if (this.flags[key]) return false; this.flags[key] = 1; if (fn) fn(); return true; }
  after(sec, fn) { this.timers.push([sec, fn]); }
  dist(a, b = this.w.bear) { return Math.hypot(a.x - b.x, (a.y - b.y) / this.w.ysc); }
  near(a, r) { return this.dist(a) < r; }
  bearAt(x, y, r) { const b = this.w.bear; return Math.hypot(b.x - x, (b.y - y) / this.w.ysc) < r; }
  onScreen(e, m = 10) { const w = this.w; return e.x > w.cam.x + m && e.x < w.cam.x + w.W - m && e.y > w.cam.y + 28 && e.y < w.cam.y + w.H - 6; }
  face(e, x, y, dt) { let da = Math.atan2((y - e.y) / this.w.ysc, x - e.x) - e.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); e.yaw += clamp(da, -dt * 7, dt * 7); }
  walk(e, x, y, sp, dt) {
    const ysc = this.w.ysc, dx = x - e.x, dy = (y - e.y) / ysc, d = Math.hypot(dx, dy);
    if (d < 1.5) return true;
    const st = Math.min(d, sp * dt); e.x += dx / d * st; e.y += dy / d * st * ysc;
    let da = Math.atan2(dy, dx) - e.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); e.yaw += clamp(da, -dt * 9, dt * 9);
    e.ph = (e.ph + dt * sp / (STRIDE[e.kind] || 12)) % 1; e.mv = true;
    return false;
  }
  update(dt) {
    const def = this.def, st = def.states[this.state];
    this.t += dt; this.talk -= dt;
    for (const e of this.actors) { if (!e.mv) e.ph = (e.ph + dt * 0.45) % 1; e.mv = false; }
    for (let i = this.timers.length - 1; i >= 0; i--) { const tm = this.timers[i]; tm[0] -= dt; if (tm[0] <= 0) { this.timers.splice(i, 1); tm[1](this); } }
    // walking away, and coming back
    if (st && st.live && def.home) {
      const h = def.home(this), d = this.dist(h);
      if (!this.gone) { this.awayT = d > (def.leave || 190) ? this.awayT + dt : 0; if (this.awayT > 3) { this.gone = true; if (def.away) def.away(this); } }
      else if (d < (def.back || 110)) { this.gone = false; this.awayT = 0; if (def.back2) def.back2(this); }
    } else { this.gone = false; this.awayT = 0; }
    if (def.idle) def.idle(this, dt);
    if ((!this.gone || (st && st.solo)) && st && st.update) st.update(this, dt);
  }
}

// ================================================================================================
// 1. The old badger on the path. He talks; he knows where the berries are; he will walk you there,
//    slowly. This is where the game says, in someone else's mouth: you are hungry, here is food.
const BADGER = {
  id: 'badger', first: 'sun', leave: 170, back: 80,
  home: E => E.bd,
  setup(E) {
    const sp = E.G.spots, w = E.w, bush = w.props.berry1;
    E.bd = E.actor('badger', sp.badger[0], sp.badger[1], { pose: 'sleep', yaw: 2.2 });
    E.bush = bush ? { x: bush.x, y: bush.y } : { x: sp.badger[0] - 300, y: sp.badger[1] - 200 };
    // off the trail at the fork, along the spur into the west glade, to the sunny side of the bush
    E.route = [[640, 800], [560, 700], [450, 650], [360, 632], [E.bush.x + 24, E.bush.y + 3]];
    E.leg = 0; E.walked = 0; E.rests = 0; E.hum = 4; E.minD = 1e9; E.grumbles = 0; E.warm = 0; E.grT = 0;
  },
  // the cubs sit in against him while everyone is stopped
  settle(E, on) {
    E.w.cubs.forEach((c, i) => {
      if (on) { if (!c.lead || c.leadBy === 'event') { c.lead = { x: E.bd.x + (i ? 9 : -9), y: E.bd.y + 4 + i }; c.leadBy = 'event'; if (E.dist(c, c.lead) < 5) { c.pose = 'sit'; c.poseBy = 'event'; } } }
      else if (c.leadBy === 'event') { c.lead = null; c.leadBy = null; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } c.z = 0; }
    });
  },
  tell(E) { // the food, said once whatever happens, and the bushes and the riffle catch the light for a while
    if (E.once('told')) E.spark = 34;
  },
  away(E) {
    const b = E.bd; BADGER.settle(E, false);
    if (E.state === 'notice' || E.state === 'cubs' || E.state === 'hungry') { if (E.once('shout')) { E.say(b, ['Suit yourself.', 'Berries west, fish at the stones!']); BADGER.tell(E); } b.pose = 'sleep'; }
    else if (E.state === 'escort') E.once('alone', () => E.say(b, ["I'll be at the berries."]));
  },
  back2(E) { if (E.state !== 'escort' && E.state !== 'atbush') E.say(E.bd, ['Back, are you.']); },
  idle(E, dt) {
    if (E.spark > 0) E.spark -= dt;
    const b = E.bd;
    if (E.state === 'nap') { // asleep under the bush for the rest of the day
      b.pose = 'sleep'; E.zz = (E.zz || 0) - dt;
      if (E.zz < 0 && E.onScreen(b)) { E.zz = 3; if (E.G.fx) E.G.fx.zzz(b.x + 5, b.y, 8); }
      const B = E.w.bear, cosy = !B.moving && B.idle > 4 && E.near(b, 34) && !B.lock;
      BADGER.settle(E, cosy); if (cosy) for (const c of E.w.cubs) if (c.pose === 'sit' && c.poseBy === 'event') c.pose = 'lie';
      if (cosy && E.once('mm')) E.say(b, ['Mm. Knees.']);
    }
  },
  states: {
    sun: {
      update(E, dt) {
        const b = E.bd, d = E.dist(b); b.pose = 'sleep';
        if (d < 150) E.minD = Math.min(E.minD, d);
        E.hum -= dt;
        if (d < 150 && E.hum < 0 && E.onScreen(b) && !E.flags.shout && !(E.G.life && E.G.life.opening)) { E.hum = 9; E.say(b, E.once('h1') ? ['Mm. Sun. Finally.'] : E.once('h2') ? ['Hrm. Hm-hm.'] : []); }
        if (d < 62) { E.go('notice'); return; }
        // skirted round him: he calls after them, so the food is always told
        if (E.minD < 150 && d > E.minD + 34 && d > 92 && E.onScreen(b) && E.once('shout')) { E.say(b, ['Suit yourself.', 'Berries west, fish at the stones!']); BADGER.tell(E); }
      },
    },
    notice: {
      live: true,
      enter(E) {
        E.bd.pose = 'talk';
        E.say(E.bd, E.flags.shout ? ['Hm. Changed your mind.', 'Good den, that. Dry. Always a bear in it.'] : ['Hm? ... Oh.', 'Bears. Now? Down here?', 'Thought that den was empty this year.', 'Good den, that. Dry. Always a bear in it.'], { delay: 0.3 });
      },
      update(E, dt) { const b = E.bd; b.pose = 'talk'; E.face(b, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) E.go('cubs'); },
    },
    cubs: { // Bramble climbs on him. He allows it.
      live: true,
      enter(E) { E.on = false; E.say(E.bd, ['Off.'], { delay: 0.8 }); },
      update(E, dt) {
        const b = E.bd, [c0, c1] = E.w.cubs; b.pose = 'talk';
        if (c0 && (!c0.lead || c0.leadBy === 'event')) {
          const hx = b.x - Math.cos(b.yaw) * 7, hy = b.y - Math.sin(b.yaw) * 3 + 1.5; // up onto his back end, so his face still shows
          c0.lead = { x: hx, y: hy }; c0.leadBy = 'event';
          if (E.dist(c0, c0.lead) < 5) { c0.pose = 'lie'; c0.poseBy = 'event'; c0.z = Math.min(6, (c0.z || 0) + dt * 14); if (!E.on) { E.on = true; E.G.sfx('squeak', { x: c0.x, y: c0.y, vol: 0.6 }); E.say(b, ['Off!', 1.1, '... Fine.']); } }
        }
        if (c1 && E.on && (!c1.lead || c1.leadBy === 'event')) { c1.lead = { x: b.x + Math.cos(b.yaw) * 15, y: b.y + Math.sin(b.yaw) * 15 * E.w.ysc + 2 }; c1.leadBy = 'event'; if (E.dist(c1, c1.lead) < 5 && E.once('manners')) E.say(b, ["That one's got manners."]); }
        if ((E.on && !E.talking && E.t > 6) || E.t > 13) { BADGER.settle(E, false); E.go('hungry'); }
      },
    },
    hungry: {
      live: true,
      enter(E) {
        const ate = E.G.notes.some(n => n.id === 'berries'); // the bush by the den, usually
        E.say(E.bd, ate ? ["You've eaten. Good. I can smell it on you.", 'One bush is not a winter, mind.', "There's more. West glade. I'll walk you.", 'Slowly, mind.'] : ["You'll be hungry. All of you.", 'Winter takes it out of a body.', "Berries. West glade. I'll walk you.", 'Slowly, mind.'], { delay: 0.5 }); BADGER.tell(E);
      },
      update(E, dt) { const b = E.bd; b.pose = 'talk'; E.face(b, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) { b.pose = null; E.go('escort'); } },
    },
    escort: {
      live: true, solo: true, // if they wander off he goes on to the berries by himself
      enter(E) { E.rest = 0; },
      update(E, dt) {
        const b = E.bd, B = E.w.bear, G = E.G, d = E.dist(b), ahead = E.dist(B, E.bush) < E.dist(b, E.bush) - 50;
        E.grT -= dt;
        if (E.gone) { b.pose = null; BADGER.settle(E, false); E.rest = 0; const p = E.route[E.leg]; if (E.walk(b, p[0], p[1], 17, dt)) { E.leg++; if (E.leg >= E.route.length) E.go('atbush'); } return; }
        if (E.rest > 0) { // a stop to get his breath, and something to say
          E.rest -= dt; b.pose = E.talking ? 'talk' : null; E.face(b, B.x, B.y, dt);
          const with_ = d < 42 && !B.moving && B.idle > 1.6;
          BADGER.settle(E, with_);
          if (with_ && !E.talking && E.warm < 3 && !E.warmed) { E.warmed = true; E.say(b, [['Hm. Good. You wait.'], ["Sit a minute. The sun's free."], ['Fine cubs. Loud. Fine.']][E.warm++]); E.rest += 2.5; }
          if (E.rest <= 0) { BADGER.settle(E, false); E.warmed = false; }
          return;
        }
        if (!ahead && d > 120) { // left behind: he waits
          b.pose = null; E.face(b, B.x, B.y, dt); if (E.grT < 0 && E.once('coming')) E.say(b, ['Coming? Or not.']);
          return;
        }
        if (ahead && d > 84 && E.grT < 0 && E.grumbles < 3 && E.onScreen(b)) { E.grT = 11; E.say(b, [['Slowly, I said.'], ["It's not going anywhere."], ['Young legs.']][E.grumbles++]); }
        const p = E.route[E.leg], x0 = b.x, y0 = b.y; b.pose = null;
        if (E.walk(b, p[0], p[1], 17, dt)) { E.leg++; if (E.leg >= E.route.length) { E.go('atbush'); return; } }
        E.walked += Math.hypot(b.x - x0, (b.y - y0) / E.w.ysc);
        if (E.walked > 78 && E.leg < E.route.length - 1 || (E.walked > 78 && E.dist(b, E.bush) > 60)) {
          E.walked = 0; E.rest = 4.2;
          const L = [['Went up to the lake myself, once.', 'Never again. Knees.'], ['Fish at the flat stones, if you are quick.', 'I never was.'], ['Long winter. Longest I remember.', 'And I remember a few.'], ['Every bear out of that den comes out hungry.', 'Loud about it, too.'], ["Nearly there. Don't rush me."]][E.rests++];
          if (L) E.rest = E.say(b, L, { delay: 0.4 }) + 0.6; else E.rest = 2.4;
          if (G.fx && E.onScreen(b)) G.fx.puff(b.x + Math.cos(b.yaw) * 9, b.y, 8);
        }
      },
    },
    atbush: {
      live: true,
      enter(E) { E.spark = Math.max(E.spark || 0, 20); },
      update(E, dt) {
        const b = E.bd, B = E.w.bear, f = E.G.food, bb = f && f.berries && f.berries.find(q => Math.hypot(q.x - E.bush.x, q.y - E.bush.y) < 20), bites = bb ? bb.bites : 0;
        b.pose = E.talking ? 'talk' : null; E.face(b, B.x, B.y, dt);
        if (!E.flags.there) { if (E.near(b, 84) && E.onScreen(b)) { E.flags.there = 1; E.t = 0; E.say(b, bites >= 4 ? ['Found them without me. Hm.'] : ['There. Go on.', 'Pull the high ones down for the little ones.'], { delay: 0.3 }); if (bites >= 4) { E.flags.ate = E.flags.stripped = 1; E.endT = 1; } } return; }
        if (bites > 0 && E.once('ate')) E.say(b, ["That's it."], { delay: 0.8 });
        if (bites >= 4 && E.once('stripped')) { E.say(b, ['Good. Good.', 'Leave some for... no. Never mind.'], { delay: 0.6 }); E.endT = E.t + 1; }
        if (!bites && E.t > 24 && !E.talking && E.once('well')) E.say(b, ["Well? They won't pick themselves."]);
        if ((E.endT && E.t > E.endT && !E.talking) || E.t > 70) E.go('part');
      },
    },
    part: {
      live: true,
      enter(E) { E.say(E.bd, ['Follow the water up, when you go.', 'Everyone does.', 0.8, 'Now. Where was I.'], { delay: 0.6 }); },
      update(E, dt) {
        const b = E.bd; b.pose = E.talking ? 'talk' : null;
        if (!E.talking) { b.pose = 'sleep'; b.yaw = 0.7; E.G.note('badger', 'The old badger'); E.done = true; E.go('nap'); }
      },
    },
    nap: {},
  },
  overlay(E, ctx, view) { // berries and the fishing stones catch the light, once he has spoken of them
    if (!(E.spark > 0)) return;
    const G = E.G, f = G.food || {}, a = clamp(E.spark / 4), pts = [];
    for (const q of f.berries || []) if (q.bites < 4) pts.push([q.x, q.y - 9, 11]);
    if (G.spots.riffle) pts.push([G.spots.riffle[0], G.spots.riffle[1] - 2, 13]);
    for (const [x, y, r] of pts) {
      const [sx, sy] = view.fine(x, y); if (sx < -20 || sx > view.W + 20 || sy < -20 || sy > view.H + 20) continue;
      for (let i = 0; i < 7; i++) {
        const tw = Math.sin(view.t * 3.1 + i * 1.9 + x); if (tw < 0.25) continue;
        const px = Math.round(sx + Math.cos(i * 2.4 + x) * r), py = Math.round(sy + Math.sin(i * 1.7 + x) * r * 0.55);
        ctx.globalAlpha = a * tw * 0.9; ctx.fillStyle = '#fff6c0'; ctx.fillRect(px, py, 1, 1);
        if (tw > 0.8) { ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3); }
      }
    }
    ctx.globalAlpha = 1;
  },
};

// ================================================================================================
// 2. The fawn in the brambles. A doe who cannot get to her fawn and is terrified of the only
//    animal who can. Walk, do not run; leave the cubs; pull each bramble until the fawn flinches.
const CUE = 0.62; // strain at which the fawn flinches: let go between here and 1
const FAWN = {
  id: 'fawn', first: 'cry', leave: 215, back: 170,
  home: E => E.T,
  setup(E) {
    const sp = E.G.spots, w = E.w, R = rng(977), T = E.T = { x: sp.thicket[0], y: sp.thicket[1] };
    E.fawn = E.actor('fawn', T.x, T.y, { yaw: 0.9 });
    E.doe = E.actor('doe', sp.doe[0], sp.doe[1], { yaw: 1.5 });
    E.d0 = { x: sp.doe[0], y: sp.doe[1] }; E.d2 = { x: T.x + 48, y: T.y + 20 }; E.pace = 0; E.paceT = 0;
    // the thicket behind her, and the three canes that have her by the leg
    E.bushes = [[-15, -5, 10], [13, -6, 9], [-1, -11, 11], [-24, 3, 7]].map(([dx, dy, r]) => ({ k: 3, x: T.x + dx, y: T.y + dy, s: SP.genBush(R, w.S, w.P, { r, dots: rgb('#f4b6d0') }), draw(ctx, sx, sy) { ctx.drawImage(this.s.f[0], sx - this.s.ax, sy - this.s.ay); } }));
    E.canes = [[-9, 3], [9, 4], [1, 7]].map(([dx, dy], i) => ({ k: 3, E, i, x: T.x + dx, y: T.y + dy, dx, dy, s: 0, gone: false, drop: 0, draw: drawCane }));
    E.cur = null; E.press = false; E.bleat = 3; E.fails = 0; E.panic = 0; E.calm = []; E.watch = null;
  },
  cubsBack(E, on) { // the cubs wait where she left them
    E.w.cubs.forEach((c, i) => {
      if (on && E.watch) { if (c.called > 0) return; if (!c.lead || c.leadBy === 'event') { c.lead = { x: E.watch.x + (i ? 10 : -8), y: E.watch.y + 4 + i * 2 }; c.leadBy = 'event'; if (E.dist(c, c.lead) < 5) { c.pose = 'sit'; c.poseBy = 'event'; } else if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } } }
      else if (c.leadBy === 'event') { c.lead = null; c.leadBy = null; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } }
    });
  },
  let(E) { const b = E.w.bear; if (E.mine) { E.mine = false; b.lock = false; if (b.pose === 'heave') b.pose = null; } E.press = false; },
  away(E) { FAWN.let(E); FAWN.cubsBack(E, false); },
  idle(E, dt) {
    const G = E.G, w = E.w, b = w.bear, f = E.fawn, doe = E.doe, T = E.T;
    for (const c of E.canes) if (c.gone && c.drop < 1) c.drop = Math.min(1, c.drop + dt * 2.2);
    if (E.goal) { // step by step, so she never breaks into a run on the way in
      const g = E.goal, dx = g.x - b.x, dy = (g.y - b.y) / w.ysc, d = Math.hypot(dx, dy);
      if (w.ptr.down || E.done || E.gone || (b.lock && !E.mine) || d < 2.5 || E.state === 'freed') E.goal = null;
      else if (!E.mine) { const k = Math.min(1, 58 / d); b.tx = b.x + dx * k; b.ty = b.y + dy * k * w.ysc; b.go = true; }
    }
    // deer that no longer run from the family
    for (const d of E.calm) {
      d.t -= dt; const dd = E.dist(d);
      if (d.tx != null) { if (E.walk(d, d.tx, d.ty, 13, dt)) { d.tx = null; d.t = 2 + Math.random() * 5; d.pose = Math.random() < 0.6 ? 'graze' : null; } else d.pose = null; }
      else if (dd < 95 && !b.moving) { d.pose = null; E.face(d, b.x, b.y, dt); }
      else if (d.t < 0) { const a = Math.random() * TAU, l = 20 + Math.random() * 40, x = d.x + Math.cos(a) * l, y = d.y + Math.sin(a) * l * w.ysc; if (w.inside(x, y) > 14 && w.kindAt(x, y) !== 2 && Math.hypot(x - b.x, (y - b.y) / w.ysc) > 30) { d.tx = x; d.ty = y; } else d.t = 1; }
    }
    if (E.done) { // once more, near dusk, at the edge of the hollow
      if (!E.flags.dusk && G.day && G.day.phase === 'day' && G.day.t > 0.7 && !E.bearAt(T.x, T.y, 150)) {
        E.flags.dusk = 1; doe.hidden = f.hidden = false; doe.x = T.x + 34; doe.y = T.y - 34; f.x = doe.x - 12; f.y = doe.y + 5; doe.pose = 'graze'; f.pose = null; doe.t = 4; f.t = 2; doe.tx = f.tx = null;
        E.calm.push(doe, f);
      }
      return;
    }
    if ((E.state === 'approach' || E.state === 'free') && E.flags.shown && !E.flags.plz && b.moving && E.dist(T) > 96 && E.onScreen(doe) && !E.talking) { E.flags.plz = 1; E.say(doe, ['Please.']); } // walking away from it
    if (E.state === 'cry' || E.state === 'plead' || E.state === 'approach' || E.state === 'free') { // she cries; she pulls
      E.bleat -= dt;
      if (E.bleat < 0 && E.dist(doe) < 255) { E.bleat = 4.5 + Math.random() * 3; E.strug = 0.9; G.sfx('bleat', { x: b.x + (T.x - b.x) * 0.3, y: b.y + (T.y - b.y) * 0.3, vol: E.near(f, 120) ? 0.55 : 0.32 }); }
      if (E.strug > 0) E.strug -= dt;
    }
  },
  states: {
    cry: { // heard from the trail; the doe is on the spur path, going nowhere
      update(E, dt) {
        const doe = E.doe, G = E.G, b = E.w.bear, d = E.dist(doe);
        E.fawn.pose = E.strug > 0 ? 'pull' : null;
        E.paceT -= dt; if (E.paceT < 0) { E.paceT = 1.6 + Math.random() * 1.6; E.pace = (E.pace + 1) % 3; }
        const p = [[E.d0.x - 13, E.d0.y + 9], [E.d0.x + 11, E.d0.y - 8], [E.d0.x, E.d0.y]][E.pace];
        if (d > 105) E.walk(doe, p[0], p[1], 26, dt); else E.face(doe, b.x, b.y, dt);
        if (d < 240 && E.once('birds')) { const L = G.life; if (L && L.flush) { let n = 0; for (const e of L.ents) if (e.voice === 'bird' && e.state === 'ground' && E.dist(e, E.T) < 150 && n < 5) { n++; L.flush(e, E.T); } } }
        const dk = G.life && G.life.duck;
        if (d < 215 && d > 110 && !G.intro && !E.flags.gos && E.t > 1 && !(dk && (dk.state === 'cross' || dk.state === 'count'))) { if (G.gossip(b, ["Something's crying.", 'Up in the hollow.'], { delay: 0.4 })) E.flags.gos = 1; }
        if (d < 92 && E.onScreen(doe, 4)) E.go('plead');
      },
    },
    plead: {
      live: true,
      enter(E) { E.say(E.doe, ['Please. Don\'t.', 1, '... Please.', "She's caught. I can't get in.", 'The thorns. Slowly. Please, slowly.'], { delay: 0.9 }); },
      update(E, dt) {
        const doe = E.doe, b = E.w.bear; E.fawn.pose = E.strug > 0 ? 'pull' : null;
        if (E.talk > 3.2) E.face(doe, b.x, b.y, dt); // frozen, then she breaks for her fawn
        else if (E.walk(doe, E.d2.x, E.d2.y, 34, dt) || E.t > 22) E.go('approach');
      },
    },
    approach: {
      live: true,
      update(E, dt) {
        const doe = E.doe, f = E.fawn, b = E.w.bear, T = E.T, d = E.dist(T);
        f.pose = E.panic > 0 || E.strug > 0 ? 'pull' : null; f.jx = E.panic > 0 ? Math.sin(E.w.t * 40) : 0;
        if (E.panic > 0) { // a bear at a run: everything goes wrong at once
          E.panic -= dt; E.walk(doe, T.x + 96, T.y - 6, 62, dt);
          if (E.panic <= 0 && b.run && b.moving) E.panic = 0.5;
          return;
        }
        if (b.run && b.moving && d < 115 && d > 30) { E.panic = 2.6; E.G.sfx('bleat', { x: f.x, y: f.y }); E.say(doe, [E.once('p1') ? 'Slowly!' : "You're frightening her."]); return; }
        if (!E.walk(doe, E.d2.x, E.d2.y, 30, dt)) { /* coming back */ } else E.face(doe, d < 70 ? b.x : T.x, d < 70 ? b.y : T.y, dt);
        if (d < 105 && !E.watch) E.watch = { x: b.x, y: b.y };
        FAWN.cubsBack(E, d < 115);
        if (d < 36 && !b.run) { E.say(doe, E.flags.shown ? ['Please.'] : ['There. On her leg.', 'Pull them off her. Gently.', 'Stop when she flinches.'], { delay: 0.2 }); E.flags.shown = 1; E.go('free'); }
      },
    },
    free: { // three canes; each one: hold until she flinches, then let go
      live: true,
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, f = E.fawn, doe = E.doe, T = E.T, c = E.cur;
        E.face(doe, T.x, T.y, dt); f.jx = 0;
        const close = w.cubs.some(q => E.dist(q, T) < 32);
        FAWN.cubsBack(E, true);
        if (close && !E.talking && E.once('cubs')) E.say(doe, ['Not the little ones. Please.', 'They frighten her.']);
        if (E.dist(T) > 80 && !E.cur) { E.go('approach'); return; }
        f.pose = E.yelp > 0 ? 'pull' : c && c.s > CUE ? 'flinch' : (E.strug > 0 || close) && !(c && c.s > 0) ? 'pull' : null; // the flinch is the cue and nothing else looks like it
        if (E.yelp > 0) { E.yelp -= dt; f.jx = Math.sin(w.t * 44); }
        if (!c) return;
        const sx = c.x + c.dx * 1.3, sy = c.y + c.dy * 0.6 + 5, at = Math.hypot(b.x - sx, (b.y - sy) / w.ysc) < 7 || (!b.moving && Math.hypot(b.x - sx, (b.y - sy) / w.ysc) < 16);
        const held = E.press && w.ptr.raw;
        if (at && held) {
          if (!E.mine) { E.mine = true; b.lock = true; }
          b.go = false; b.pose = 'heave'; b.yawT = Math.atan2((c.y - b.y) / w.ysc, c.x - b.x);
          const s0 = c.s; c.s += dt / 1.75 * (close ? 1.5 : 1);
          if (s0 < CUE && c.s >= CUE) { G.sfx('bleat', { x: f.x, y: f.y, vol: 0.35 }); if (G.fx) G.fx.burst(f.x, f.y - 16, 'star', 2, 10); }
          if (c.s >= 1) { // too far: she cries out, and the cane springs back
            c.s = 0; E.yelp = 1.3; E.fails++; G.sfx('bleat', { x: f.x, y: f.y }); FAWN.let(E); E.cur = null;
            if (!E.talking) E.say(doe, [E.fails === 1 ? 'Gently!' : E.fails === 2 ? "You're hurting her." : 'Let go sooner. Please.']);
          }
        } else if (E.press && !w.ptr.raw) { // let go
          if (at && c.s >= CUE) {
            c.gone = true; E.cur = null; G.sfx('rustle', { x: c.x, y: c.y }); if (G.fx) G.fx.burst(c.x, c.y - 4, 'leaf', 7, 4);
            const left = E.canes.filter(q => !q.gone).length;
            if (left === 2) E.say(doe, ['Yes. Like that.']); else if (left === 1) E.say(doe, ['One more.']);
            FAWN.let(E);
            if (!left) { E.go('freed'); return; }
          } else {
            if (at && c.s > 0.18 && !E.talking && E.once('more')) E.say(doe, ['A little more.', 'Until she flinches.']);
            c.s = 0; FAWN.let(E); if (at) E.cur = null;
          }
        } else if (!held && c.s > 0) c.s = Math.max(0, c.s - dt * 3);
      },
    },
    freed: {
      live: true,
      enter(E) { FAWN.let(E); E.fawn.pose = null; E.fawn.jx = 0; E.met = false; if (E.G.fx) E.G.fx.burst(E.fawn.x, E.fawn.y - 6, 'leaf', 10, 6); E.G.sfx('squeak', { x: E.fawn.x, y: E.fawn.y, vol: 0.5 }); },
      update(E, dt) {
        const f = E.fawn, doe = E.doe, b = E.w.bear, G = E.G;
        FAWN.cubsBack(E, true);
        if (!E.met) { // she wobbles out to her mother, who comes halfway
          const mx = (E.T.x + E.d2.x) / 2 + 6, my = (E.T.y + E.d2.y) / 2 + 6;
          const a = E.walk(f, mx - 7, my + 2, 12, dt); f.z = Math.abs(Math.sin(E.t * 7)) * 1.2; E.walk(doe, mx + 7, my, 22, dt);
          if (a) { E.met = true; f.z = 0; if (G.fx) { G.fx.heart(f.x, f.y, 20); G.fx.heart(doe.x, doe.y, 36); }
            E.say(doe, ['Thank you.', "I didn't think... a bear.", 1.3, 'I had one last spring.', "I wasn't quick enough.", 1.1, "You're a mother. You know."], { delay: 1.4 }); }
          return;
        }
        E.face(f, doe.x, doe.y, dt); if (E.talk > 0) E.face(doe, b.x, b.y, dt);
        doe.pose = E.t % 5 < 1.2 && E.talk > 9 ? 'graze' : null; // her head down to the fawn, between words
        if (!E.talking) E.go('moss');
      },
    },
    moss: { // the fawn and the careful cub, nose to nose
      live: true,
      enter(E) { E.nose = 0; },
      update(E, dt) {
        const f = E.fawn, doe = E.doe, m = E.w.cubs[1], b = E.w.bear, G = E.G;
        E.face(doe, b.x, b.y, dt);
        const c0 = E.w.cubs[0]; if (c0 && c0.leadBy === 'event' && E.watch) { /* Bramble stays put */ }
        if (m && (!m.lead || m.leadBy === 'event') && m.called <= 0) {
          m.lead = { x: f.x - 11, y: f.y + 3 }; m.leadBy = 'event';
          if (E.dist(m, m.lead) < 5) { m.pose = 'nose'; m.poseBy = 'event'; m.yaw = Math.atan2((f.y - m.y) / E.w.ysc, f.x - m.x); E.face(f, m.x, m.y, dt); f.pose = 'flinch'; E.nose += dt; if (E.once('boop') && G.fx) { G.fx.heart((f.x + m.x) / 2, f.y, 16); G.sfx('heart', { x: f.x, y: f.y }); G.gossip(f, ['Would you look at that.'], { delay: 1 }); } }
          else if (m.poseBy === 'event') { m.pose = null; m.poseBy = null; }
        }
        if (E.nose > 3.6 || E.t > 14) { f.pose = null; FAWN.cubsBack(E, false); E.say(doe, ['Come, little one.']); E.go('leave'); }
      },
    },
    leave: {
      enter(E) { E.G.note('fawn', 'The fawn in the brambles'); },
      update(E, dt) {
        const f = E.fawn, doe = E.doe, T = E.T, w = E.w;
        const a = E.walk(doe, T.x + 62, T.y - 92, 24, dt); E.walk(f, doe.x - 9, doe.y + 5, 25, dt);
        if (a || E.t > 16) {
          doe.hidden = f.hidden = true; E.done = true;
          // from now on the meadow's deer do not run from this family
          for (let i = w.critters.length - 1; i >= 0; i--) { const c = w.critters[i]; if (c.kind !== 'deer') continue; w.critters.splice(i, 1); E.calm.push(E.actor('deer', c.x, c.y, { yaw: c.yaw, ph: c.ph, t: 2, tx: null, pose: 'graze' })); }
          E.go('after');
        }
      },
    },
    after: {},
  },
  tap(E, wx, wy) {
    if ((E.state !== 'free' && E.state !== 'approach') || E.gone || E.yelp > 0 || E.panic > 0) return false;
    const w = E.w, T = E.T; if (Math.hypot(wx - T.x, (wy - (T.y - 4)) / w.ysc) > 30) return false;
    let best = null, bd = 1e9; for (const c of E.canes) { if (c.gone) continue; const d = Math.hypot(wx - c.x, (wy - c.y) / w.ysc); if (d < bd) { bd = d; best = c; } }
    if (!best) return false;
    if (E.cur && E.cur !== best) E.cur.s = 0;
    E.cur = best; E.press = true;
    const b = w.bear; if (b.lock && !E.mine) return true;
    if (E.mine) { E.mine = false; b.lock = false; if (b.pose === 'heave') b.pose = null; }
    E.goal = { x: best.x + best.dx * 1.3, y: best.y + best.dy * 0.6 + 5 }; // a tap on the thicket is a careful walk, never a run
    return true;
  },
  things(E, out) { for (const s of E.bushes) out.push(s); for (const c of E.canes) if (c.drop < 1) out.push(c); },
};

// a bramble cane arched over the fawn's leg: brown, thorned, a few leaves and one pale flower
function drawCane(ctx, sx, sy) {
  const E = this.E, f = E.fawn, b = E.w.bear, s = this.s, t = E.w.t;
  const ex = (f.x - this.x) * 0.9, shake = s > CUE ? Math.sin(t * 46) * 1.2 : 0;
  let px = b.x - this.x, py = b.y - this.y; const pl = Math.hypot(px, py) || 1; px /= pl; py /= pl; // it stretches toward her as she pulls
  ctx.globalAlpha = 1 - this.drop;
  for (let k = 0; k <= 11; k++) {
    const u = k / 11, arch = Math.sin(u * Math.PI), X = Math.round(sx + ex * u + px * s * 7 * arch + shake * arch), Y = Math.round(sy - 9 * arch * (1 - s * 0.35) - u * 2 + py * s * 3 * arch + this.drop * 6 * arch);
    ctx.fillStyle = k % 3 ? '#5a3a22' : '#3a2416'; ctx.fillRect(X, Y, 2, 1);
    if (k % 3 === 1) { ctx.fillStyle = '#2a1a10'; ctx.fillRect(X + (k & 2 ? 2 : -1), Y - 1, 1, 1); } // thorns
    if (k === 4 || k === 8) { ctx.fillStyle = '#3f8a34'; ctx.fillRect(X - 1, Y - 2, 2, 1); ctx.fillStyle = '#6cbc44'; ctx.fillRect(X, Y - 3, 2, 1); }
    if (k === 6) { ctx.fillStyle = '#f4b6d0'; ctx.fillRect(X, Y - 2, 2, 2); ctx.fillStyle = '#fff4a0'; ctx.fillRect(X, Y - 2, 1, 1); }
  }
  ctx.globalAlpha = 1;
}

// ================================================================================================
class Events {
  constructor(G) {
    this.G = G; this.w = G.world; this.C = {}; this.vis = []; this.list = []; this.hungryT = 9;
    const sp = G.spots || {};
    if (sp.badger) this.list.push(new Encounter(this, BADGER));
    if (sp.thicket && sp.doe) this.list.push(new Encounter(this, FAWN));
    this.by = {}; for (const E of this.list) this.by[E.id] = E;
  }
  cr(kind) { return this.C[kind] || (this.C[kind] = new Creature(kind, this.w.S)); }
  // true while someone is in the middle of something with the family: other systems keep quiet
  get busy() { return this.list.some(E => { const s = E.def.states[E.state]; return s && s.live && !E.gone && !E.done; }); }
  update(dt) {
    const G = this.G, w = this.w;
    if (G.intro || (G.day && G.day.phase === 'night')) return;
    for (const E of this.list) E.update(dt);
    // nobody has fed the cubs and nobody has said so yet: somebody small says so
    this.hungryT -= dt; this.ctlT = (this.ctlT || 0) + dt; // only if the first bush was somehow missed
    if (this.hungryT < 0) {
      this.hungryT = 3;
      const fed = G.notes.some(n => n.id === 'berries' || n.id === 'logs' || n.id === 'dig'), bg = this.by.badger, dk = G.life && G.life.duck;
      const hungry = G.needs && w.cubs.some(c => { const s = G.needs.get(c); return s && s.hunger > 0.45; });
      if (!this.said && this.ctlT > 100 && hungry && !fed && !(bg && (bg.flags.told || (bg.state !== 'sun' && bg.state !== 'nap'))) && !this.list.some(E => E.talking) && !(dk && (dk.state === 'cross' || dk.state === 'count'))) {
        if (G.gossip(w.bear, ['Those two look hungry.', 'Berries. Or fish at the stones.'], { delay: 0.3 })) { this.said = true; if (bg) BADGER.tell(bg); }
      }
    }
  }
  things(cx, cy, W, H) {
    const v = this.vis; v.length = 0;
    for (const E of this.list) {
      for (const e of E.actors) if (!e.hidden && e.x > cx - 24 && e.x < cx + W + 24 && e.y > cy - 8 && e.y < cy + H + 44) v.push(e);
      if (E.def.things) { const n = v.length; E.def.things(E, v); for (let i = v.length - 1; i >= n; i--) { const e = v[i]; if (e.x < cx - 30 || e.x > cx + W + 30 || e.y < cy - 10 || e.y > cy + H + 30) v.splice(i, 1); } }
    }
    return v;
  }
  overlay(ctx, view) { for (const E of this.list) if (E.def.overlay) E.def.overlay(E, ctx, view); }
  tap(wx, wy) { if (this.G.intro) return false; for (const E of this.list) if (E.def.tap && E.def.tap(E, wx, wy)) return true; return false; }
}

export function install(G) {
  const S = G.events = new Events(G);
  G.world.ext.push(S);
  // taps go to an encounter before anything else: she may be standing right on top of what she is tapped to do
  const tap = S.tap.bind(S); S.tap = null; G.world.ext.unshift({ tap });
}
