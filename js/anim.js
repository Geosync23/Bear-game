// How the bears carry themselves. The world moves the mother; this decides what she and the
// cubs look like while they do it (which pose, which frame, how deep in the water), gives the
// mother her idle habits, and runs the cubs: following, hesitating at water, playing, piling in.
// It works with or without the game layer (G = world.game may be missing in the style demos).
import { clamp, makeCanvas } from './util.js';

const TAU = Math.PI * 2;
const MOOD0 = { lag: 0, sit: false, close: false };
// cycles per second for looping poses, and seconds for the ones that play once
const RATE = { idle: 0.3, sit: 0.3, stand: 0.3, lie: 0.25, sleep: 0.17, curl: 0.17, eat: 1.1, nose: 0.8, dig: 2.3, heave: 1.1, rub: 0.83, shake: 3.4, reach: 0.8, snap: 1.7, scratch: 1.6,
  cower: 2, swim: 1.2, chaseL: 2.6, chaseR: 2.6, wrestleA: 1.8, wrestleB: 1.8, nuzzL: 0.9, nuzzR: 0.9, droop: 0.35, peer: 0.5, dizzy: 1.2, shut: 0.3 };
const ONCE = { swipe: 0.45, stretch: 1.5, pounce: 1.15, leap: 0.42, tumbleL: 0.75, tumbleR: 0.75, sneeze: 1.05, slip: 0.7, sniff: 1.8, lookL: 2, lookR: 2, yawn: 1.9, flies: 0.9, shift: 1.3 };
const NOMIX = { walk: 1, run: 1, swim: 1, shake: 1, chaseL: 1, chaseR: 1, wrestleA: 1, wrestleB: 1, swipe: 1, pounce: 1, leap: 1, tumbleL: 1, tumbleR: 1, slip: 1, sneeze: 1 };
const baseOf = n => { const i = n.indexOf('+'); return i > 0 ? n.slice(0, i) : n; };
const modOf = n => { const i = n.indexOf('+'); return i > 0 ? n.slice(i + 1) : null; };
const rateOf = n => { const m = modOf(n); return (m && RATE[m]) || RATE[baseOf(n)] || 0.3; };

// ---------- what is on screen: a pose, a phase, and a short blend from the pose before
function show(e, name, dt, u) {
  if (name !== e.vp) {
    const from = e.vp;
    e.mixA = from && !NOMIX[baseOf(from)] && !NOMIX[baseOf(name)] && baseOf(from) !== baseOf(name) ? baseOf(from) : null;
    e.mixT = e.mixA ? 0 : 1; e.vp = name; e.vu = 0;
  } else if (u === undefined) e.vu = (e.vu + dt * rateOf(name)) % 1;
  if (u !== undefined) e.vu = u < 0 ? 0 : u > 0.999 ? 0.999 : u;
  if (e.mixT < 1) e.mixT += dt / 0.3;
}

// ---------- water: wading, swimming, the splash going in and the drip coming out
function water(W, e, dt, fx, size, R) {
  const wet = W.kindAt(e.x, e.y) === 2, depth = wet ? W.waterAt(e.x, e.y) : 0, deep = size > 0.8 ? 14 : 5.5;
  e.wet = wet; e.swim = wet && depth > deep;
  const sink = !wet ? 0 : e.swim ? (size > 0.8 ? 10 : 6) : (size > 0.8 ? 3 : 2) + clamp((depth - 2) / (deep - 2)) * (size > 0.8 ? 3 : 1.5);
  e.sink = (e.sink || 0) + (sink - (e.sink || 0)) * Math.min(1, dt * 9);
  if (wet) {
    if (!e.wasWet) { e.wetT = 0; if (fx && !e.quiet) fx.splash(e.x + Math.cos(e.yaw) * 5 * size, e.y + Math.sin(e.yaw) * 5 * size * W.ysc, size * (e.run ? 1.2 : 0.9)); else if (!fx) W.ripples.push({ x: e.x, y: e.y + 1, t: 0, g: 1 }); }
    e.wetT += dt; e.damp = Math.min(1, (e.damp || 0) + dt * (e.swim ? 2 : 0.7));
    if (e.wetT > 0.9 || e.swim) e.shakeDue = true;
    e.wk = (e.wk || 0) - dt;
    if (e.wk < 0) {
      if (e.moving) { e.wk = e.swim ? 0.085 : 0.11; if (fx) fx.wake(e.x, e.y, e.yaw, size); else if (R() < 0.4) W.ripples.push({ x: e.x, y: e.y + 1, t: 0, g: 1 }); }
      else { e.wk = 0.7 + R() * 0.8; if (fx) fx.ripple(e.x, e.y + 1, size * 0.9); else W.ripples.push({ x: e.x, y: e.y + 1, t: 0, g: 1 }); }
    }
  } else {
    if (e.wasWet && fx) { fx.ripple(e.x - Math.cos(e.yaw) * 4, e.y - Math.sin(e.yaw) * 4 * W.ysc, size * 0.7); fx.burst(e.x, e.y, 'water', Math.round(3 + 4 * size), 3); }
    e.damp = Math.max(0, (e.damp || 0) - dt / 12);
    if (e.damp < 0.25) e.shakeDue = false;
    if (fx && e.damp > 0.45 && e.moving && R() < dt * 6 * size) fx.drip(e.x, e.y, 3 + 5 * size);
  }
  e.wasWet = wet;
}

// footfalls: dust on the trail, prints in the mud, flecks of grass and the odd petal at a run
function steps(W, e, fx, size, R) {
  if (!fx || !e.moving || e.wet) return;
  const st = (e.ph * 2) | 0;
  if (st === e.lastSt) return;
  e.lastSt = st;
  const hx = Math.cos(e.yaw), hy = Math.sin(e.yaw), bx = e.x - hx * 6 * size, by = e.y - hy * 6 * size * W.ysc, kd = W.kindAt(bx, by);
  if (kd === 1) { if (W.waterAt(bx, by) > -7) fx.track(bx + (st ? 2 : -2) * hy, by, e.yaw, size); else if (e.run || R() < 0.45) fx.dust(bx, by, e.run ? 3 : 1); }
  else if (e.run && R() < 0.8) fx.burst(bx, by, R() < 0.22 ? 'petal' : 'leaf', size > 0.8 ? 2 : 1, 1);
}

