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
const STRIDE = { badgerkit: 7, badger: 11, doe: 22, deer: 22, fawn: 12, muskrat: 9, muskit: 6 }, SHADOW = { badger: 7, doe: 9, deer: 9, fawn: 5, muskrat: 5, muskit: 3 }, TALL = { badger: 15, doe: 41, deer: 41, fawn: 27, muskrat: 14, muskit: 10 };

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
    let at = o.delay || 0, said = 0; const list = [].concat(lines);
    for (let i = 0; i < list.length; i++) { const l = list[i]; if (typeof l === 'number') { at += l; continue; } at = this.G.say(e, l, { delay: at + (i ? (o.gap == null ? 0.35 : o.gap) : 0), cut: o.cut && !said }); said = 1; }
    this.talk = o.cut ? at : Math.max(this.talk, at); if (this.G.hush) this.G.hush(at + 4);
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
    // his sett, under the roots a little way off the trail in the west glade, and the patch of grass in front of it
    const S = E.sett = sp.sett ? { x: sp.sett[0], y: sp.sett[1] } : { x: 372, y: 612 }, P = E.P = { x: S.x + 22, y: S.y + 24 };
    E.bush = { x: S.x + 30, y: S.y + 10 }; // where the walk ends (the name is from when he led them to berries)
    E.route = [[640, 800], [560, 700], [450, 650], [P.x + 30, P.y + 4], [S.x + 30, S.y + 10]];
    E.kits = [0, 1, 2].map(i => E.actor('badgerkit', S.x + 2, S.y + 1, { hidden: true, i, sh: 4, a: i * 2.1, bh: 11 }));
    E.settD = { k: 3, E, x: S.x, y: S.y, draw: drawSett }; E.stick = { k: 3, E, x: P.x, y: P.y + 4, off: 0, draw: drawStick };
    E.round = 0; E.tumble = [0, 0]; E.playT = 0; E.chap = 0;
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
    else if (E.state === 'escort') E.once('alone', () => E.say(b, ["I'll be at the sett."]));
    else if (E.state === 'play' || E.state === 'heap') BADGER.kidsFree(E);
  },
  back2(E) { if (E.state !== 'escort' && E.state !== 'atbush' && E.state !== 'play' && E.state !== 'heap') E.say(E.bd, ['Back, are you.']); },
  kidsFree(E) { for (const c of E.w.cubs) if (c.leadBy === 'event') { c.lead = null; c.leadBy = null; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } c.z = 0; } },
  // a kit goes where it is told, at a scamper
  kit(E, k, x, y, sp, dt) { if (E.walk(k, x, y, sp, dt)) { return true; } k.pose = null; return false; },
  idle(E, dt) {
    if (E.spark > 0) E.spark -= dt;
    const b = E.bd;
    if (E.state === 'nap') { // asleep at his own front door for the rest of the day; the kits sleep where they fell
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
        E.say(E.bd, ate ? ["You've eaten. Good. I can smell it on you.", 'Come. I have something to show you.', 'My sett. Not far. Slowly, mind.'] : ["You'll be hungry. All of you.", 'Berries by your own den. Fish at the flat stones.', 'But first. Come. Something to show you.', 'Slowly, mind.'], { delay: 0.5 });
        if (!ate) BADGER.tell(E);
      },
      update(E, dt) { const b = E.bd; b.pose = 'talk'; E.face(b, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) { b.pose = null; E.go('escort'); } },
    },
    escort: {
      live: true, solo: true, // if they wander off he goes on home by himself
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
          const L = [['Went up to the lake myself, once.', 'Never again. Knees.'], ['Fish at the flat stones, if you are quick.', 'I never was.'], ['Long winter. Longest I remember.', 'And I remember a few.'], ['Every bear out of that den comes out loud.', 'I like that in a neighbour.'], ["Nearly there. Don't rush me."]][E.rests++];
          if (L) E.rest = E.say(b, L, { delay: 0.4 }) + 0.6; else E.rest = 2.4;
          if (G.fx && E.onScreen(b)) G.fx.puff(b.x + Math.cos(b.yaw) * 9, b.y, 8);
        }
      },
    },
    atbush: { // at the sett: he calls the little ones out
      live: true,
      update(E, dt) {
        const b = E.bd, B = E.w.bear, S = E.sett;
        b.pose = E.talking ? 'talk' : null; E.face(b, E.flags.there ? S.x : B.x, E.flags.there ? S.y : B.y, dt);
        if (!E.flags.there) { if (E.near(b, 90) && E.onScreen(b)) { E.flags.there = 1; E.t = 0; E.say(b, ['Here. Mind the roots.', 'Out you come! We have visitors.'], { delay: 0.3 }); } return; }
        if (!E.talking && E.once('out')) { // three small badgers, one after another, at speed
          E.kits.forEach((k, i) => E.after(0.3 + i * 0.7, () => { k.hidden = false; k.x = S.x + 2; k.y = S.y + 3; E.G.sfx('squeak', { x: k.x, y: k.y, vol: 0.5 }); if (E.G.fx) E.G.fx.dust(k.x, k.y, 3); }));
          E.after(2.6, () => E.go('play'));
        }
        for (const k of E.kits) if (!k.hidden) BADGER.kit(E, k, E.P.x - 8 + k.i * 9, E.P.y + (k.i & 1) * 4, 40, dt);
      },
    },
    play: { // the kits and the cubs: a chase, then a stick. He and the mother sit and watch. Tapping the stick joins in.
      live: true,
      enter(E) { E.playT = 0; E.chap = 0; E.tugOn = false; E.say(E.bd, ["Mine. Well. My daughter's. Same thing."], { delay: 0.6 }); },
      update(E, dt) {
        const G = E.G, w = E.w, b = E.bd, B = w.bear, P = E.P, cubs = w.cubs, t = (E.playT += dt);
        b.pose = E.talking ? 'talk' : null; E.face(b, P.x, P.y, dt);
        const L = [[9, ['Nobody to play with since the thaw.', "Everyone's young have gone up the stream."]], [20, ['Up at the lake it is all young ones.', 'Cubs, kits, calves. One great heap.', 'You will see.']], [32, ['They like a stick.', 'Tap it. Go on. Join in.']]];
        if (E.chap < L.length && t > L[E.chap][0] && !E.talking) { if (E.chap < 2 || !E.round) E.say(b, L[E.chap][1]); E.chap++; }
        for (let i = 0; i < 2; i++) if (E.tumble[i] > 0) E.tumble[i] -= dt;
        if (t < 10) { // round and round: kits in front, cubs after them
          const a0 = t * 1.9;
          E.kits.forEach((k, i) => { const a = a0 + i * 0.75; BADGER.kit(E, k, P.x + Math.cos(a) * 21, P.y + Math.sin(a) * 21 * w.ysc, 62, dt); });
          cubs.forEach((c, i) => { if (c.called > 0) return; if (!c.lead || c.leadBy === 'event') { const a = a0 - 1 - i * 0.7; c.lead = { x: P.x + Math.cos(a) * 22, y: P.y + Math.sin(a) * 22 * w.ysc }; c.leadBy = 'event'; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } } });
          return;
        }
        // the stick: two kits on one end, both cubs on the other, and the smallest kit shouting about it
        E.tugOn = true; const st = E.stick, wob = Math.sin(w.t * 9) * 1.2;
        st.off += ((E.round ? (E.round & 1 ? 7 : -7) : 0) + wob - st.off) * Math.min(1, dt * 6);
        E.kits.forEach((k, i) => { const down = E.tumble[0] > 0; if (i < 2) { const done = BADGER.kit(E, k, st.x - 13 - i * 6 + st.off, st.y + (i ? 3 : -1), 50, dt); if (done) { k.yaw = 0; k.pose = down ? 'sleep' : 'talk'; k.z = down ? 0 : Math.abs(Math.sin(w.t * 8 + i)) * 0.8; } } else { const a = w.t * 2.4; BADGER.kit(E, k, st.x + Math.cos(a) * 9, st.y - 12 + Math.sin(a) * 3, 44, dt); } });
        cubs.forEach((c, i) => { if (c.called > 0) return; if (!c.lead || c.leadBy === 'event') { c.lead = { x: st.x + 14 + i * 8 + st.off, y: st.y + (i ? 3 : -1) }; c.leadBy = 'event'; if (E.dist(c, c.lead) < 6) { c.yaw = Math.PI; c.pose = E.tumble[1] > 0 ? 'lie' : 'heave'; c.poseBy = 'event'; } else if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } } });
        if (E.round >= 2 && E.tumble[0] <= 0 && E.tumble[1] <= 0 || t > 58) E.go('heap');
      },
    },
    heap: { // everybody in a pile on the grass, and the smallest badger on the smallest bear
      live: true,
      enter(E) { E.tugOn = false; E.fed = false; E.say(E.bd, ['There. Worn out. The lot of them.', 'Best thing before a long walk. A good heap.'], { delay: 1.2 }); },
      update(E, dt) {
        const G = E.G, w = E.w, b = E.bd, P = E.P, cubs = w.cubs; b.pose = E.talking ? 'talk' : null; E.face(b, P.x, P.y, dt);
        let settled = 0;
        cubs.forEach((c, i) => { if (c.called > 0) return; if (!c.lead || c.leadBy === 'event') { c.lead = { x: P.x - 5 + i * 11, y: P.y + i * 2 }; c.leadBy = 'event'; if (E.dist(c, c.lead) < 6) { c.pose = 'lie'; c.poseBy = 'event'; settled++; } } });
        E.kits.forEach((k, i) => { const m = cubs[1]; if (i === 0 && m && m.pose === 'lie' && m.poseBy === 'event') { k.x = m.x + 1; k.y = m.y + 0.5; k.z = 6; k.pose = 'sleep'; k.sh = 0; } else if (BADGER.kit(E, k, P.x - 12 + i * 9, P.y + 6 + (i & 1) * 3, 36, dt)) k.pose = 'sleep'; });
        if (settled === 2 && !E.fed) { // rested, warm, unafraid: all three
          E.fed = true; if (G.needs) for (const who of ['mother', 'bramble', 'moss']) for (const key of ['fear', 'cold', 'tired']) G.needs.add(who, key, -1);
          if (G.fx) { G.fx.heart(P.x, P.y - 4, 16); G.fx.zzz(P.x + 6, P.y, 8); } G.sfx('heart', { x: P.x, y: P.y }); if (G.music) G.music('nod');
        }
        if ((E.fed && !E.talking && E.t > 9) || E.t > 26) E.go('part');
      },
    },
    part: {
      live: true,
      enter(E) { E.say(E.bd, ['Follow the water up, when you go.', 'Everyone does.', 0.8, 'Now. Where was I.'], { delay: 0.6 }); },
      update(E, dt) {
        const b = E.bd; b.pose = E.talking ? 'talk' : null;
        if (!E.talking) { b.pose = 'sleep'; b.yaw = 0.7; E.G.note('badger', 'The old badger'); E.done = true; BADGER.kidsFree(E); const k0 = E.kits[0]; k0.z = 0; k0.sh = 4; E.go('nap'); }
      },
    },
    nap: {},
  },
  tap(E, wx, wy) { // the stick: a tap, and somebody wins
    if (E.state !== 'play' || !E.tugOn || E.gone) return false;
    const st = E.stick; if (Math.hypot(wx - st.x, (wy - st.y) / E.w.ysc) > 26) return false;
    if (E.tumble[0] > 0 || E.tumble[1] > 0) return true;
    E.round++; const cubsWin = E.round & 1; E.tumble[cubsWin ? 0 : 1] = 1.6; const G = E.G;
    G.sfx('thump', { x: st.x, y: st.y, vol: 0.6 }); G.sfx('squeak', { x: st.x, y: st.y, vol: 0.6 }); if (G.fx) { G.fx.dust(st.x + (cubsWin ? -14 : 16), st.y, 5); G.fx.heart(st.x + (cubsWin ? 16 : -14), st.y, 14); }
    E.say(E.bd, cubsWin ? ['Ha. Strong, those two.'] : ['Ha! Three against two. Fair is fair.']);
    return true;
  },
  things(E, out) { out.push(E.settD); if (E.tugOn) out.push(E.stick); },
  overlay(E, ctx, view) { // berries and the fishing stones catch the light, once he has spoken of them
    if (E.state === 'play' && E.tugOn && !E.gone) { // the stick can be joined: a ring says so
      const [sx, sy] = view.fine(E.stick.x + E.stick.off, E.stick.y - 2), r = 12 + Math.sin(view.t * 5) * 1.5; ctx.fillStyle = '#ffe070';
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + view.t * 0.8; ctx.globalAlpha = 0.9; ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.6), 2, 1); } ctx.globalAlpha = 1;
    }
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
//    animal who can. Tap a ringed bramble and the mother walks in and takes hold; tap it three times to pull it off.
const CUE = 0.62; // strain at which the fawn flinches: let go between here and 1
const FAWN = {
  id: 'fawn', first: 'cry', leave: 215, back: 170,
  home: E => ((E.state === 'cry' || E.state === 'plead') && E.doe ? E.doe : E.T), // while she pleads on the path, 'here' is beside her
  setup(E) {
    const sp = E.G.spots, w = E.w, R = rng(977), T = E.T = { x: sp.thicket[0], y: sp.thicket[1] };
    E.fawn = E.actor('fawn', T.x, T.y, { yaw: 0.9 });
    E.doe = E.actor('doe', sp.doe[0], sp.doe[1], { yaw: 1.5 });
    E.d0 = { x: sp.doe[0], y: sp.doe[1] }; E.d2 = { x: T.x + 36, y: T.y - 24 }; E.pace = 0; E.paceT = 0; // d2: behind the thicket, looking over it, where her words do not cover it
    // the thicket behind her, and the three canes that have her by the leg
    E.bushes = [[-15, -5, 10], [13, -6, 9], [-1, -11, 11], [-24, 3, 7]].map(([dx, dy, r]) => ({ k: 3, x: T.x + dx, y: T.y + dy, s: SP.genBush(R, w.S, w.P, { r, dots: rgb('#f4b6d0') }), draw(ctx, sx, sy) { ctx.drawImage(this.s.f[0], sx - this.s.ax, sy - this.s.ay); } }));
    E.canes = [[-9, 3], [9, 4], [1, 7]].map(([dx, dy], i) => ({ k: 3, E, i, x: T.x + dx, y: T.y + dy, dx, dy, s: 0, gone: false, drop: 0, draw: drawCane }));
    E.cur = null; E.press = false; E.bleat = 3; E.fails = 0; E.panic = 0; E.calm = []; E.watch = null; E.tugT = 0; E.tugCd = 0; E.idleT = 0;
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
    // however she got here (past the doe, round her, at a run): standing at the thicket starts the rescue
    if ((E.state === 'cry' || E.state === 'plead' || E.state === 'approach') && !E.gone && E.dist(T) < 62) {
      if (!E.watch) E.watch = { x: b.x + (b.x - T.x) * 0.9, y: b.y + (b.y - T.y) * 0.9 + 14 };
      if (!E.flags.shown) { E.flags.shown = 1; E.say(doe, ['There. The thorns have her leg.', 'You are strong. Pull them off her.'], { cut: true }); }
      E.panic = 0; E.go('free');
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
      enter(E) { E.say(E.doe, ['Please. Don\'t.', "She's caught. I can't get in.", 'Slowly. Please.'], { delay: 0.3 }); },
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
        if (E.panic > 0) E.panic -= dt; // a bear at a run: the fawn thrashes and the doe says so, and that is all
        if (b.run && b.moving && d < 115 && d > 62 && E.panic <= 0 && !E.flags.p2) { E.panic = 1.6; E.G.sfx('bleat', { x: f.x, y: f.y }); if (!E.once('p1')) E.flags.p2 = 1; E.say(doe, [E.flags.p2 ? "You're frightening her." : 'Slowly!']); }
        if (!E.walk(doe, E.d2.x, E.d2.y, 30, dt)) { /* coming back */ } else E.face(doe, d < 70 ? b.x : T.x, d < 70 ? b.y : T.y, dt);
        if (d < 105 && !E.watch) E.watch = { x: b.x, y: b.y };
        FAWN.cubsBack(E, d < 115);
      },
    },
    free: { // three canes; each one: hold until she flinches, then let go
      live: true,
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, f = E.fawn, doe = E.doe, T = E.T, c = E.cur;
        if (E.dist(doe, E.d2) > 5) E.walk(doe, E.d2.x, E.d2.y, 72, dt); else E.face(doe, T.x, T.y, dt);
        f.jx = 0;
        const close = w.cubs.some(q => E.dist(q, T) < 32);
        FAWN.cubsBack(E, true);
        if (close && !E.talking && E.once('cubs')) E.say(doe, ['Not the little ones. Please.', 'They frighten her.']);
        if (E.dist(T) > 120 && !E.cur) { E.go('approach'); return; }
        f.pose = E.yelp > 0 ? 'pull' : c && c.s > CUE ? 'flinch' : (E.strug > 0 || close) && !(c && c.s > 0) ? 'pull' : null; // the flinch is the cue and nothing else looks like it
        if (E.yelp > 0) { E.yelp -= dt; f.jx = Math.sin(w.t * 44); }
        if (E.tugT > 0) { E.tugT -= dt; f.pose = 'flinch'; f.jx = Math.sin(w.t * 44) * (E.tugT > 0.25 ? 1 : 0); }
        if (E.tugCd > 0) E.tugCd -= dt;
        E.idleT = (E.idleT || 0) + dt;
        if (!c) { if (E.idleT > 9 && !E.talking) { E.idleT = 0; E.say(doe, [E.once('n1') ? 'The thorns. Please.' : 'Take one in your teeth.']); } return; }
        const sx = c.x + c.dx * 1.7, sy = T.y + 23, dd = Math.hypot(b.x - sx, (b.y - sy) / w.ysc), at = dd < 7 || (!b.moving && dd < 16); // she stands below the thicket, so the fawn stays in view
        if (at) { // she has it in her teeth; every tap from here is a pull
          if (!E.mine) { E.mine = true; b.lock = true; E.idleT = 0; if (E.once('hold') && !E.talking) E.say(doe, ['Pull!'], { cut: true }); }
          b.go = false; b.pose = 'heave'; b.yawT = Math.atan2((c.y - b.y) / w.ysc, c.x - b.x);
          c.s += (c.tug / 3 * 0.92 + (E.tugT > 0.3 ? 0.12 : 0) - c.s) * Math.min(1, dt * 9);
          if (E.idleT > 7 && !E.talking) { E.idleT = 0; E.say(doe, ['Pull!']); }
          if (c.tug >= 3 && E.tugT <= 0.2) { // off it comes
            c.gone = true; E.cur = null; G.sfx('rustle', { x: c.x, y: c.y }); if (G.fx) G.fx.burst(c.x, c.y - 4, 'leaf', 9, 4);
            const left = E.canes.filter(q => !q.gone).length;
            if (left === 2) E.say(doe, ['Yes!'], { cut: true }); else if (left === 1) E.say(doe, ['One more.'], { cut: true });
            FAWN.let(E); E.idleT = 0;
            if (!left) { E.go('freed'); return; }
          }
        }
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
            E.say(doe, ['Thank you.', "I didn't think... a bear.", 1.3, 'I had one last spring.', "I wasn't quick enough.", 1.1, "You're a mother. You know."], { delay: 0.4, cut: true }); }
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
    if (!(E.state === 'free' || E.state === 'approach' || E.state === 'cry' || E.state === 'plead') || E.done) return false;
    if (E.state !== 'free' && E.dist(E.T) > 150) return false; // too far off to mean the brambles
    const w = E.w, T = E.T; if (Math.hypot(wx - T.x, (wy - (T.y - 2)) / w.ysc) > 46) return false;
    // a tap anywhere on the thicket: on the bramble she is holding it is a pull; otherwise it picks the nearest one
    let best = null, bd = 1e9; for (const c of E.canes) { if (c.gone) continue; const d = Math.hypot(wx - (c.x + c.dx * 0.5), (wy - (c.y - 3)) / w.ysc); if (d < bd) { bd = d; best = c; } }
    if (!best) return false;
    const b = w.bear; if (b.lock && !E.mine) return true;
    if (E.cur && E.mine) { // already holding one: any tap here pulls it
      const c = E.cur; if (E.tugCd > 0 || c.tug >= 3) return true;
      c.tug++; E.tugT = 0.55; E.tugCd = 0.3; E.idleT = 0; E.G.sfx('rustle', { x: c.x, y: c.y, vol: 0.8 }); E.G.sfx('bleat', { x: E.fawn.x, y: E.fawn.y, vol: 0.3 }); if (E.G.fx) { E.G.fx.burst(c.x, c.y - 5, 'leaf', 4, 5); E.G.fx.burst(E.fawn.x, E.fawn.y - 20, 'star', 2, 14); }
      if (c.tug === 1 && E.once('again') && !E.talking) E.say(E.doe, ['Again!']);
      return true;
    }
    if (E.cur && E.cur !== best) { E.cur.s = 0; E.cur.tug = 0; }
    E.cur = best; best.tug = best.tug || 0; E.idleT = 0;
    E.goal = { x: best.x + best.dx * 1.7, y: E.T.y + 23 }; // a tap on the thicket is a careful walk, never a run
    return true;
  },
  things(E, out) { for (const s of E.bushes) out.push(s); for (const c of E.canes) if (c.drop < 1) out.push(c); },
  overlay(E, ctx, view) { // every bramble left has a ring on it; the one in her teeth shows how many pulls it has had
    if (!(E.state === 'free' || ((E.state === 'approach' || E.state === 'cry' || E.state === 'plead') && E.dist(E.T) < 150)) || E.done) return; const t = view.t;
    for (const c of E.canes) { if (c.gone) continue;
      const [sx, sy] = view.fine(c.x + c.dx * 0.5, c.y - 4), cur = c === E.cur, r = (cur ? 8 : 6.5) + Math.sin(t * 5 + c.i * 2) * 1.2;
      ctx.fillStyle = cur ? '#fff2a0' : '#ffffff';
      for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; ctx.globalAlpha = cur ? 0.95 : 0.55 + 0.3 * Math.sin(t * 5 + c.i * 2); ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.7), 2, 1); }
      if (cur) for (let k = 0; k < 3; k++) { ctx.globalAlpha = 1; ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - 7 + k * 5, Math.round(sy) - 14, 4, 4); ctx.fillStyle = k < c.tug ? '#fff2a0' : '#6a5a40'; ctx.fillRect(Math.round(sx) - 6 + k * 5, Math.round(sy) - 13, 2, 2); }
    }
    ctx.globalAlpha = 1;
  },
};