// ---------- the mother
const FID = {
  idle: [['sniff', 3], ['look', 3], ['shift', 2], ['flies', 2], ['yawn', 1]],
  sit: [['scratch', 2], ['look', 3], ['yawn', 2], ['sniff', 2]],
  lie: [['look', 3], ['yawn', 2]],
  stand: [['look', 3], ['sniff', 3]],
};
function pick(list, R) { let t = 0; for (const o of list) t += o[1]; let r = R() * t; for (const o of list) { r -= o[1]; if (r <= 0) return o[0]; } return list[0][0]; }
const sideOf = (b, o, ysc) => (Math.cos(b.yaw) * (o.y - b.y) / ysc - Math.sin(b.yaw) * (o.x - b.x)) >= 0 ? 'L' : 'R';

export function stepBear(W, dt) {
  const b = W.bear, G = W.game, fx = G && G.fx, R = W.R, ysc = W.ysc;
  if (b.vp === undefined) { b.vp = 'idle'; b.vu = 0; b.mixT = 1; b.fidT = 1.4; b.damp = 0; b.sink = 0; }
  water(W, b, dt, fx, 1, R); steps(W, b, fx, 1, R);
  if (fx && b.wet && b.run && b.moving && !b.swim) { const st = (b.ph * 2) | 0; if (st !== b.spSt) { b.spSt = st; fx.spray(b.x, b.y, b.yaw, 1); } }
  // easing toward a facing someone asked for, so she turns and does not snap
  if (b.moving) b.yawT = null;
  else if (b.yawT != null) { let da = b.yawT - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); b.yaw += clamp(da, -dt * 7, dt * 7); if (Math.abs(da) < 0.03) b.yawT = null; }
  b.poseT = b.pose === b.lastPose ? (b.poseT || 0) + dt : 0; b.lastPose = b.pose;

  if (b.moving) { b.act = null; b.fid = null; b.fidT = 1.2 + R() * 1.4; b.nuzz = null; show(b, b.swim ? 'swim' : 'walk', dt, b.swim ? b.ph : undefined); return; }
  // out of the water and standing still at last: shake it off
  if (!b.wet && b.shakeDue && !b.pose && !b.act && b.idle > 0.12) { b.act = { k: 'shake', t: 0, dur: 0.9, n: 0 }; b.shakeDue = false; if (G) G.sfx('shake', { x: b.x, y: b.y }); }
  if (b.act) {
    const a = b.act; a.t += dt;
    if (a.k === 'shake') { if (fx && a.t > 0.08 + a.n * 0.3 && a.n < 3) { a.n++; fx.burst(b.x, b.y, 'water', 16, 8); } b.damp *= 1 - dt * 2.2; show(b, 'shake', dt); }
    if (a.t > a.dur) b.act = null;
    return;
  }
  if (b.swim) { show(b, 'swim', dt * 0.5); return; }
  let base = b.pose || 'idle';
  if (ONCE[base]) { show(b, base, dt, b.poseT / ONCE[base]); return; }
  if (base === 'lie' && G && G.day && G.day.phase === 'night' && G.day.nt > 5) {
    show(b, 'sleep', dt); b.zz = (b.zz || 0) - dt; if (fx && b.zz < 0) { b.zz = 2.6; fx.zzz(b.x + Math.cos(b.yaw) * 10, b.y, 9); }
    return;
  }
  if (b.nuzz && base === 'idle') { b.nuzz.t += dt; if (b.nuzz.t > 1.7) b.nuzz = null; else { show(b, 'nuzz' + b.nuzz.side, dt); return; } }
  // idle habits: a sniff of the air, a look back at the cubs, an ear scratched, a yawn
  const list = FID[base];
  if (!list) { b.fid = null; show(b, base, dt); return; }
  if (b.fid && b.fid.base !== base) b.fid = null;
  if (!b.fid) {
    b.fidT -= dt;
    if (b.fidT <= 0) {
      let k = pick(list, R); b.fidT = 1.6 + R() * 3;
      if (k === 'look') k = 'look' + sideOf(b, W.cubs[(R() * 2) | 0], ysc);
      b.fid = { base, k, t: 0, dur: k === 'scratch' ? 2.2 : ONCE[k] || 1.5 };
      if (G && k === 'yawn') G.sfx('yawn', { x: b.x, y: b.y });
      if (fx && k === 'sniff') fx.puff(b.x + Math.cos(b.yaw) * 15, b.y + Math.sin(b.yaw) * 15 * ysc, base === 'stand' ? 30 : base === 'sit' ? 19 : 13);
    }
  }
  if (b.fid) {
    const f = b.fid; f.t += dt;
    if (f.k === 'scratch') show(b, 'scratch', dt); else show(b, base + '+' + f.k, dt, f.t / f.dur);
    if (f.t >= f.dur) b.fid = null;
  } else show(b, base, dt);
}

// ---------- the cubs
// Bramble runs at things; Moss watches them first.
const PERS = [
  { hes: 0.35, gap: 2.4, w: { pounce: 3, chase: 2, wrestle: 3, tumble: 2, snap: 2.5, splash: 3, boop: 1, scratch: 1, noseg: 1, wander: 1.5, sneeze: 0.4, watch: 0.2 } },
  { hes: 1.9, gap: 3.4, w: { noseg: 3, watch: 3, sneeze: 2.5, scratch: 2, boop: 2, wander: 2, tumble: 0.7, pounce: 0.6, chase: 0.5, wrestle: 0.4, snap: 0.3, splash: 0 } },
];
const HOLD = { jump: 1, shake: 1 }; // acts a call does not interrupt
const dist = (W, ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) / W.ysc);
// what a landing kicks up depends on what it lands on
const kick = (W, fx, x, y, n) => { if (!fx) return; if (W.kindAt(x, y) === 1) fx.dust(x, y, n); else fx.burst(x, y, 'leaf', n, 1); };
const face = (c, x, y, W, dt, k = 12) => { let da = Math.atan2((y - c.y) / W.ysc, x - c.x) - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * k, dt * k); };