// the sett: a dark doorway under a hump of earth and old roots
function drawSett(ctx, sx, sy) {
  for (let j = -9; j <= 2; j++) { const hw = Math.round(15 * Math.sqrt(Math.max(0, 1 - ((j + 3) / 9) ** 2))); ctx.fillStyle = j < -6 ? '#6a9a3a' : j < -3 ? '#7a5a34' : '#5e4226'; ctx.fillRect(sx - hw, sy + j, hw * 2, 1); }
  for (let j = -5; j <= 1; j++) { const hw = Math.round(6 * Math.sqrt(Math.max(0, 1 - ((j + 1) / 4.6) ** 2))); ctx.fillStyle = '#3a2416'; ctx.fillRect(sx - hw - 1 + 2, sy + j, hw * 2 + 2, 1); ctx.fillStyle = '#120a08'; ctx.fillRect(sx - hw + 2, sy + j, hw * 2, 1); }
  ctx.fillStyle = '#4a3220'; for (const [x, h] of [[-9, 6], [-4, 4], [9, 7], [12, 4]]) for (let k = 0; k < h; k++) ctx.fillRect(sx + x + (k & 1), sy - 8 + k, 1, 1); // roots
  ctx.fillStyle = '#c8a458'; ctx.fillRect(sx - 6, sy + 3, 3, 1); ctx.fillRect(sx + 7, sy + 4, 2, 1); // old bedding thrown out
}
// the stick they are all pulling on
function drawStick(ctx, sx, sy) {
  const o = Math.round(this.off || 0); ctx.fillStyle = '#1a100a'; ctx.fillRect(sx - 12 + o, sy - 3, 24, 4); ctx.fillStyle = '#8a5a30'; ctx.fillRect(sx - 11 + o, sy - 2, 22, 2); ctx.fillStyle = '#b07e48'; ctx.fillRect(sx - 11 + o, sy - 2, 22, 1);
  ctx.fillStyle = '#6cbc44'; ctx.fillRect(sx + 3 + o, sy - 5, 3, 2);
}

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
// 3. The flood at the pond. A quest in six parts: a muskrat whose burrow is filling because a fallen
//    branch has jammed the way out of the pond. She asks; you follow; you clear the jam in the right
//    order; you ferry her kits off their log; she pays in cattail roots; and while everyone eats she
//    tells you where all this water comes from, and to keep to it.
const PIECES = [ // pulled in this order: each one lies across the next
  { id: 'a', hx: -25, hy: 9, dur: 1.5 }, { id: 'b', hx: 1, hy: 16, dur: 1.5 }, { id: 'c', hx: 26, hy: 10, dur: 1.5 }, { id: 'log', hx: 0, hy: 15, dur: 3.2, big: true },
];
function nearStream(w, x, y) { // [distance, px, py] to the nearest point of any stream
  let m = 1e9, bx = x, by = y;
  for (const l of w.S.world.streams || []) for (let i = 0; i < l.length - 1; i++) {
    const a = l[i], c = l[i + 1], px = x - a[0], py = (y - a[1]) / w.ysc, vx = c[0] - a[0], vy = (c[1] - a[1]) / w.ysc;
    const u = clamp((px * vx + py * vy) / (vx * vx + vy * vy)), d = Math.hypot(px - vx * u, py - vy * u);
    if (d < m) { m = d; bx = a[0] + (c[0] - a[0]) * u; by = a[1] + (c[1] - a[1]) * u; }
  }
  return [m, bx, by];
}
const FLOOD = {
  id: 'muskrat', first: 'hide', leave: 210, back: 120,
  atDoor(E) { return E.near(E.homeP, 105) || E.near(E.bank, 105); },
  home(E) { const s = E.state; return s === 'jam' ? E.J : s === 'kits' ? E.mid : s === 'reward' || s === 'lore' ? E.store : E.M; },
  setup(E) {
    const m = E.G.spots.muskrat, P = a => ({ x: a[0], y: a[1] });
    E.homeP = P(m.home); E.bank = P(m.bank); E.burrow = P(m.burrow); E.log = P(m.log); E.J = P(m.jam); E.store = P(m.store);
    E.mid = { x: (E.log.x + E.bank.x) / 2, y: (E.log.y + E.bank.y) / 2 };
    E.M = E.actor('muskrat', E.homeP.x, E.homeP.y, { pose: 'swim', hidden: true, sh: 0 });
    E.kits = [0, 1, 2].map(i => E.actor('muskit', E.log.x - 7 + i * 7, E.log.y - 1, { pose: 'beg', z: 3, sh: 0, at: 'log', yaw: 1.2 + i * 0.5, i }));
    E.scout = E.actor('muskit', 0, 0, { hidden: true });
    E.pc = PIECES.map(p => Object.assign({ s: 0, gone: false, drop: 0 }, p));
    E.jamD = { k: 3, E, x: E.J.x, y: E.J.y + 3, draw: drawJam }; E.logD = { k: 3, E, x: E.log.x, y: E.log.y, draw: drawRaft };
    E.holeD = { k: 3, E, x: E.burrow.x, y: E.burrow.y - 2, draw: drawBurrow }; E.storeD = { k: 3, E, x: E.store.x, y: E.store.y, draw: drawStore };
    E.tugT = 0; E.tugCd = 0; E.idleT = 0;
    E.cur = null; E.press = false; E.mine = false; E.wrongs = 0; E.shake = 0; E.flood = 0; E.flow = false; E.hopT = 0; E.rip = 0; E.nag = 0; E.nagT = 0;
    E.farT = 0; E.scoutCd = 20; E.scoutT = 0; E.circ = 0; E.roots = 0;
  },
  let(E) { const b = E.w.bear; if (E.mine) { E.mine = false; b.lock = false; if (b.pose === 'heave' || b.pose === 'dig' || b.pose === 'eat') b.pose = null; } E.press = false; },
  cubs(E, on, spots, poses) { // park the cubs somewhere with something to do, or let them go
    E.w.cubs.forEach((c, i) => {
      if (on && spots[i]) { if (c.called > 0) return; if (!c.lead || c.leadBy === 'event') { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = 'event'; if (E.dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = 'event'; if (spots[i][2] != null) c.yaw = Math.atan2((spots[i][3] - c.y) / E.w.ysc, spots[i][2] - c.x); } else if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } } }
      else if (c.leadBy === 'event') { c.lead = null; c.leadBy = null; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } }
    });
  },
  // she is a water animal: swims where it is wet, scurries where it is not
  move(E, e, x, y, sp, dt) { const wet = E.w.kindAt(e.x, e.y) === 2, done = E.walk(e, x, y, wet ? sp : sp * 0.8, dt); e.pose = wet ? 'swim' : null; e.sh = wet ? 0 : SHADOW[e.kind]; return done; },
  away(E) {
    FLOOD.let(E); FLOOD.cubs(E, false);
    if (E.state === 'kits') { const riding = E.kits.filter(k => k.at === 'bear'); if (riding.length && E.once('thief')) E.say(E.M, ['Where are you going with those?!']); for (const k of riding) FLOOD.toLog(E, k); }
    else if (E.state === 'jam' && E.once('awayJam')) E.say(E.M, ["It won't pull itself!"]);
    else if (E.state === 'lead' || E.state === 'ask') E.say(E.M, [E.once('aw1') ? 'Big one! BIG ONE!' : 'Fine. I will drown politely.']);
    else if (E.state === 'lore') { E.done = true; E.go('after'); } // she has heard enough: that is allowed
  },
  back2(E) { if (E.state === 'jam') E.say(E.M, ['Good. Good. The loose one first.']); else if (E.state === 'kits') E.say(E.M, ['They are still out there!']); },
  toLog(E, k) { k.at = 'log'; k.x = E.log.x - 7 + k.i * 7; k.y = E.log.y - 1; k.z = 3; k.pose = 'beg'; k.sh = 0; },
  idle(E, dt) {
    const G = E.G, w = E.w, b = w.bear, M = E.M;
    for (const p of E.pc) if (p.gone && p.drop < 1) p.drop = Math.min(1, p.drop + dt * 0.7);
    if (E.shake > 0) E.shake -= dt;
    if (E.flood > 0) { // the pond lets go: a run of white water down the stream bed
      const f0 = E.flood; E.flood -= dt; const l = w.S.world.streams[0];
      for (let k = 0; k < 7; k++) { const tk = 3.2 - k * 0.42; if (f0 > tk && E.flood <= tk) { const u = k / 6 * 1.6, i = Math.min(l.length - 2, u | 0), v = u - i, x = l[i][0] + (l[i + 1][0] - l[i][0]) * v, y = l[i][1] + (l[i + 1][1] - l[i][1]) * v; if (G.fx) { G.fx.splash(x, y, 1.5 - k * 0.12); G.fx.burst(x, y, 'water', 10, 8); } G.sfx('splash', { x, y, vol: 0.9 - k * 0.08 }); } }
    }
    // ripples wherever a muskrat is swimming
    E.rip -= dt;
    if (E.rip < 0) { E.rip = 0.45; for (const e of [M, ...E.kits]) if (!e.hidden && e.pose === 'swim' && e.mv !== undefined && E.onScreen(e, -10) && G.fx) G.fx.ripple(e.x, e.y, 0.35); }
    // kits being carried sit on whoever is carrying them
    let n = 0;
    for (const k of E.kits) {
      if (k.at === 'bear') { k.x = b.x + [5, -1, -7][n % 3]; k.y = b.y + 0.4 + (n === 1 ? 0.3 : 0); k.z = 14 - (b.sink || 0) + Math.sin(w.t * 5 + n) * 0.6; k.yaw = b.yaw; k.pose = 'beg'; k.sh = 0; n++; }
      else if (k.at === 'cub') { const c = w.cubs[0]; k.x = c.x + 1; k.y = c.y + 0.4; k.z = 7 - (c.sink || 0) + Math.sin(w.t * 9) * 1.2; k.yaw = c.yaw + Math.sin(w.t * 3) * 0.6; k.pose = 'beg'; k.sh = 0; }
      else if (k.at === 'log') { k.z = 3 + Math.sin(w.t * 1.7 + k.i) * 0.5; if (E.near(k, 60)) E.face(k, b.x, b.y, dt); }
      else if (k.at === 'hop') { k.u += dt * 2.4; const u = clamp(k.u); k.x = k.fx + (k.gx - k.fx) * u; k.y = k.fy + (k.gy - k.fy) * u; k.z = Math.sin(u * Math.PI) * 9 + (1 - u) * k.z0; if (u >= 1) { k.at = 'home'; k.z = 0; k.pose = null; k.sh = 3; k.t = 1 + Math.random() * 2; if (G.fx) G.fx.dust(k.x, k.y, 2); } }
      else if (k.at === 'home') { // safe on the bank: they do not keep still
        k.t -= dt; if (k.tx != null) { if (E.walk(k, k.tx, k.ty, 22, dt)) k.tx = null; } else if (k.t < 0) { k.t = 1.2 + Math.random() * 2.5; const a = Math.random() * TAU, x = E.bank.x + Math.cos(a) * 11, y = E.bank.y - 3 + Math.sin(a) * 4; if (w.kindAt(x, y) !== 2) { k.tx = x; k.ty = y; } else k.pose = Math.random() < 0.5 ? 'beg' : null; }
      }
    }
    if (!E.done) return;
    // afterwards: she and the kits live at the bank, and one of them keeps an eye on you
    if (!E.near(M, 70)) { E.circ += dt * 0.5; FLOOD.move(E, M, E.homeP.x + Math.cos(E.circ) * 12, E.homeP.y + Math.sin(E.circ) * 5, 16, dt); } else { M.pose = w.kindAt(M.x, M.y) === 2 ? 'swim' : 'beg'; E.face(M, b.x, b.y, dt); }
    const sc = E.scout;
    if (E.scoutT > 0) {
      E.scoutT -= dt;
      if (E.scoutT < 2.6) { sc.pose = null; E.walk(sc, sc.gx, sc.gy, 46, dt); } else { sc.pose = 'beg'; E.face(sc, b.x, b.y, dt); }
      if (E.scoutT <= 0) { sc.hidden = true; if (G.fx) G.fx.burst(sc.x, sc.y - 2, 'leaf', 4, 3); }
      return;
    }
    E.scoutCd -= dt;
    const ns = nearStream(w, b.x, b.y);
    E.farT = ns[0] > 200 ? E.farT + dt : ns[0] < 150 ? 0 : E.farT;
    if (E.farT > 12 && E.scoutCd < 0 && !b.lock && !E.sys.busy && !(G.day && (G.day.phase !== 'day'))) { // strayed: a small voice from the grass, on the water's side
      const dx = ns[1] - b.x, dy = (ns[2] - b.y) / w.ysc, d = Math.hypot(dx, dy) || 1; let x = b.x + dx / d * 30, y = b.y + dy / d * 30 * w.ysc;
      if (w.inside(x, y) < 6) { x = b.x + dx / d * 16; y = b.y + dy / d * 16 * w.ysc; }
      sc.x = x; sc.y = y; sc.hidden = false; sc.pose = 'beg'; sc.z = 0; sc.gx = b.x + dx / d * 150; sc.gy = b.y + dy / d * 150 * w.ysc;
      E.scoutT = 6; E.scoutCd = 50; E.farT = 0; E.nScout = (E.nScout || 0) + 1;
      if (G.fx) G.fx.burst(x, y - 2, 'leaf', 5, 4); G.sfx('peep', { x, y });
      E.say(sc, E.nScout % 2 ? ["Stream's over here!", 'This way, big!'] : ['Wrong way, big!', 'Water is THIS way!'], { delay: 0.2 });
    }
  },
  states: {
    hide: { // not until the ducks have had the pond to themselves and gone
      update(E) {
        const D = E.G.life && E.G.life.duck, M = E.M;
        if (FLOOD.atDoor(E)) { M.hidden = false; M.x = E.homeP.x; M.y = E.homeP.y; if (E.G.fx && E.G.fx.splash) E.G.fx.splash(M.x, M.y, 0.8); E.go('ask'); } // at her door: out she pops, whatever the ducks are doing
        else if (!D || D.state === 'swim') { M.hidden = false; E.go('circle'); }
      },
    },
    circle: { // seen from the trail: round and round in front of her own front door
      update(E, dt) {
        const M = E.M, G = E.G, d = E.dist(M);
        E.circ += dt * 2.2; FLOOD.move(E, M, E.homeP.x + Math.cos(E.circ) * 9, E.homeP.y + Math.sin(E.circ) * 4, 30, dt);
        E.nagT -= dt;
        if (d < 150 && E.onScreen(M) && E.nagT < 0 && !E.talking) { E.nagT = 6; E.say(M, E.once('c1') ? ['No, no, no, no.'] : E.once('c2') ? ['Not the burrow. Not the burrow!'] : E.once('c3') ? ['Three springs. Three!'] : []); }
        if (d < 120 && E.flags.c1 && !E.talking && E.once('frog')) G.gossip(M, ["Water's up.", 'Has been since the big branch came down.'], { delay: 0.4 });
        if (d < 90 || FLOOD.atDoor(E)) E.go('ask');
      },
    },
    ask: {
      live: true,
      enter(E) { E.say(E.M, ['You! Big one!', "You're big.", 'I need big.', 'Follow me. Please. Now.'], { delay: 0.2 }); },
      update(E, dt) { const M = E.M; FLOOD.move(E, M, E.bank.x - 2, E.bank.y + 6, 26, dt); if (!M.mv) { M.pose = 'talk'; E.face(M, E.w.bear.x, E.w.bear.y, dt); } if (!E.talking) { E.leg = 0; E.go('lead'); } },
    },
    lead: { // along the bank to where the water ought to be getting out
      live: true,
      update(E, dt) {
        const M = E.M, b = E.w.bear, J = E.J, route = [[1296, 556], [1236, 558], [1196, 584], [J.x + 4, J.y - 12]], tk = [["Dug it myself. Three springs' work.", 'Dry as a bone. Till now.'], ['Then the big branch came down.', 'Right across the way out.'], ['Water comes in. Water cannot leave.', 'So it comes to my house instead.'], null];
        const d = E.dist(M);
        if (E.leg < route.length) {
          if (d < 84) { if (FLOOD.move(E, M, route[E.leg][0], route[E.leg][1], 40, dt)) { const l = tk[E.leg]; if (l && !E.talking) E.say(M, l); E.leg++; } E.nagT = 5; }
          else { M.pose = 'swim'; E.face(M, b.x, b.y, dt); E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 7; E.nag++; E.say(M, [['Come on!'], ['This way. This way!'], ['Big. Feet. Move.'], ['Now!']][Math.min(3, E.nag - 1)]); } }
        } else if (E.bearAt(J.x, J.y + 6, 56)) E.go('jam');
        else { M.pose = 'swim'; E.face(M, b.x, b.y, dt); E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 7; E.say(M, ['Here! Here!']); } }
      },
    },
    jam: { // three branches and the log they are holding: loosest first
      live: true,
      enter(E) { E.say(E.M, E.flags.seen ? ['The loose one first.'] : ['There. See it? All that, in my way out.', 'Tap a branch. She takes hold of it.', 'Then tap again to pull. You pull, I shout.'], { delay: 0.2 }); E.flags.seen = 1; },
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, M = E.M, J = E.J, c = E.cur, next = E.pc.find(p => !p.gone);
        FLOOD.move(E, M, J.x + 16, J.y - 11, 30, dt); if (!M.mv) { M.pose = E.talking ? 'talk' : 'swim'; E.face(M, c && E.mine ? J.x : b.x, c && E.mine ? J.y : b.y, dt); }
        const big = c && c.big && E.mine;
        FLOOD.cubs(E, !!big, [[J.x - 15, J.y + 15, J.x, J.y], [J.x + 22, J.y + 17, J.x + 8, J.y - 14]], ['heave', 'sit']);
        if (!c) { if (!E.talking && E.t > 9 && E.once('hintA')) G.gossip(E.J, ['The one that wobbles.', 'That is the loose one.'], { delay: 0.2 }); return; }
        const sx = J.x + c.hx * 1.12, sy = J.y + c.hy * 1.12 + 2, dd = Math.hypot(b.x - sx, (b.y - sy) / w.ysc), at = dd < 7 || (!b.moving && dd < 16), need = c.big ? 5 : 3;
        if (E.tugCd > 0) E.tugCd -= dt; if (E.tugT > 0) E.tugT -= dt; E.idleT = (E.idleT || 0) + dt;
        if (at) { // she has hold of it: every tap from here is a pull (the same as the brambles)
          if (!E.mine) { E.mine = true; b.lock = true; E.idleT = 0; if (E.once('hold') && !E.talking) E.say(M, ['She has it! Tap it! Pull!']); }
          b.go = false; b.pose = 'heave'; b.yawT = Math.atan2((J.y - b.y) / w.ysc, J.x - b.x);
          c.s += ((c.tug || 0) / need * 0.95 + (E.tugT > 0.3 ? 0.1 : 0) - c.s) * Math.min(1, dt * 9);
          if (E.idleT > 7 && !E.talking) { E.idleT = 0; E.say(M, [c.big ? 'Tap! Tap! All of you, pull!' : 'Tap the branch! Pull!']); }
          if (c !== next && (c.tug || 0) >= 1 && E.tugT <= 0.25) { // the wrong one: the whole pile groans and sits down harder
            c.s = 0; c.tug = 0; E.shake = 0.9; E.wrongs++; G.sfx('groan', { x: J.x, y: J.y }); if (G.fx) G.fx.splash(J.x, J.y - 4, 0.8); FLOOD.let(E); E.cur = null;
            E.say(M, E.wrongs === 1 ? ['Not that one!', 'The bright one! The one that wobbles!'] : E.wrongs === 2 ? ['No! It is pinned!', 'The bright ring. That one first.'] : ['The WOBBLY one!']);
            if (E.wrongs === 1) G.gossip(E.J, ['The gold ring. That one is loose.', 'Even I can see that.'], { delay: 3.4 });
          } else if ((c.tug || 0) >= need && E.tugT <= 0.2) { // out it comes
            c.gone = true; E.cur = null; FLOOD.let(E); E.idleT = 0; G.sfx('splash', { x: J.x, y: J.y, vol: c.big ? 1 : 0.6 }); if (G.fx) G.fx.splash(J.x + c.hx * 0.4, J.y + c.hy * 0.4, c.big ? 1.6 : 0.9);
            const left = E.pc.filter(p => !p.gone).length;
            if (left === 3) E.say(M, ['Yes! That one!']); else if (left === 2) E.say(M, ['Two. Go on, go on!']); else if (left === 1) E.say(M, ['Now the big one.', 'All of you! Pull!']);
            else { E.flood = 3.3; E.flow = true; FLOOD.cubs(E, false); E.say(M, ["It's going! It's GOING!", 'Ha! Look at it run!'], { delay: 0.3 }); E.after(4.2, () => E.go('kits')); }
          }
        }
      },
    },
    kits: { // the ferry: all three on her back at once, and back to the bank together
      live: true,
      enter(E) { E.say(E.M, ['My little ones!', 'The old log. Out there.', "They can't swim it. Not yet.", 'Tap the log. She will swim out, and they will all climb on.'], { delay: 0.2 }); E.landed = 0; },
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, M = E.M, L = E.log, K = E.kits, c0 = w.cubs[0];
        // she keeps alongside whoever is carrying
        const wetB = w.kindAt(b.x, b.y) === 2;
        if (wetB) FLOOD.move(E, M, b.x + 15, b.y + 5, 44, dt); else FLOOD.move(E, M, E.bank.x - 4, E.bank.y + 7, 34, dt);
        if (!M.mv) { M.pose = w.kindAt(M.x, M.y) === 2 ? 'swim' : 'talk'; E.face(M, b.x, b.y, dt); }
        const riders = K.filter(k => k.at === 'bear'), onLog = K.filter(k => k.at === 'log'), atLog = E.bearAt(L.x, L.y + 3, 21) && !b.moving, atBank = E.bearAt(E.bank.x, E.bank.y + 6, 24);
        E.hopT -= dt;
        if (atLog && E.hopT < 0 && onLog.length && !riders.length) { // all three scramble on together, one after another
          onLog.forEach((k, n) => E.after(n * 0.28, () => { if (k.at !== 'log' || E.state !== 'kits') return; k.at = 'bear'; G.sfx('peep', { x: k.x, y: k.y }); if (G.fx) G.fx.ripple(L.x, L.y, 0.6); E.say(k, [['Big.'], ['Wet.'], ['Up!']][n] || ['Up!']); }));
          { const Lf = G.life; if (Lf && Lf.bub) for (let i = Lf.bub.length - 1; i >= 0; i--) if (Lf.bub[i].e === M && Lf.bub[i].start > w.t + 0.05) Lf.bub.splice(i, 1); E.talk = 0; } // she was still explaining: no need now
          E.hopT = 1.4; if (E.once('hold2')) E.say(M, ['All three! Hold on to her! Claws in!', 'Now back to the bank. The ring!'], { delay: 1.2 });
        }
        if (atBank && riders.length && E.hopT < 0) { // and off they all get, and she counts
          riders.forEach((k, n) => E.after(n * 0.3, () => { if (k.at !== 'bear') return; const i = E.landed++; k.at = 'hop'; k.u = 0; k.fx = k.x; k.fy = k.y; k.z0 = k.z; k.gx = E.bank.x - 8 + i * 7; k.gy = E.bank.y - 3 - (i & 1) * 2; G.sfx('peep', { x: k.x, y: k.y }); }));
          E.hopT = 1.6;
        }
        if (E.landed >= 3 && K.every(k => k.at === 'home') && E.once('count')) { E.say(M, ['One. Two. ... Two.', "Where's— there. Three.", 'Three. Oh, thank the mud.'], { delay: 0.3 }); E.after(7.4, () => E.go('reward')); }
      },
    },
    reward: {
      live: true,
      enter(E) { E.say(E.M, ['Wait. Wait there.', "Don't go."], { delay: 0.2 }); E.step = 0; E.digT = 0; },
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, M = E.M, S = E.store;
        if (E.step === 0) { if (!E.talking) { M.hidden = true; if (G.fx) G.fx.splash(M.x, M.y, 0.5); G.sfx('plop', { x: M.x, y: M.y }); E.step = 1; E.t = 0; } else { M.pose = 'talk'; E.face(M, b.x, b.y, dt); } }
        else if (E.step === 1) { if (E.t > 1.6) { M.hidden = false; M.x = S.x - 12; M.y = S.y + 1; M.pose = 'talk'; M.sh = 5; E.step = 2; E.t = 0; E.spark = true; if (G.fx) G.fx.dust(M.x, M.y, 4); E.say(M, ['Here. Dig here.', 'The good ones. I was saving them.', "I'm not saving them."], { delay: 0.2 }); } }
        else if (E.step === 2) {
          M.pose = E.talking ? 'talk' : 'beg'; E.face(M, b.x, b.y, dt);
          if (!E.talking && E.t > 16 && E.once('digNag')) E.say(M, ['Dig! There! Under your nose!']);
          const at = E.bearAt(S.x - 1, S.y + 7, 8) || (!b.moving && E.bearAt(S.x - 1, S.y + 7, 15));
          if (E.want && at && !b.lock) { E.mine = true; b.lock = true; b.go = false; b.pose = 'dig'; b.yawT = Math.atan2((S.y - b.y) / w.ysc, S.x - b.x); E.step = 3; E.t = 0; E.digT = 0; }
        } else if (E.step === 3) {
          E.digT -= dt; if (E.digT < 0) { E.digT = 0.45; G.sfx('dig', { x: S.x, y: S.y }); if (G.fx) G.fx.burst(S.x, S.y - 2, 'dirt', 6, 5); }
          if (E.t > 2.3) { // up they come: fat white roots, and everyone eats
            E.roots = 1; E.spark = false; E.step = 4; E.t = 0; b.pose = 'eat'; G.sfx('munch', { x: S.x, y: S.y });
            if (G.needs) { G.needs.feed('bramble', 0.6); G.needs.feed('moss', 0.6); G.needs.feed('mother', 0.6); }
            E.G.note('muskrat', 'The flood at the pond'); try { localStorage.setItem('bear-deeds', 'muskrat'); } catch (e) { /* fine */ } E.go('lore');
          }
        }
      },
    },
    lore: { // slower now. Where the water comes from, who lived in that den, and the one instruction
      live: true,
      enter(E) {
        E.t0 = E.say(E.M, ['Sweet, aren\'t they? Cattail. Best in the pond.', 2.2,
          'All this water comes down from the lake.', 'Every drop.', "I've never seen it. My mother's mother did.", 2.4,
          "There's always been a bear in that den.", 'Big. Slow. Kind about the eyes.', "You've the same eyes.", 2.4,
          'Everyone goes up when the thaw comes.', "You're late. But the water still runs the same way.", 2,
          'So. Follow the stream. Do not leave it.', 'The forest is big, and it all looks the same.', 'The water knows the way.', 'Lose it? Stop. Listen. It is never quiet.'], { delay: 1.2 });
        E.eatT = 0;
      },
      update(E, dt) {
        const G = E.G, w = E.w, b = w.bear, M = E.M, S = E.store;
        M.pose = E.talking ? 'talk' : 'beg'; E.face(M, b.x, b.y, dt); E.eatT += dt;
        FLOOD.cubs(E, E.eatT < 9, [[S.x - 9, S.y + 9, S.x, S.y], [S.x + 10, S.y + 8, S.x, S.y]], ['eat', 'eat']);
        if (E.mine && E.eatT > 3.2) FLOOD.let(E);
        if (E.eatT > 3 && E.eatT < 3.2) G.sfx('munch', { x: S.x, y: S.y });
        if (!E.talking && E.once('bye')) { E.say(E.kits[1], ['Bye, big!'], { delay: 0.3 }); E.say(E.kits[0], ['Bye, small bigs!'], { delay: 1.5 }); E.say(M, ['Up the stream. Go on. Go!'], { delay: 3.2 }); E.after(5.5, () => { FLOOD.cubs(E, false); FLOOD.let(E); E.done = true; E.go('after'); }); }
      },
    },
    after: {},
  },
  tap(E, wx, wy) {
    const w = E.w, b = w.bear;
    if (E.gone || E.done) return false;
    if (E.state === 'jam') {
      const J = E.J; if (Math.hypot(wx - J.x, (wy - (J.y + 5)) / w.ysc) > 44 || wy < J.y - 14) return false;
      let best = null, bd = 1e9; for (const p of E.pc) { if (p.gone) continue; if (p.big && E.pc.some(q => !q.gone && !q.big && Math.hypot(wx - (J.x + q.hx), wy - (J.y + q.hy)) < 9)) continue; const d = p.big ? Math.hypot((wx - J.x) * 0.5, wy - (J.y + 2)) + 3 : Math.hypot(wx - (J.x + p.hx * 0.7), wy - (J.y + p.hy * 0.7)); if (d < bd) { bd = d; best = p; } }
      if (!best) return false;
      if (b.lock && !E.mine) return true;
      if (E.cur && E.mine) { // holding one already: any tap on the pile pulls it
        const c = E.cur, need = c.big ? 5 : 3; if (E.tugCd > 0 || (c.tug || 0) >= need) return true;
        c.tug = (c.tug || 0) + 1; E.tugT = 0.5; E.tugCd = 0.28; E.idleT = 0; E.G.sfx('rustle', { x: J.x, y: J.y, vol: 0.8 }); if (E.G.fx) E.G.fx.burst(J.x + c.hx * 0.5, J.y + c.hy * 0.5, 'water', 5, 4);
        return true;
      }
      if (E.cur && E.cur !== best) { E.cur.s = 0; E.cur.tug = 0; }
      E.cur = best; best.tug = 0; E.idleT = 0;
      b.tx = J.x + best.hx * 1.12; b.ty = J.y + best.hy * 1.12 + 2; b.go = true;
      return true;
    }
    if (E.state === 'kits') { // the log to pick them up, the bank to set them down: a tap on either sends her there
      const L = E.log, B = E.bank, riding = E.kits.some(k => k.at === 'bear');
      if (!riding && Math.hypot(wx - L.x, (wy - L.y) / w.ysc) < 30 && !b.lock) { b.tx = L.x - 2; b.ty = L.y + 5; b.go = true; return true; }
      if (riding && Math.hypot(wx - B.x, (wy - (B.y + 4)) / w.ysc) < 30 && !b.lock) { b.tx = B.x; b.ty = B.y + 6; b.go = true; return true; }
      return false; }
    if (E.state === 'reward' && E.step === 2) { const S = E.store; if (Math.hypot(wx - S.x, (wy - (S.y - 3)) / w.ysc) < 22 && !b.lock) { E.want = true; b.tx = S.x - 1; b.ty = S.y + 7; b.go = true; return true; } }
    return false;
  },
  things(E, out) { out.push(E.holeD, E.storeD); if (!E.pc.every(p => p.gone && p.drop >= 1)) out.push(E.jamD); out.push(E.logD); },
  overlay(E, ctx, view) {
    const t = E.w.t, ring = (x, y, r, col, a, n = 24) => { const [sx, sy] = view.fine(x, y); ctx.fillStyle = col; for (let i = 0; i < n; i++) { const an = i / n * TAU + t * 0.8; ctx.globalAlpha = a; ctx.fillRect(Math.round(sx + Math.cos(an) * r), Math.round(sy + Math.sin(an) * r * 0.6), 2, 1); } ctx.globalAlpha = 1; return [sx, sy]; };
    if (E.state === 'jam' && !E.gone) { // every piece left has a ring on its handle; the loose one's is gold and beating
      const J = E.J, next = E.pc.find(p => !p.gone), brLeft = E.pc.some(p => !p.gone && !p.big);
      for (const p of E.pc) { if (p.gone || (p.big && brLeft)) continue; const isN = p === next, cur = p === E.cur, [sx, sy] = ring(J.x + p.hx * 0.95, J.y + p.hy * 0.95 - 2, (isN ? 8 : 6) + (isN ? Math.sin(t * 6) * 1.5 : 0), isN ? '#ffe070' : '#ffffff', isN || cur ? 0.95 : 0.5);
        if (cur) { const need = p.big ? 5 : 3; for (let k = 0; k < need; k++) { ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - need * 2.5 + k * 5, Math.round(sy) - 15, 4, 4); ctx.fillStyle = k < (p.tug || 0) ? '#fff2a0' : '#6a5a40'; ctx.fillRect(Math.round(sx) - need * 2.5 + 1 + k * 5, Math.round(sy) - 14, 2, 2); } } }
    }
    if (E.state === 'kits' && !E.gone) { // where to stop: beside the log to pick up, at the bank to set down
      const riding = E.kits.some(k => k.at === 'bear'), onLog = E.kits.filter(k => k.at === 'log');
      if (riding) ring(E.bank.x, E.bank.y + 6, 10 + Math.sin(t * 5) * 1.5, '#ffe070', 0.9);
      else if (onLog.length) ring(E.log.x, E.log.y + 1, 15 + Math.sin(t * 5) * 1.5, '#ffe070', 0.95, 30); // the whole log is the target
    }
    if (E.spark) { const [sx, sy] = view.fine(E.store.x, E.store.y - 4); ctx.fillStyle = '#fff6a8'; for (let i = 0; i < 7; i++) { const a = t * 1.4 + i * 0.9, r = 9 + (i % 3) * 3; ctx.globalAlpha = 0.4 + 0.6 * Math.max(0, Math.sin(t * 5 + i * 2)); ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.5 - 2), 1, 1); if (i % 2) ctx.fillRect(Math.round(sx + Math.cos(a) * r) - 1, Math.round(sy + Math.sin(a) * r * 0.5 - 2), 3, 1); } ctx.globalAlpha = 1; }
  },
};