// walk toward a point; returns the distance left. Stops at the water's edge unless committed.
function go(W, c, tx, ty, sp, dt, P, fx) {
  const ysc = W.ysc, ex = tx - c.x, ey = (ty - c.y) / ysc, ed = Math.hypot(ex, ey);
  if (ed < 1.5) return ed;
  if (c.wet) sp *= c.swim ? 0.55 : 0.7;
  const st = Math.min(ed, sp * dt), nx = c.x + ex / ed * st, ny = c.y + ey / ed * st * ysc;
  let nx2 = nx, ny2 = ny;
  if (W.inside(nx, ny) < -3) { // the straight line leaves the ground (a thicket, a corner of the meadow): go along it instead of standing there
    if (W.inside(nx, c.y) >= -3 && Math.abs(ex) > 1) ny2 = c.y; else if (W.inside(c.x, ny) >= -3 && Math.abs(ey) > 1) nx2 = c.x; else return 0;
  }
  if (!c.wet && W.kindAt(nx, ny) === 2 && !c.commit) { // the bank: look first, then jump
    if ((c.lead && c.leadBy !== 'curio') || c.called > 0) c.commit = true; // called across water: no dithering on the bank (a call used to cancel the look, which started the look again, for as long as the call lasted)
    else {
      const jx = c.x + ex / ed * 13, jy = c.y + ey / ed * 13 * ysc;
      c.a = { k: 'edge', t: 0, dur: P.hes * (0.7 + W.R() * 0.6), jx: W.kindAt(jx, jy) === 2 ? jx : nx, jy: W.kindAt(jx, jy) === 2 ? jy : ny };
      return ed;
    }
  }
  c.x = nx2; c.y = ny2; face(c, tx, ty, W, dt, 11);
  c.ph = (c.ph + dt * sp / 13) % 1; c.moving = true; c.run = sp > 54; c.spd = sp;
  return ed;
}
function nearFly(W, c, r) { let best = null, m = r; for (const f of W.flies) { if (f.hold) continue; const d = dist(W, f.x, f.y, c.x, c.y); if (d < m) { m = d; best = f; } } return best; }
function waterNear(W, b, R) { for (let i = 0; i < 10; i++) { const a = R() * TAU, l = 24 + R() * 50, x = b.x + Math.cos(a) * l, y = b.y + Math.sin(a) * l * W.ysc; if (W.kindAt(x, y) === 2 && W.waterAt(x, y) > 3) return [x, y]; } return null; }
function smallThing(W, c) { // something little and alive worth a long look
  let best = null, m = 95; const L = W.game && W.game.life;
  if (L && L.ents) for (const e of L.ents) { if (e.hidden || e.kind === 'duckling') continue; const d = dist(W, e.x, e.y, c.x, c.y); if (d > 20 && d < m) { m = d; best = e; } }
  if (!best) for (const e of W.critters) { if (e.kind !== 'rabbit') continue; const d = dist(W, e.x, e.y, c.x, c.y); if (d > 20 && d < m) { m = d; best = e; } }
  return best || nearFly(W, c, 70);
}
function endAct(W, c) {
  const a = c.a; c.a = null; c.z = 0;
  if (!a) return;
  if (a.f && a.f.hold) a.f.hold = null;
  if (a.k === 'wrestle' && a.S.pair) for (const q of a.S.pair) if (q !== c && q.a && q.a.S === a.S) { q.a = null; q.z = 0; q.playT = 1.5; }
  c.playT = (c.P ? c.P.gap : 3) * (0.5 + W.R());
}
function startPlay(W, c, i, P, b, G, fx) {
  const R = W.R, o = W.cubs[1 - i], w = P.w, opts = [], fly = nearFly(W, c, 60);
  const add = (k, v) => { if (v > 0) opts.push([k, v]); };
  add('pounce', w.pounce); add('chase', w.chase); add('tumble', w.tumble); add('scratch', w.scratch); add('noseg', w.noseg); add('wander', w.wander); add('boop', b.pose === 'lie' ? 0 : w.boop);
  if (o && !o.lead && !(o.a && HOLD[o.a.k]) && !o.wet && !c.wet) add('wrestle', w.wrestle);
  if (fly) { add('sneeze', w.sneeze); add('snap', w.snap); }
  if (!c.wet && w.splash) add('splash', w.splash * 0.7);
  add('watch', w.watch);
  const k = pick(opts, R), a = R() * TAU, hx = Math.cos(b.yaw), hy = Math.sin(b.yaw);
  if (k === 'pounce') {
    const t = fly && R() < 0.6 ? fly : R() < 0.35 && o && !o.lead && !o.wet ? o : null, l = 16 + R() * 10;
    c.a = { k, t: 0, dur: ONCE.pounce, tx: t ? t.x : c.x + Math.cos(a) * l, ty: t ? t.y : c.y + Math.sin(a) * l * W.ysc, hit: t, f: null };
  } else if (k === 'chase') c.a = { k, t: 0, dur: 1.5 + R() * 1.1, dir: R() < 0.5 ? 1 : -1 };
  else if (k === 'tumble') c.a = { k, t: 0, dur: ONCE.tumbleL, dir: R() < 0.5 ? 1 : -1 };
  else if (k === 'scratch') c.a = { k, t: 0, dur: 1.8 + R() * 1.4 };
  else if (k === 'noseg' || k === 'wander') { const l = 14 + R() * 26; c.a = { k, t: 0, dur: 6, tx: b.x + Math.cos(a) * l, ty: b.y + Math.sin(a) * l * W.ysc, hold: 1.4 + R() * 1.4, at: 0 }; }
  else if (k === 'boop') c.a = { k, t: 0, dur: 6, at: 0, s: R() < 0.5 ? 1 : -1 };
  else if (k === 'wrestle') { const S = { t: 0, dur: 4 + R() * 2.5, top: i, sw: 1.4, o, x: 0, y: 0, on: false }; c.a = { k, t: 0, dur: 12, S }; }
  else if (k === 'sneeze' || k === 'snap') c.a = { k, t: 0, dur: 9, f: fly, at: 0 };
  else if (k === 'splash') { const p = waterNear(W, b, R); if (p) c.a = { k, t: 0, dur: 8, tx: p[0], ty: p[1], n: 0 }; else c.a = { k: 'wander', t: 0, dur: 5, tx: b.x + Math.cos(a) * 26, ty: b.y + Math.sin(a) * 26 * W.ysc, hold: 0.5, at: 0 }; }
  else if (k === 'watch') { const t = smallThing(W, c); if (t) c.a = { k, t: 0, dur: 4 + R() * 3, o: t, at: 0 }; else c.a = { k: 'scratch', t: 0, dur: 2 }; }
}

function runAct(W, c, i, dt, P, G, fx) {
  const a = c.a, R = W.R, ysc = W.ysc, b = W.bear, sfx = G ? G.sfx : null;
  a.t += dt; c.state = 'act';
  const u = a.t / a.dur;
  switch (a.k) {
    case 'edge': { // at the bank: a sniff, and for Moss a step back, before the jump
      face(c, a.jx, a.jy, W, dt, 8);
      show(c, i === 1 && u > 0.45 && u < 0.85 ? 'cower' : 'nose', dt);
      if (u >= 1) { c.a = { k: 'jump', t: 0, dur: ONCE.leap, x0: c.x, y0: c.y, x1: a.jx, y1: a.jy }; if (sfx && i === 1) sfx('squeak', { x: c.x, y: c.y, vol: 0.5 }); }
      return;
    }
    case 'jump': {
      const e = Math.min(1, u); c.x = a.x0 + (a.x1 - a.x0) * e; c.y = a.y0 + (a.y1 - a.y0) * e; c.quiet = true;
      show(c, 'leap', dt, u);
      if (u >= 1) { c.a = null; c.commit = true; c.quiet = false; c.wasWet = true; c.wetT = 0; if (fx) fx.splash(c.x, c.y, 0.62); }
      return;
    }
    case 'shake': {
      show(c, 'shake', dt);
      if (fx && !a.n && a.t > 0.1) { a.n = 1; fx.burst(c.x, c.y, 'water', 12, 5); if (sfx) sfx('shake', { x: c.x, y: c.y, vol: 0.6 }); }
      c.damp *= 1 - dt * 2.5;
      break;
    }
    case 'pounce': { // crouch and wiggle, then go
      if (u < 0.5) { if (a.hit) { a.tx = a.hit.x; a.ty = a.hit.y; } face(c, a.tx, a.ty, W, dt, 9); if (a.d0 === undefined) a.d0 = Math.min(34, dist(W, c.x, c.y, a.tx, a.ty)); }
      else if (u < 0.86) { const sp = a.d0 / (0.36 * a.dur), ex = a.tx - c.x, ey = (a.ty - c.y) / ysc, ed = Math.hypot(ex, ey) || 1, st = Math.min(ed, sp * dt), nx = c.x + ex / ed * st, ny = c.y + ey / ed * st * ysc; if (W.inside(nx, ny) > 2) { c.x = nx; c.y = ny; } }
      else if (!a.land) {
        a.land = 1; const inW = W.kindAt(c.x, c.y) === 2;
        if (fx) { if (inW) fx.splash(c.x, c.y, 0.7); else kick(W, fx, c.x, c.y + 1, 3); }
        if (sfx && !inW) sfx('thump', { x: c.x, y: c.y, vol: 0.5 });
        const h = a.hit;
        if (h && h.hx !== undefined) { const an = R() * TAU; h.hx += Math.cos(an) * 34; h.hy += Math.sin(an) * 14; } // the butterfly was never going to be there
        else if (h && h.cub && !h.lead && !h.wet && dist(W, c.x, c.y, h.x, h.y) < 12) { const S = { t: 0, dur: 3.5 + R() * 2.5, top: i, sw: 1.4, o: h, x: 0, y: 0, on: false }; c.a = { k: 'wrestle', t: 0, dur: 12, S }; return; }
      }
      show(c, 'pounce', dt, u);
      break;
    }
    case 'wrestle': { // one on top, one on its back, and then the other way round
      const S = a.S, o = S.o;
      if (!o || o.lead || c.lead) { endAct(W, c); return; }
      if (!S.on) { // close the distance first
        if (o.a && HOLD[o.a.k]) { endAct(W, c); return; }
        if (go(W, c, o.x, o.y, 62, dt, P, fx) < 9) { S.on = true; S.x = o.x; S.y = o.y; if (o.a) endAct(W, o); o.a = { k: 'wrestle', t: 0, dur: 12, S }; S.pair = [c, o]; }
        else { show(c, 'run', dt, c.ph); return; }
      }
      if (S.pair[0] === c) { // one of the pair keeps the clock
        S.t += dt; S.sw -= dt;
        if (S.sw < 0) { S.sw = 1.1 + R() * 0.9; S.top = 1 - S.top; kick(W, fx, S.x, S.y + 2, 2); if (sfx && R() < 0.6) sfx('squeak', { x: S.x, y: S.y, vol: 0.5 }); }
        if (S.t > S.dur) { const p = S.pair; S.o = null; for (const q of p) { q.a = { k: 'tumble', t: 0, dur: ONCE.tumbleL, dir: q === c ? 1 : -1 }; q.playT = 2 + R() * 2; } if (fx) fx.heart(S.x, S.y, 9); return; }
      }
      const top = S.top === i, other = S.pair[0] === c ? S.pair[1] : S.pair[0];
      if (top) { c.x += (S.x + 4 - c.x) * Math.min(1, dt * 9); c.y += (S.y + 1.2 - c.y) * Math.min(1, dt * 9); face(c, S.x - 6, S.y, W, dt, 9); }
      else { c.x += (S.x - 3 - c.x) * Math.min(1, dt * 9); c.y += (S.y - c.y) * Math.min(1, dt * 9); let da = other.yaw + Math.PI * 0.5 - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * 9, dt * 9); }
      show(c, top ? 'wrestleA' : 'wrestleB', dt);
      return;
    }
    case 'tumble': {
      const nx = c.x + Math.sin(c.yaw) * a.dir * 17 * dt, ny = c.y - Math.cos(c.yaw) * a.dir * 17 * ysc * dt;
      if (W.inside(nx, ny) > 3 && W.kindAt(nx, ny) !== 2) { c.x = nx; c.y = ny; }
      show(c, a.dir > 0 ? 'tumbleL' : 'tumbleR', dt, u);
      if (u >= 1) kick(W, fx, c.x, c.y + 1, 2);
      break;
    }
    case 'chase': { // round and round, then the world keeps going without him
      if (!a.dz) { c.yaw += a.dir * 8.5 * dt; show(c, a.dir > 0 ? 'chaseL' : 'chaseR', dt); if (u >= 1) { a.dz = 1; a.t = 0; a.dur = 1.3; if (fx) fx.burst(c.x, c.y, 'star', 4, 9); } return; }
      show(c, 'sit+dizzy', dt);
      break;
    }
    case 'scratch': show(c, 'scratch', dt); break;
    case 'noseg': case 'wander': {
      if (!a.at) { if (go(W, c, a.tx, a.ty, 30, dt, P, fx) < 3 || !c.moving && !c.a) { a.at = 1; a.t = 0; a.dur = a.k === 'wander' ? 0.3 : a.hold; } if (c.a !== a) return; show(c, 'walk', dt, c.ph); if (u >= 1) endAct(W, c); return; }
      show(c, a.k === 'noseg' ? 'nose' : 'idle', dt);
      if (a.k === 'noseg' && fx && !a.pf && a.t > 0.5) { a.pf = 1; fx.puff(c.x + Math.cos(c.yaw) * 7, c.y + Math.sin(c.yaw) * 7 * ysc, 2); }
      break;
    }
    case 'boop': { // up to her nose, and reach
      const tx = b.x + Math.cos(b.yaw) * 17 - Math.sin(b.yaw) * a.s * 5, ty = b.y + (Math.sin(b.yaw) * 17 + Math.cos(b.yaw) * a.s * 5) * ysc;
      if (!a.at) { if (go(W, c, tx, ty, 44, dt, P, fx) < 4) { a.at = 1; a.t = 0; a.dur = 1.5; } if (c.a !== a) return; show(c, c.run ? 'run' : 'walk', dt, c.ph); if (u >= 1) endAct(W, c); return; }
      face(c, b.x + Math.cos(b.yaw) * 10, b.y + Math.sin(b.yaw) * 10 * ysc, W, dt, 9);
      show(c, 'reach', dt);
      if (!a.hd && a.t > 0.55) { a.hd = 1; if (fx) fx.heart(c.x, c.y, 12); b.nuzz = { side: sideOf(b, c, ysc), t: 0 }; if (sfx) sfx('squeak', { x: c.x, y: c.y, vol: 0.4 }); }
      break;
    }
    case 'sneeze': { // a butterfly lands on a nose
      const f = a.f;
      if (a.at === 0) { if (go(W, c, f.hx, f.hy + 2, 26, dt, P, fx) < 9) { a.at = 1; a.t = 0; f.hold = { x: 0, y: 0, z: 0 }; } if (c.a !== a) return; show(c, 'walk', dt, c.ph); if (a.t > 6) endAct(W, c); return; }
      const nx = c.x + Math.cos(c.yaw) * 6.5, ny = c.y + Math.sin(c.yaw) * 6.5 * ysc;
      if (a.at === 1) { if (!f.hold) f.hold = { x: nx, y: ny, z: 9 }; f.hold.x = nx; f.hold.y = ny; f.hold.z = 9; show(c, a.t < 0.5 ? 'sit' : 'sit+peer', dt); if (a.t > 1.7) { a.at = 2; a.t = 0; } return; }
      if (a.at === 2) {
        show(c, 'sneeze', dt, a.t / ONCE.sneeze);
        if (!a.sn && a.t > ONCE.sneeze * 0.53) { a.sn = 1; f.hold = null; const an = R() * TAU; f.hx += Math.cos(an) * 40; f.hy += Math.sin(an) * 16; if (fx) { fx.puff(nx, ny, 8); fx.burst(nx, ny, 'star', 3, 8); } if (sfx) sfx('sneeze', { x: c.x, y: c.y }); }
        if (a.t > ONCE.sneeze) { a.at = 3; a.t = 0; } return;
      }
      show(c, 'sit', dt); if (a.t > 1.3) endAct(W, c);
      return;
    }
    case 'snap': { // under a butterfly, jaws going
      const f = a.f;
      if (!a.at) { if (go(W, c, f.x, f.y + 3, 50, dt, P, fx) < 8) { a.at = 1; a.t = 0; a.dur = 1.4 + R(); } if (c.a !== a) return; show(c, 'run', dt, c.ph); if (a.t > 5) endAct(W, c); return; }
      face(c, f.x, f.y, W, dt, 9); show(c, 'snap', dt);
      if (u >= 1) { const an = R() * TAU; f.hx += Math.cos(an) * 36; f.hy += Math.sin(an) * 14; }
      break;
    }
    case 'splash': { // straight into the water and bounce about in it
      c.commit = true;
      if (!c.wet || a.t < 0.2) { if (go(W, c, a.tx, a.ty, 66, dt, P, fx) < 3 && !c.wet) { endAct(W, c); return; } show(c, 'run', dt, c.ph); if (u >= 1) endAct(W, c); return; }
      if (a.n < 2) { a.n++; const an = R() * TAU; c.sub = a; c.a = { k: 'pounce', t: 0.25, dur: ONCE.pounce * 0.8, tx: c.x + Math.cos(an) * 9, ty: c.y + Math.sin(an) * 5, hit: null, next: a }; return; }
      endAct(W, c); return;
    }
    case 'watch': { // sit a little way off and just look
      const o = a.o, d = dist(W, c.x, c.y, o.x, o.y);
      if (!a.at) { if (d < 26 || go(W, c, o.x, o.y, 24, dt, P, fx) < 26) { a.at = 1; a.t = 0; } if (c.a !== a) return; show(c, 'walk', dt, c.ph); if (a.t > 5) endAct(W, c); return; }
      face(c, o.x, o.y, W, dt, 4); show(c, (a.t % 3) < 1.4 ? 'sit+peer' : 'sit', dt);
      if (d > 80) endAct(W, c);
      break;
    }
    case 'stretch': show(c, 'stretch', dt, u); break;
    case 'slip': {
      c.x += Math.cos(c.yaw) * 9 * dt * (1 - u); c.y += Math.sin(c.yaw) * 9 * ysc * dt * (1 - u);
      show(c, 'slip', dt, u);
      break;
    }
    case 'climb': { // up onto her back while she lies there, then off again
      if (b.pose !== 'lie' || b.moving) { endAct(W, c); return; }
      const tx = b.x - Math.cos(b.yaw) * 2, ty = b.y + 0.8;
      if (!a.at) { if (go(W, c, tx - 9, ty + 3, 40, dt, P, fx) < 4) { a.at = 1; a.t = 0; } if (c.a !== a) return; show(c, 'walk', dt, c.ph); if (a.t > 6) endAct(W, c); return; }
      if (a.at === 1) { const e = Math.min(1, a.t / 0.55); c.x += (tx - c.x) * Math.min(1, dt * 8); c.y += (ty - c.y) * Math.min(1, dt * 8); c.z = 7.5 * e * (2 - e); show(c, 'reach', dt); if (e >= 1) { a.at = 2; a.t = 0; a.dur2 = 4 + R() * 3; if (fx) fx.heart(c.x, c.y, 18); } return; }
      if (a.at === 2) { c.x = tx; c.y = ty; c.z = 7.5; let da = b.yaw + 0.5 - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += clamp(da, -dt * 3, dt * 3); show(c, (a.t % 4) > 2.6 ? 'lie+lookL' : 'lie', dt, (a.t % 4) > 2.6 ? ((a.t % 4) - 2.6) / 1.4 : undefined); if (a.t > a.dur2) { a.at = 3; a.t = 0; } return; }
      c.z = Math.max(0, 7.5 * (1 - a.t / 0.4)); c.x += 16 * dt; c.y += 5 * dt; show(c, 'tumbleL', dt, a.t / 0.5);
      if (a.t > 0.5) { c.climbed = true; kick(W, fx, c.x, c.y + 1, 2); endAct(W, c); }
      return;
    }
  }
  if (c.a === a && a.t >= a.dur) { if (a.next) { c.a = a.next; c.a.t = 0.3; } else endAct(W, c); }
}