// the jam: a log across the mouth of the stream, three branches lying over it, and the pond backing up white behind
function drawJam(ctx, sx, sy) {
  const E = this.E, t = E.w.t, b = E.w.bear, J = E.J, sh = E.shake > 0 ? Math.round(Math.sin(t * 50) * 1.5) : 0, next = E.pc.find(p => !p.gone);
  sy -= 3;
  if (!E.flow) { // foam piling up on the pond side
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 44; i++) { const a = i * 2.4, r = 5 + (i % 6) * 3.6, x = Math.round(sx + 2 + Math.cos(a) * r * 1.6 + Math.sin(t * 2 + i) * 1.2), y = Math.round(sy - 9 - Math.abs(Math.sin(a)) * r * 0.5 + Math.cos(t * 1.6 + i)); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 3 + i * 1.7); ctx.fillRect(x, y, i % 3 ? 2 : 3, 1); }
    ctx.globalAlpha = 1;
  }
  for (let i = E.pc.length - 1; i >= 0; i--) { // the log first, so the branches lie over it
    const p = E.pc[i]; if (p.gone && p.drop >= 1) continue;
    const pl = Math.hypot(b.x - J.x, b.y - J.y) || 1, px = (b.x - J.x) / pl, py = (b.y - J.y) / pl, wob = p === next && !p.gone && !E.mine ? Math.round(Math.sin(t * 9) * 1.2) : 0;
    const ox = Math.round(px * p.s * 6 - p.drop * 46) + sh + (p.s > 0.3 ? Math.round(Math.sin(t * 40) * p.s) : 0), oy = Math.round(py * p.s * 3 + p.drop * 22);
    ctx.globalAlpha = 1 - p.drop;
    if (p.big) {
      for (let x = -22; x <= 22; x++) for (let y = -4; y <= 3; y++) { if (Math.abs(x) >= 21 && (y === -4 || y === 3)) continue; ctx.fillStyle = y === -4 ? '#a47a48' : y < 0 ? (((x + 40) >> 2) & 1 ? '#74502c' : '#644424') : y === 3 ? '#20140c' : '#4a2e1a'; ctx.fillRect(sx + x + ox, sy + y + oy + (x > 0 ? 1 : 0), 1, 1); }
      ctx.fillStyle = '#d8b080'; ctx.fillRect(sx - 22 + ox, sy - 3 + oy, 2, 5); ctx.fillStyle = '#8a6238'; ctx.fillRect(sx - 22 + ox, sy - 1 + oy, 1, 2); ctx.fillStyle = '#3f8a34'; ctx.fillRect(sx - 8 + ox, sy - 5 + oy, 4, 1); ctx.fillRect(sx + 9 + ox, sy - 4 + oy, 3, 1); ctx.fillStyle = '#1a100a'; ctx.fillRect(sx - 23 + ox, sy + 4 + oy, 46, 1);
    } else {
      for (let k = 0; k <= 12; k++) { const u = k / 12, X = Math.round(sx + p.hx * (0.05 + u * 1.05)) + ox + (u > 0.5 ? wob : 0), Y = Math.round(sy + p.hy * (0.05 + u * 1.05) - 3 + u * 3) + oy; ctx.fillStyle = '#1a100a'; ctx.fillRect(X - 1, Y - 1, 4, 4); ctx.fillStyle = k % 3 ? '#8a5a30' : '#6a4424'; ctx.fillRect(X, Y, 2, 2); ctx.fillStyle = '#b07e48'; ctx.fillRect(X, Y, 2, 1); if (k === 3 || k === 6 || k === 10) { ctx.fillStyle = '#4a2e18'; ctx.fillRect(X + (p.hx > 0 ? -2 : 3), Y - 3, 1, 3); ctx.fillStyle = '#6cbc44'; ctx.fillRect(X + (p.hx > 0 ? -4 : 3), Y - 4, 3, 2); } }
    }
  }
  ctx.globalAlpha = 1;
}
// the old log the kits are sitting on, turning slowly out in the pond
function drawRaft(ctx, sx, sy) {
  const t = this.E.w.t, bob = Math.round(Math.sin(t * 1.7) * 0.6);
  for (let x = -13; x <= 13; x++) for (let y = -2; y <= 2; y++) { if (Math.abs(x) === 13 && Math.abs(y) === 2) continue; ctx.fillStyle = y === -2 ? '#9a7044' : y < 1 ? (((x + 30) >> 2) & 1 ? '#74502c' : '#664424') : '#3a2414'; ctx.fillRect(sx + x, sy + y + bob, 1, 1); }
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.6; for (let x = -12; x <= 12; x += 3) if (Math.sin(t * 2 + x) > 0) ctx.fillRect(sx + x, sy + 3 + bob, 2, 1); ctx.globalAlpha = 1;
}
// her front door in the bank: awash until the jam goes
function drawBurrow(ctx, sx, sy) {
  const E = this.E, t = E.w.t; sy += 2;
  for (let j = -3; j <= 1; j++) { const hw = Math.round(5 * Math.sqrt(1 - ((j + 1) / 3.2) ** 2)); ctx.fillStyle = '#4a2e1a'; ctx.fillRect(sx - hw - 1, sy + j, hw * 2 + 2, 1); ctx.fillStyle = '#140c08'; ctx.fillRect(sx - hw, sy + j, hw * 2, 1); }
  if (!E.flow) { ctx.fillStyle = '#52a8e4'; ctx.fillRect(sx - 4, sy, 8, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 3 + Math.round(Math.sin(t * 3) * 2), sy, 3, 1); }
  else { ctx.fillStyle = '#c8a458'; ctx.fillRect(sx - 3, sy + 1, 2, 1); ctx.fillRect(sx + 1, sy, 2, 1); }
}
// the winter store: a hump in the bank with last year's cattails over it; dug, it shows its roots
function drawStore(ctx, sx, sy) {
  const E = this.E;
  for (let j = -4; j <= 0; j++) { const hw = Math.round(7 * Math.sqrt(1 - (j / 4.6) ** 2)); ctx.fillStyle = j === -4 ? '#8a6238' : E.roots ? '#3a2416' : '#6a4a2a'; ctx.fillRect(sx - hw, sy + j, hw * 2, 1); }
  for (const [x, h] of [[-5, 9], [-1, 12], [4, 10]]) { ctx.fillStyle = '#b89a4a'; ctx.fillRect(sx + x, sy - 4 - h, 1, h); ctx.fillStyle = '#5a3a20'; ctx.fillRect(sx + x - (x < 0 ? 0 : 1), sy - 4 - h, 2, 4); }
  if (E.roots) { ctx.fillStyle = '#fff4dc'; for (const [x, y] of [[-6, 1], [-2, 2], [3, 1], [6, 2], [0, 0]]) { ctx.fillRect(sx + x, sy + y, 3, 1); ctx.fillRect(sx + x + 1, sy + y + 1, 2, 1); } ctx.fillStyle = '#e8c890'; ctx.fillRect(sx - 4, sy + 1, 1, 1); ctx.fillRect(sx + 4, sy + 2, 1, 1); }
}