// Nobody stands inside anybody else. Unless they mean to (the pile, a wrestle, riding, nursing, being led to a spot),
// two cubs keep a cub's width apart and each keeps clear of their mother's body.
export function separate(W, dt) {
  const b = W.bear, ysc = W.ysc, G = W.game, cs = W.cubs;
  const free = c => !c.a && !c.lead && !(c.z > 0) && !c.asleep && c.pose !== 'lie' && c.pose !== 'curl';
  if (b.pose === 'lie' || (G && G.food && G.food.nursing)) return;
  const push = (c, ox, oy, min, share) => { const dx = c.x - ox, dy = (c.y - oy) / ysc, d = Math.hypot(dx, dy); if (d >= min) return; const k = (min - d) * Math.min(1, dt * 9) * share, a = d > 0.01 ? Math.atan2(dy, dx) : c.side > 0 ? 0.6 : 2.5, nx = c.x + Math.cos(a) * k, ny = c.y + Math.sin(a) * k * ysc; if (W.inside(nx, ny) > 2) { c.x = nx; c.y = ny; } };
  for (const c of cs) if (free(c)) push(c, b.x - Math.cos(b.yaw) * 3, b.y - Math.sin(b.yaw) * 3 * ysc, 15, 1);
  if (cs.length > 1 && free(cs[0]) && free(cs[1])) { const [p, q] = cs, px = p.x, py = p.y; push(p, q.x, q.y, 10, 0.5); push(q, px, py, 10, 0.5); }
}

export function stepCub(W, c, i, dt) {
  const b = W.bear, ysc = W.ysc, R = W.R, G = W.game, fx = G && G.fx, N = G && G.needs, P = PERS[i] || PERS[0];
  if (c.vp === undefined) { c.vp = 'idle'; c.vu = 0; c.mixT = 1; c.damp = 0; c.sink = 0; c.z = 0; c.playT = 2 + i * 1.5; c.blink = 2; c.P = P; c.cool = 8; }
  c.t -= dt; c.heart -= dt; c.called = (c.called || 0) - dt; c.cool -= dt;
  c.blink -= dt; if (c.blink < -0.13) c.blink = 1.5 + R() * 4;
  const mood = N ? N.mood(c) : MOOD0, st = N && N.get(c), scared = mood.close || (st && st.fear > 0.5);
  const wasMoving = c.moving; c.moving = false; c.run = false;
  water(W, c, dt, fx, 0.55, R);
  if (!c.wet) c.commit = false;
  const hx = Math.cos(b.yaw), hy = Math.sin(b.yaw), dm = dist(W, c.x, c.y, b.x, b.y);
  // waking up
  if (c.wasAsleep && !c.asleep && !c.lead) c.a = { k: 'stretch', t: 0, dur: ONCE.stretch };
  c.wasAsleep = !!c.asleep;
  // someone else wants this cub, or she called: drop the game
  if (c.a && (c.lead || c.called > 0 || scared || (c.pose && c.poseBy !== 'm')) && !HOLD[c.a.k]) endAct(W, c); // the pile's own 'lie' does not count
  // out of the water: shake before anything else
  if (!c.a && !c.wet && c.shakeDue && !c.lead) { c.a = { k: 'shake', t: 0, dur: 0.75 }; c.shakeDue = false; }
  if (c.a) { runAct(W, c, i, dt, P, G, fx); steps(W, c, fx, 0.55, R); return; }

  // how far the cubs range. Fresh out of the den they stay at her heels; with every hour, and every day, further.
  const ind = G && G.cubs ? G.cubs.indep : 0.5;
  if (c.called > 0 || c.lead || scared || mood.sit) c.stray = null;
  let tx, ty, sp = 0, mode;
  if (c.lead) { tx = c.lead.x; ty = c.lead.y; mode = 'lead'; }
  else if (c.stray) { // off on business of its own: it stays there until she calls, comes close, or is nearly out of sight
    const s = c.stray; s.t += dt; tx = s.x; ty = s.y; mode = 'stray';
    if (dm > 150 && !s.cried && s.t > 4) { s.cried = true; if (G) G.sfx('squeak', { x: c.x, y: c.y }); if (fx) fx.burst(c.x, c.y - 8, 'star', 3, 8); }
    if (dm < 50 && dm > 16 && b.moving && s.t > 1.2 && Math.cos(Math.atan2((c.y - b.y) / ysc, c.x - b.x) - b.yaw) > 0.5) { // herded: she walks up behind it and it trots on ahead of her
      c.stray = null; c.fa = 22 + R() * 12; c.fs = (R() - 0.5) * 12; c.t = 2.8; c.strayCd = 16; c.cool = 8; if (G) G.sfx('squeak', { x: c.x, y: c.y, vol: 0.5 });
    } else
    if (dm < 30 && s.t > 2.5 || dm > 250 || s.t > 40) { c.stray = null; c.rush = dm > 60; c.cool = 10 + R() * 10; }
    else if (dist(W, c.x, c.y, s.x, s.y) < 8 && s.t > s.next) { s.next = s.t + 3 + R() * 4; const a = R() * TAU, l = 6 + R() * 16, nx = s.x + Math.cos(a) * l, ny = s.y + Math.sin(a) * l * ysc; if (W.inside(nx, ny) > 8 && W.kindAt(nx, ny) !== 2) { s.x = nx; s.y = ny; } }
  }
  else if (scared && c.called <= 0) { tx = b.x - hx * 7 - hy * c.side * 5; ty = b.y + (-hy * 7 + hx * c.side * 5) * ysc; mode = 'hide'; }
  else if (b.moving || b.idle < 1.3 || c.called > 0) {
    // cubs do not march: they trail, overtake and veer off, then gallop back
    if (c.t <= 0 || c.fa === undefined) { c.t = 1.2 + R() * 2.6; const ahead = b.moving && R() < Math.min(0.7, (i ? 0.22 : 0.42) * (0.15 + ind * 1.7)); c.fa = ahead ? 8 + R() * (10 + ind * 60) : -(10 + i * 5 + R() * (6 + ind * 38)); c.fs = (R() - 0.5) * (ahead ? 20 + ind * 130 : 16 + ind * 90); }
    // and now and then one simply goes off to look at something, and has to be fetched or called
    c.strayCd = (c.strayCd === undefined ? 20 : c.strayCd) - dt;
    if (b.moving && c.called <= 0 && c.strayCd < 0 && ind > 0.18 && !mood.sit && !c.wet && R() < dt * 0.14 * ind * (i ? 0.7 : 1.3)) {
      const a = b.yaw + (R() < 0.5 ? 1 : -1) * (0.7 + R() * 1.2), l = 60 + R() * (40 + ind * 90), sx = b.x + Math.cos(a) * l, sy = b.y + Math.sin(a) * l * ysc;
      if (W.inside(sx, sy) > 12 && W.kindAt(sx, sy) !== 2) { c.stray = { x: sx, y: sy, t: 0, next: 0 }; c.strayCd = 14 + R() * 16; if (G && G.cubs) G.cubs.strays++; }
    }
    if (c.called > 0 || !b.moving) { c.fa = -(15 + i * 9); c.fs = c.side * 8; }
    const fa = c.fa - (c.called > 0 ? 0 : mood.lag * 24);
    tx = b.x + hx * fa - hy * c.fs; ty = b.y + (hy * fa + hx * c.fs) * ysc; c.px = c.py = 0;
    if (W.inside(tx, ty) < 6 || (W.kindAt(tx, ty) === 2 && !b.wet)) { tx = b.x - hx * 16; ty = b.y - hy * 16 * ysc; }
    mode = 'follow';
    // worn out or starving: sits down until she is nearly out of sight, then runs
    if (mood.sit && c.called <= 0 && !c.wet) {
      if (c.sat && dm > 96) { c.sat = false; c.rush = true; if (G) G.sfx('squeak', { x: c.x, y: c.y }); }
      else if (!c.sat && !c.rush && dm < 60 && c.cool < 0) c.sat = true;
      if (c.rush && dm < 30) { c.rush = false; c.cool = 7; }
      if (c.sat) mode = 'sat';
    } else c.sat = c.rush = false;
    // the bank of the stream is slippery
    if (wasMoving && c.cool < 0 && !c.wet && W.kindAt(c.x, c.y) === 1 && W.waterAt(c.x, c.y) > -4.5 && R() < dt * 0.5) { c.cool = 22; c.a = { k: 'slip', t: 0, dur: ONCE.slip }; if (fx) fx.burst(c.x, c.y, 'dirt', 5, 1); if (G) G.sfx('squeak', { x: c.x, y: c.y, vol: 0.6 }); return; }
  } else if (b.pose === 'lie') { // the pile: in against her, and now and then up for another game
    if (i === 0 && !c.climbed && !b.lock && b.idle > 11.5 && !c.wet) { c.a = { k: 'climb', t: 0, dur: 30, at: 0 }; return; }
    c.pileT = (c.pileT || 0) + dt;
    if (!b.lock && !mood.sit && c.pileT > (c.pileN || 7 + i * 4)) { c.pileT = 0; c.pileN = 9 + R() * 10; startPlay(W, c, i, P, b, G, fx); if (c.a) return; }
    tx = b.x + c.side * 9 - 3; ty = b.y + 3 + i; mode = 'pile';
  } else { // she has stopped: time to play
    c.playT -= dt;
    if (c.playT <= 0 && !mood.sit && !c.pose && dm < 70) { startPlay(W, c, i, P, b, G, fx); if (c.a) { c.playT = 99; return; } }
    if (c.t <= 0) { c.t = 1.5 + R() * 3; const a = R() * TAU, l = R() * 30; c.px = Math.cos(a) * l; c.py = Math.sin(a) * l * ysc; }
    tx = b.x + c.px; ty = b.y + c.py; mode = 'near';
  }
  if (b.pose !== 'lie') { c.climbed = false; c.pileT = 0; }

  const ed = dist(W, c.x, c.y, tx, ty);
  if (mode !== 'sat' && ed > (c.state === 'walk' ? 2.5 : 7)) {
    sp = Math.min(84, 22 + ed * 2.4) * (c.rush || c.called > 0 || mode === 'lead' ? 1 : 1 - 0.42 * mood.lag);
    go(W, c, tx, ty, sp, dt, P, fx);
    if (c.a) { c.state = 'act'; return; }
    c.state = c.moving ? 'walk' : 'idle';
  } else c.state = 'idle';
  steps(W, c, fx, 0.55, R);

  if (c.moving) { show(c, c.swim ? 'swim' : c.run ? 'run' : 'walk', dt, c.ph); c.still = 0; return; }
  c.still = (c.still || 0) + dt;
  if (c.swim) { show(c, 'swim', dt * 0.6); return; }
  // standing still: whatever someone asked for, or what the moment suggests
  let want = c.pose || 'idle';
  if (ONCE[want]) { c.poseT = c.pose === c.lastPose ? (c.poseT || 0) + dt : 0; c.lastPose = c.pose; show(c, want, dt, c.poseT / ONCE[want]); return; }
  c.lastPose = c.pose;
  if (want === 'lie' && (c.asleep || c.still > 4)) { want = 'curl'; c.zz = (c.zz || 0) - dt; if (fx && c.zz < 0 && (c.asleep || c.still > 7)) { c.zz = 2.4 + i * 0.7; fx.zzz(c.x + 3, c.y, 6); } }
  else if (!c.pose) {
    if (mode === 'sat') want = 'sit+droop';
    else if (mode === 'hide') want = 'cower';
    else if (mode === 'pile' && c.still > 1.5) want = 'sit';
    else if (mode === 'follow' && c.still > 0.6 && dm < 40) { face(c, b.x, b.y, W, dt, 4); }
  }
  show(c, want, dt);
  if (mode === 'pile' && b.idle > 7 && c.heart < 0) { c.heart = 9; W.emotes.push({ c, t: 0 }); }
}