// ================================================================================================
class Events {
  constructor(G) {
    this.G = G; this.w = G.world; this.C = {}; this.vis = []; this.list = []; this.hungryT = 9;
    const sp = G.spots || {}, den = this.den = G.area === 'den-meadow'; // the three below are day one's; other areas add their own with add()
    this.by = {};
    if (den && sp.badger) this.add(BADGER);
    if (den && sp.thicket && sp.doe) this.add(FAWN);
    if (den && sp.muskrat) this.add(FLOOD);
  }
  // register an encounter (a definition as described at the top of this file): G.events.add(def) -> the live Encounter
  add(def) { const E = new Encounter(this, def); this.list.push(E); this.by[E.id] = E; return E; }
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
      if (this.den && !this.said && this.ctlT > 100 && !this.busy && hungry && !fed && !(bg && (bg.flags.told || (bg.state !== 'sun' && bg.state !== 'nap'))) && !this.list.some(E => E.talking) && !(dk && (dk.state === 'cross' || dk.state === 'count'))) {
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
  // while someone is in the middle of something with the family, a tap that lands on a camp spot is a step, not bedtime
  const camps = (G.spots && G.spots.camps) || [], w = G.world;
  const tap = (wx, wy) => { if (S.tap0(wx, wy)) return true; if (!G.intro && S.busy && !w.bear.lock && camps.some(c => Math.hypot(wx - c.x, (wy - c.y) / w.ysc) < 34)) { w.bear.tx = wx; w.bear.ty = wy; w.bear.go = true; return true; } return false; };
  S.tap0 = S.tap.bind(S); S.tap = null; G.world.ext.unshift({ tap });
}