// ---------- drawing a posed bear: sprite, waterline, damp coat
const dark = new WeakMap(), edge = new WeakMap();
function darkOf(spr) {
  let m = dark.get(spr);
  if (!m) { m = makeCanvas(spr.width, spr.height); const x = m.getContext('2d'); x.drawImage(spr, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#14182c'; x.fillRect(0, 0, m.width, m.height); dark.set(spr, m); }
  return m;
}
function edgeOf(spr) { // left and right extent of each row, for the waterline
  let m = edge.get(spr);
  if (!m) {
    const w = spr.width, h = spr.height, d = spr.getContext('2d').getImageData(0, 0, w, h).data; m = new Int16Array(h * 2);
    for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (d[(x + y * w) * 4 + 3]) { if (l < 0) l = x; r = x; } m[y * 2] = l; m[y * 2 + 1] = r; }
    edge.set(spr, m);
  }
  return m;
}
export function drawPosed(W, ctx, e, C, Cw, sx, sy, shR, dotted) {
  const dir = W.dirOf(e.yaw), blink = e.blink < 0 || !!e.asleep, vp = e.vp || 'idle';
  let spr;
  if (vp === 'walk') spr = Cw.sprite(dir, 'walk', (e.ph * Cw.frames) | 0, blink);
  else if (e.mixT < 1 && e.mixA) spr = C.mix(dir, e.mixA, baseOf(vp), 1 + Math.min(2, (e.mixT * 3) | 0), blink);
  else spr = C.pose(dir, vp, e.vu || 0, blink);
  const base = spr, z = Math.round(e.z || 0), sink = Math.round(e.sink || 0), X = sx - C.ax, Y = sy - C.ay - z;
  if (dotted) spr = W.dotsOf(spr);
  if (sink > 0) {
    const h = C.ay - sink;
    ctx.drawImage(spr, 0, 0, C.w, h, X, Y + sink, C.w, h);
    if (!dotted) {
      if (e.damp > 0.05) { const a = ctx.globalAlpha; ctx.globalAlpha = a * e.damp * 0.36; ctx.drawImage(darkOf(base), 0, 0, C.w, h, X, Y + sink, C.w, h); ctx.globalAlpha = a; }
      const m = edgeOf(base), l = m[(h - 1) * 2], r = m[(h - 1) * 2 + 1];
      if (l >= 0) { // water lapping where the body meets it
        const wy = Math.round(sy) , ph = (W.t * 7) | 0, x0 = Math.round(X) + l - 1, x1 = Math.round(X) + r + 1;
        ctx.fillStyle = '#d8f0ff'; for (let x = x0; x <= x1; x++) if ((x + ph) % 4 !== 0) ctx.fillRect(x, wy, 1, 1);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 - 1 - (ph & 1), wy, 2, 1); ctx.fillRect(x1 + (ph & 1), wy, 2, 1);
        ctx.fillStyle = '#6cb8ec'; for (let x = x0 + 1; x < x1; x += 3) ctx.fillRect(x + (ph & 1), wy + 1, 2, 1);
      }
    }
  } else {
    if (!dotted && shR) W.shadow(ctx, Math.round(sx), Math.round(sy), z > 2 ? Math.max(2, shR - 2) : shR);
    if (e.plump > 0.02 && !dotted) { const pw = Math.round(C.w * (1 + e.plump * 0.16)); ctx.drawImage(spr, X - ((pw - C.w) >> 1), Y, pw, C.h || spr.height); } else
    ctx.drawImage(spr, X, Y);
    if (!dotted && e.damp > 0.05) { const a = ctx.globalAlpha; ctx.globalAlpha = a * e.damp * 0.36; ctx.drawImage(darkOf(base), X, Y); ctx.globalAlpha = a; }
  }
}
