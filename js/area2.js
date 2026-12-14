// The Old Forest (day 2): its own stories, on top of the layer every area has.
//   - a jay who meets the family on the way in, and says the thing every new place starts with: eat first
//   - three encounters that unfold if you stay: the beaver's dam, the otter pup on the wrong bank, the honey tree
//   - small things off the trail: the fox and her thin kits, a fawn in the ferns, ants, a squirrel with cones, a heron
//   - and at the top, where the stream comes down through the brush, somebody to say: that is the way
// Every piece of play is said out loud by the animal that wants it, and what you are to touch glows.
// The bears never speak. Nobody here knows anything about them except that they are late.
import { clamp, hash2 } from './util.js';
import { OLD_FOREST } from './areas2.js';

const HLOG = [654, 2086]; // the hollow log, hard by the trail a little way into the forest
// The places these stories happen have to be seen: keep the tall trees off them (a tree hides what is
// north of it), and the undergrowth off the things you are asked to touch. Done here, before any world is built.
{
  const W = OLD_FOREST.world, sp = OLD_FOREST.spots, st = W.streams[0], sx = y => { for (let i = 0; i < st.length - 1; i++) { const a = st[i], b = st[i + 1]; if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1])); } return st[0][0]; };
  const dx = sx(sp.dam[1]), dy = sp.dam[1], P = sp.pool, pd = W.ponds.find(q => Math.hypot(q[0] - P[0], q[1] - P[1]) < 60) || [P[0], P[1], 118, 42];
  W.clear.push([dx, dy + 44, 84], [dx - 90, dy + 100, 90], [dx - 40, dy + 20, 60], [dx - 160, dy + 80, 70],
    [P[0] - pd[2] - 20, P[1] + 62, 90], [P[0] - pd[2] - 70, P[1] + 30, 70], [P[0] - pd[2] - 90, P[1] - 4, 50], [P[0] + pd[2] + 14, P[1] + 56, 74], [P[0] + 40, P[1] + 96, 66],
    ...[34, 70, 106, 142].flatMap(d => [[sp.honeyTree[0] - 55, sp.honeyTree[1] + d, 90], [sp.honeyTree[0] + 45, sp.honeyTree[1] + d, 90]]), // a clear circle is half as tall as it is wide
 [sp.foxDen[0], sp.foxDen[1] + 62, 62], [sp.fernDell[0] + 26, sp.fernDell[1] + 62, 58],
    [W.exits[0].x, W.exits[0].y + 150, 70], [W.exits[0].x - 30, W.exits[0].y + 96, 50],
    [sp.giants[0] - 34, sp.giants[1] + 62, 64], [sp.giants[0] - 34, sp.giants[1] + 96, 70], [sp.giants[0] - 100, sp.giants[1] + 80, 56], [sp.giants[0] + 30, sp.giants[1] + 110, 60], [sx(1240) - 30, 1300, 60], [300, 2410, 64], [sx(430) - 44, 468, 60], [sx(430) - 44, 500, 60]);
  W.clear.push([HLOG[0] - 4, HLOG[1] + 50, 74], [HLOG[0] - 40, HLOG[1] + 84, 44]); // the hollow log by the trail
  (W.open = W.open || []).push([HLOG[0], HLOG[1], 30], [dx - 54, dy + 54, 34], [dx - 20, dy + 78, 16], [dx - 34, dy + 10, 26], [P[0] - pd[2] - 24, P[1] - 10, 46], [P[0] - pd[2] - 20, P[1] + 34, 30], [P[0] + pd[2] + 14, P[1] + 6, 16], [sp.honeyTree[0], sp.honeyTree[1] + 14, 26], [sx(1240) - 26, 1242, 14], [300, 2336, 18], [sx(430) - 44, 432, 16]);
}

const TAU = Math.PI * 2;
const d2 = (ax, ay, bx, by, ysc) => Math.hypot(ax - bx, (ay - by) / ysc);

// a soft pulsing ring round the thing an animal has just asked you to touch
function ring(ctx, view, x, y, r, col = '#fff6c0') {
  const [sx, sy] = view.fine(x, y); if (sx < -30 || sx > view.W + 30 || sy < -30 || sy > view.H + 30) return;
  const p = 0.5 + 0.5 * Math.sin(view.t * 4.2), rr = r + p * 2.5; ctx.fillStyle = col;
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + view.t * 0.7; ctx.globalAlpha = 0.45 + 0.45 * p; ctx.fillRect(Math.round(sx + Math.cos(a) * rr), Math.round(sy + Math.sin(a) * rr * 0.55), 1, 1); }
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU - view.t * 0.5; ctx.globalAlpha = 0.2 + 0.25 * p; ctx.fillRect(Math.round(sx + Math.cos(a) * (rr + 2)), Math.round(sy + Math.sin(a) * (rr + 2) * 0.55), 1, 1); }
  for (let i = 0; i < 4; i++) { const a = view.t * 1.6 + i * 1.57, px = Math.round(sx + Math.cos(a) * r * 0.5), py = Math.round(sy - 3 + Math.sin(a * 1.3) * r * 0.3); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(view.t * 6 + i); ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3); }
  // and an arrow that bobs over it: this, here
  const ay = Math.round(sy - r * 0.55 - 9 - Math.abs(Math.sin(view.t * 3.4)) * 4), ax = Math.round(sx); ctx.globalAlpha = 1;
  ctx.fillStyle = '#1a1408'; ctx.fillRect(ax - 4, ay - 1, 9, 3); ctx.fillRect(ax - 3, ay + 2, 7, 1); ctx.fillRect(ax - 2, ay + 3, 5, 1); ctx.fillRect(ax - 1, ay + 4, 3, 1);
  ctx.fillStyle = col; ctx.fillRect(ax - 3, ay, 7, 1); ctx.fillRect(ax - 2, ay + 1, 5, 1); ctx.fillRect(ax - 1, ay + 2, 3, 1); ctx.fillRect(ax, ay + 3, 1, 1);
  ctx.globalAlpha = 1;
}
const px = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
// small things that are drawn in the world: each is { k: 3, x, y, draw }
const stick = (x, y, len, o) => Object.assign({ k: 3, x, y, len, z: 0, draw(ctx, sx, sy) { const l = this.len; px(ctx, sx - l / 2, sy - 2 - this.z, l, 2, '#6c4a2a'); px(ctx, sx - l / 2, sy - 3 - this.z, l - 2, 1, '#a07a44'); px(ctx, sx - l / 2 - 1, sy - 2 - this.z, 1, 2, '#e0c080'); px(ctx, sx + l / 4, sy - 5 - this.z, 1, 2, '#6c4a2a'); px(ctx, sx + l / 4 + 1, sy - 6 - this.z, 2, 1, '#58902c'); } }, o);
const fishT = (x, y) => ({ k: 3, x, y, z: 0, draw(ctx, sx, sy) { const z = Math.round(this.z); px(ctx, sx - 4, sy - 3 - z, 7, 3, '#9fb6c8'); px(ctx, sx - 3, sy - 3 - z, 5, 1, '#e8f4ff'); px(ctx, sx + 3, sy - 4 - z, 2, 5, '#7890a4'); px(ctx, sx - 3, sy - 2 - z, 1, 1, '#101820'); } });
const lump = (x, y, c1, c2, c3) => ({ k: 3, x, y, z: 0, n: 1, draw(ctx, sx, sy) { const z = Math.round(this.z); for (let i = 0; i < 3; i++) { const ox = (i - 1) * 5; px(ctx, sx + ox - 2, sy - 3 - z - (i & 1), 5, 3, c1); px(ctx, sx + ox - 1, sy - 4 - z - (i & 1), 3, 1, c2); px(ctx, sx + ox, sy - 2 - z - (i & 1), 1, 1, c3); } } });

// a quick player gets ahead of a talkative animal: when the play moves on, what it had not yet said is dropped
function hush(E, e) { const L = E.G.life, t = E.w.t; if (L && L.bub) for (let i = L.bub.length - 1; i >= 0; i--) if (L.bub[i].e === e && L.bub[i].start > t + 0.05) L.bub.splice(i, 1); E.talk = 0; }
function goTo(b, x, y) { b.tx = x; b.ty = y; b.go = true; }
function at(w, x, y, r = 9) { const b = w.bear, d = d2(b.x, b.y, x, y, w.ysc); return d < r || (!b.moving && d < r + 8); }
function release(E) { const b = E.w.bear; if (E.mine) { E.mine = false; b.lock = false; b.pose = null; b.z = 0; } }
function freeCubs(E, tag = 'event') { for (const c of E.w.cubs) if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.z = 0; } }
// an encounter in full swing takes the cub whatever else had him
function takeCub(c, x, y, tag = 'event') { c.lead = { x, y }; c.leadBy = tag; c.called = 0; }
function leadCub(c, x, y, tag = 'event') { if (!c.lead || c.leadBy === tag) { c.lead = { x, y }; c.leadBy = tag; return true; } return false; }
// everyone eats: the mother's head goes down, the cubs come in, the bars rise
function feast(E, x, y, amt) {
  const G = E.G, b = E.w.bear; E.mine = true; b.lock = true; b.go = false; b.pose = 'eat'; E.eatT = 2.6;
  E.w.cubs.forEach((c, i) => leadCub(c, x + (i ? 9 : -9), y + 3 + i));
  if (G.needs) { G.needs.feed('family', amt); G.needs.feed(b, amt * 0.7); } G.sfx('munch', { x, y }); if (G.music) G.music('nod'); // the mother eats last, but she does eat
  if (G.needs) for (const c of [b, ...E.w.cubs]) { G.needs.add(c, 'cold', -0.3); G.needs.add(c, 'fear', -0.3); G.needs.add(c, 'tired', -0.1); }
  E.after(1.2, () => G.sfx('munch', { x, y })); E.after(2.6, () => { release(E); freeCubs(E); });
}
// the stream, as a function of how far up the map you are
function streamX(w, y) { const s = w.S.world.streams[0]; for (let i = 0; i < s.length - 1; i++) { const a = s[i], b = s[i + 1]; if ((y >= a[1] && y <= b[1]) || (y <= a[1] && y >= b[1])) return a[0] + (b[0] - a[0]) * ((y - a[1]) / ((b[1] - a[1]) || 1)); } return s[0][0]; }
function nearestWater(w, x, y) { let best = null, bd = 1e9; for (let yy = y - 240; yy <= y + 240; yy += 20) { const sx = streamX(w, yy), d = d2(x, y, sx, yy, w.ysc); if (d < bd) { bd = d; best = [sx, yy]; } } return best; }

// ================================================================================================
// 0. The jay on the way in. New place: eat first.
const JAY = {
  id: 'jay', first: 'wait',
  setup(E) {
    const sp = E.G.spots, w = E.w, bush = w.props.berry1;
    E.jay = E.actor('jay', sp.wake[0] + 26, sp.wake[1] - 46, { sh: 3, bh: 13, voice: 'bird', yaw: 1.6 });
    E.bush = bush ? { x: bush.x, y: bush.y } : null; E.glow = false;
  },
  eaten(E) { const f = E.G.food, B = f && f.berries && E.bush && f.berries.find(q => Math.hypot(q.x - E.bush.x, q.y - E.bush.y) < 20); return E.G.notes.some(n => n.id === 'berries') || (B && B.bites > 0); },
  states: {
    wait: { update(E) { if (E.t > 2.2 && !E.G.intro && !(E.G.travel && E.G.travel.t < 5)) E.go('hello'); } },
    hello: {
      enter(E) { E.say(E.jay, ['Bears! In the old forest!', 'Now? You ARE late.', "Everyone's gone up. Long since.", "The lake's a long way yet. Up the stream."], { delay: 0.2 }); },
      update(E, dt) { E.face(E.jay, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) E.go(E.bush ? 'point' : 'off'); },
    },
    point: {
      enter(E) { E.say(E.jay, ['New place. Eat first.', 'Always eat first.', 'Berries. Just there. Look.']); if (E.G.food && E.G.food.hint) E.G.food.hint('berries'); E.glow = true; E.nag = 0; },
      update(E, dt) {
        const j = E.jay, B = E.bush;
        if (!E.talking || E.t > 4) { if (!E.walk(j, B.x + 3, B.y - 2, 70, dt)) j.z = Math.min(16, j.z + dt * 40); else { j.z = Math.max(9, j.z - dt * 30); E.face(j, E.w.bear.x, E.w.bear.y, dt); } j.pose = j.mv ? 'fly' : null; }
        if (JAY.eaten(E)) { E.glow = false; E.go('good'); return; }
        if (E.t > 16 + E.nag * 14 && !E.talking && E.nag < 2 && E.onScreen(j)) { E.nag++; E.say(j, [['Go on. Eat them.'], ['Here! The red ones! Eat!']][E.nag - 1]); if (E.G.food && E.G.food.hint) E.G.food.hint('berries'); }
        if (E.t > 70 || E.dist(B) > 420) { E.glow = false; E.go('off'); }
      },
    },
    good: {
      enter(E) { E.say(E.jay, ['Better.', 'Now up the water. Keep to it.', "Lose the stream and you've lost the lake."], { delay: 1.6 }); },
      update(E, dt) { if (!E.talking) E.go('off'); },
    },
    off: { enter(E) { E.jay.pose = 'fly'; }, update(E, dt) { const j = E.jay; j.z += dt * 46; j.x += dt * 40; j.pose = 'fly'; j.mv = true; j.ph = (j.ph + dt * 3) % 1; if (j.z > 150) { j.hidden = true; E.done = true; E.go('gone'); } } },
    gone: {},
  },
  overlay(E, ctx, view) { if (E.glow && E.bush) ring(ctx, view, E.bush.x, E.bush.y - 9, 15); },
};

// ================================================================================================
// 1. The beaver's dam. He needs three good branches carried to the gap, then the mud stamped in.
const DAM_LORE = [['My father built here. And his.', 'Since before the big trees were big.'], ['All this water comes down from the lake.', 'I only borrow it.'], ['Bears cross here every spring, going up.', 'Never one this late, mind.']];
const helped = () => { try { return (localStorage.getItem('bear-deeds') || '').includes('muskrat'); } catch (e) { return false; } };
const BEAVER = {
  id: 'beaver', first: 'work', leave: 210, back: 110,
  home: E => E.D,
  setup(E) {
    const sp = E.G.spots, w = E.w, y = sp.dam[1], sx = streamX(w, y);
    E.D = { x: sx, y };                                     // the dam lies across the stream here
    E.gap = { x: sx + 2, y: y + 1 };
    E.bank = { x: sx - 50, y: y + 3 };                      // where he stands to shout
    E.spot = { x: sx - 31, y: y + 15 };                     // where she stands to set a branch, and to stamp: the dam in plain view beside her
    E.pile = { x: sx - 54, y: y + 52 };                     // good branches, close enough that pile and gap share a phone screen
    E.larder = { x: sx - 42, y: y + 34 };                   // on the open bank beside the dam, where nothing grows over it
    E.bv = E.actor('beaver', E.bank.x, E.bank.y, { sh: 7, bh: 17, voice: 'badger', yaw: 0.2 });
    E.sticks = [0, 1, 2].map(i => stick(E.pile.x + (i - 1) * 19, E.pile.y + (i % 2) * 11, 17 - i * 2, { i, state: 'pile' }));
    E.twig = stick(E.pile.x + 8, E.pile.y + 22, 7, { state: 'pile' });
    E.placed = 0; E.mud = 0; E.carry = null; E.hum = 3; E.beat = 0; E.good = 0; E.roots = null; E.lore = 0;
    E.G.spots.beaverAt = E.D;
  },
  drop(E) { if (E.carry) { const s = E.carry; s.state = 'pile'; s.x = E.pile.x + (s.i - 1) * 19; s.y = E.pile.y + (s.i % 2) * 11; s.z = 0; E.carry = null; } },
  away(E) { release(E); freeCubs(E); BEAVER.drop(E); if (E.state !== 'reward' && E.state !== 'lore') E.once('aw', () => E.say(E.bv, ["I'll be here!", "It won't build itself!"])); else if (E.state === 'reward') E.say(E.bv, ["They'll keep. Sweet ones. Come back."]); },
  back2(E) { delete E.flags.aw; E.say(E.bv, E.state === 'carry' ? ['There you are. Branches!'] : E.state === 'tamp' ? ['Mud! We were doing the mud!'] : ['Back. Good. Good.']); },
  idle(E, dt) {
    if (E.eatT > 0) E.eatT -= dt;
    if (E.carry) { const b = E.w.bear, s = E.carry; s.x = b.x + Math.cos(b.yaw) * 13; s.y = b.y + 0.6 + Math.sin(b.yaw) * 5; s.z = 9; }
    if (E.twig.state === 'cub') { const c = E.w.cubs[0]; E.twig.x = c.x + Math.cos(c.yaw) * 7; E.twig.y = c.y + 0.6; E.twig.z = 5; }
  },
  states: {
    work: { // fussing at the gap; you hear him before you reach him
      update(E, dt) {
        const b = E.bv, d = E.dist(E.D); E.hum -= dt;
        const tx = E.t % 9 < 4.5 ? E.bank.x : E.D.x - 36, ty = E.t % 9 < 4.5 ? E.bank.y : E.D.y + 12;
        if (E.walk(b, tx, ty, 16, dt)) { b.pose = (E.t % 4.5) > 3 ? 'slap' : null; if (b.pose === 'slap' && E.once('s' + ((E.t / 4.5) | 0)) && E.onScreen(b)) E.G.sfx('slap', { x: b.x, y: b.y, vol: 0.5 }); } else b.pose = null;
        if (d < 170 && E.hum < 0 && E.onScreen(b)) { E.hum = 8; E.say(b, E.once('h1') ? ['No. No, no.', "That's not holding."] : E.once('h2') ? ['Three more. Three good ones.'] : E.once('h3') ? ['Never enough paws.'] : []); }
        if (d < 66 && !E.w.bear.lock) E.go('ask');
      },
    },
    ask: {
      live: true,
      enter(E) { E.bv.pose = 'talk'; E.say(E.bv, ['Stop! STOP! Not on the dam!', "It's not finished. You'd go straight through.", '...', "You're big, though.", ...(helped() ? ['Wait. The bear from the pond? The muskrat\'s bear?', 'Word came up the water. Thank you for that.'] : []), 'You could carry. I need three good branches.', 'This way. Follow me.'], { delay: 0.2 }); },
      update(E, dt) { const b = E.bv; b.pose = 'talk'; E.face(b, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) { b.pose = null; E.go('lead'); } },
    },
    lead: { // down the bank to the branches, looking back
      live: true,
      enter(E) { E.wait = 0; },
      update(E, dt) {
        const b = E.bv, B = E.w.bear, far = E.dist(b) > 78;
        if (far && E.dist(B, E.pile) > E.dist(b, E.pile)) { b.pose = null; E.face(b, B.x, B.y, dt); E.wait += dt; if (E.wait > 5 && !E.talking) { E.wait = 0; E.say(b, [['This way!'], ['The branches! Over here!'], ['Follow, follow.']][(E.n1 = (E.n1 || 0) + 1) % 3]); } return; }
        if (E.once('l1')) E.say(b, DAM_LORE[0], { delay: 0.6 });
        if (E.walk(b, E.pile.x - 16, E.pile.y - 8, 26, dt)) { if (E.dist(B, E.pile) < 70) E.go('carry'); else { b.pose = null; E.face(b, B.x, B.y, dt); } }
      },
    },
    carry: { // three trips: tap a branch, tap the gap
      live: true,
      enter(E) { hush(E, E.bv); E.say(E.bv, E.placed ? ['Next one!'] : ['These. Good wood, this.', 'Touch one. Take it in your jaws.', 'Then carry it to the gap.'], { delay: 0.3 }); E.nag = 0; E.tripT = 0; },
      update(E, dt) {
        const b = E.bv, B = E.w.bear, w = E.w, G = E.G; E.tripT += dt;
        // he runs ahead of whichever way the work is going
        const tx = E.carry ? E.bank.x : E.pile.x - 16, ty = E.carry ? E.bank.y : E.pile.y - 8;
        if (E.walk(b, tx, ty, 30, dt)) { b.pose = E.talking ? 'talk' : null; E.face(b, B.x, B.y, dt); } else b.pose = null;
        if (!E.carry) { // pick one up: walk onto it, or tap it
          const s = E.sticks.find(q => q.state === 'pile' && (E.want === q || d2(B.x, B.y, q.x, q.y, w.ysc) < 8) && at(w, q.x, q.y + 2, 9));
          if (s && !B.lock) { s.state = 'carry'; E.carry = s; E.want = null; E.tripT = 0; G.sfx('rustle', { x: s.x, y: s.y }); if (G.fx) G.fx.dust(s.x, s.y, 3);
            hush(E, b); E.say(b, [['Yes! That one. To the gap!', 'Into the gap!'], ['Good. Good. Mind the end.', 'To the gap!'], ['The last one. Gently.', 'Gently!']][E.placed]);
            if (E.placed === 1) { const c = w.cubs[0]; if (leadCub(c, E.twig.x, E.twig.y)) E.cubTwig = 1; } }
        } else if (at(w, E.spot.x, E.spot.y, 10) && !B.lock) { // set it in the gap
          const s = E.carry; E.carry = null; s.state = 'dam'; s.hidden = true; E.placed++; E.tripT = 0;
          B.yawT = 0.1; G.sfx('thump', { x: E.gap.x, y: E.gap.y, vol: 0.6 }); if (G.fx) { G.fx.splash(E.gap.x, E.gap.y + 3, 0.6); }
          hush(E, b); E.say(b, [['No, the other way round.', 'No. Yes. That. Leave it.'], ['Lower. Lower!', '...Higher.', 'There.'], ['There. THERE.', "Don't breathe on it."]][E.placed - 1]);
          if (E.placed >= 3) { E.after(0.5, () => E.go('tamp')); return; }
        }
        // Bramble carries a twig, and is praised for it more than you are
        if (E.cubTwig === 1) { const c = w.cubs[0]; if (c.leadBy !== 'event') E.cubTwig = 0; else if (d2(c.x, c.y, E.twig.x, E.twig.y, w.ysc) < 6) { E.twig.state = 'cub'; E.cubTwig = 2; c.lead = { x: E.spot.x - 12, y: E.spot.y + 7 }; G.sfx('squeak', { x: c.x, y: c.y, vol: 0.6 }); } }
        else if (E.cubTwig === 2) { const c = w.cubs[0]; if (c.leadBy !== 'event' || d2(c.x, c.y, E.spot.x - 12, E.spot.y + 7, w.ysc) < 7) { E.twig.state = 'dam'; E.twig.x = E.D.x - 24; E.twig.y = E.D.y + 8; E.twig.z = 0; E.cubTwig = 3; freeCubs(E); if (!E.talking) E.say(b, ['Oh, look at that. Look at HIM.', "That's a builder, that one."], { delay: 0.4 }); if (G.fx) G.fx.heart(c.x, c.y, 12); } }
        if (E.tripT > 16 && !E.talking && E.nag < 3) { E.tripT = 0; E.nag++; E.say(b, E.carry ? ['The gap! In the dam! Set it there!'] : ['A branch! Pick one up!']); }
      },
    },
    tamp: { // he slaps the time; you stamp the mud in
      live: true,
      enter(E) { hush(E, E.bv); E.say(E.bv, ['Now the mud. Pack it in.', 'When I slap my tail, you stamp.', 'Stamp on the dam. With me. Slap, stamp.'], { delay: 0.3 }); E.beat = -3.6; E.good = 0; E.miss = 0; E.stampT = 0; },
      update(E, dt) {
        const b = E.bv, B = E.w.bear, G = E.G, w = E.w;
        if (!E.walk(b, E.bank.x, E.bank.y, 30, dt)) { b.pose = null; return; }
        b.yaw = Math.atan2(0.3, 1); E.beat += dt; E.stampT -= dt;
        if (E.stampT <= 0 && E.mine && B.pose === 'dig') { B.pose = null; }
        if (E.beat >= 1.4) { E.beat -= 1.4; E.slapAt = E.t; b.ph = 0.15; G.sfx('slap', { x: b.x, y: b.y, vol: 1 }); if (G.fx) G.fx.dust(b.x - 8, b.y, 2); }
        b.pose = E.beat >= 0 && E.beat < 0.5 ? 'slap' : (E.talking ? 'talk' : null); if (b.pose === 'slap') b.ph = 0.1 + E.beat * 0.5;
        if (E.good >= 5) { release(E); E.go('reward'); }
      },
    },
    reward: {
      live: true,
      enter(E) { hush(E, E.bv); E.say(E.bv, ['It holds. It HOLDS.', 'Wait there. Wait. Don\'t go.'], { delay: 0.3 }); E.step = 0; },
      update(E, dt) {
        const b = E.bv, B = E.w.bear, G = E.G, w = E.w;
        if (E.step === 0) { b.pose = E.talking ? 'talk' : null; if (!E.talking) { E.step = 1; } }
        else if (E.step === 1) { if (E.walk(b, E.D.x - 30, E.D.y - 26, 34, dt)) { E.step = 2; E.t = 0; b.hidden = true; if (G.fx) G.fx.splash(b.x, b.y, 0.7); G.sfx('plop', { x: b.x, y: b.y }); } else b.pose = w.kindAt(b.x, b.y) === 2 ? 'swim' : null; }
        else if (E.step === 2) { if (E.t > 2.4) { b.hidden = false; b.x = E.larder.x + 16; b.y = E.larder.y + 4; if (G.fx) G.fx.splash(b.x, b.y, 0.6); E.roots = lump(E.larder.x, E.larder.y, '#e8dcc0', '#fffaf0', '#b89868'); E.step = 3; E.say(b, ['Lily roots. From the bottom.', 'Sweet ones. I was keeping them.', "I'm not keeping them. Eat."]); } }
        else if (E.step === 3) { b.pose = E.talking ? 'talk' : null; E.face(b, B.x, B.y, dt); if (E.walk(b, E.larder.x + 18, E.larder.y + 5, 20, dt) && (E.want2 || d2(B.x, B.y, E.larder.x, E.larder.y, w.ysc) < 9) && at(w, E.larder.x - 2, E.larder.y + 6, 10) && !B.lock) { E.want2 = false; E.step = 4; E.t = 0; feast(E, E.larder.x, E.larder.y + 6, 0.5); if (G.needs) for (const c of w.cubs) G.needs.add(c, 'tired', -0.15); }
          if (E.t > 22 && !E.talking && E.once('eatnag')) E.say(b, ['Go on. The white roots.']); }
        else if (E.step === 4) { if (E.t > 1.4) E.roots = null; if (E.t > 2.8) E.go('lore'); }
      },
    },
    lore: { // three lines, and you are free to go; he has more if you stay for it
      live: true,
      enter(E) { E.say(E.bv, ['Up to the lake, is it? All this water comes down from there.', "Stream's that way. Stay on it.", 'Up. Always up. See you at the lake, maybe.'], { delay: 0.5 }); },
      update(E, dt) { const b = E.bv; b.pose = E.talking ? 'talk' : null; E.face(b, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) { E.G.note('beaver', "The beaver's dam"); E.done = true; E.more = 0; E.moreT = 0; E.go('after'); } },
    },
    after: { update(E, dt) { const b = E.bv, B = E.w.bear, stay = E.near(b, 70) && E.more < 4;
      if (stay || E.talking) { b.pose = E.talking ? 'talk' : null; E.face(b, B.x, B.y, dt); E.moreT += dt; if (!E.talking && E.moreT > 3 && stay && E.onScreen(b)) { E.moreT = 0; E.say(b, [DAM_LORE[1], DAM_LORE[2], ["It'll hold till the leaves turn. Longer.", 'Might back up a bit, down the valley.', "Can't be helped."], ['My kits will have this pond. And theirs.', 'Go on, now. The water is waiting.']][E.more++]); } return; }
      const tx = E.t % 11 < 5.5 ? E.bank.x : E.D.x - 36, ty = E.t % 11 < 5.5 ? E.bank.y : E.D.y + 12; b.pose = E.walk(b, tx, ty, 14, dt) && (E.t % 5.5) > 4 ? 'slap' : null; } },
  },
  tap(E, wx, wy) {
    const w = E.w, b = w.bear, ysc = w.ysc; if (E.gone || E.done || (E.G.needs && E.G.needs.open)) return false;
    if (E.state === 'carry') {
      if (!E.carry) { let best = null, bd = 17; for (const s of E.sticks) if (s.state === 'pile') { const d = d2(wx, wy, s.x, s.y - 2, ysc); if (d < bd) { bd = d; best = s; } }
        if (best) { if (!b.lock) { E.want = best; goTo(b, best.x, best.y + 2); } return true; }
        if (d2(wx, wy, E.gap.x, E.gap.y, ysc) < 34) { if (!E.talking) E.say(E.bv, ['Not empty-pawed! A branch first.', 'Down here. Pick one up.']); return true; } }
      else if (d2(wx, wy, E.gap.x, E.gap.y, ysc) < 38 || d2(wx, wy, E.spot.x, E.spot.y, ysc) < 16) { if (!b.lock) goTo(b, E.spot.x, E.spot.y); return true; }
      else if (E.sticks.some(s => s.state === 'pile' && d2(wx, wy, s.x, s.y - 2, ysc) < 17)) { if (!E.talking) E.say(E.bv, ['One at a time! That one, to the gap.']); return true; }
    } else if (E.state === 'tamp' && d2(wx, wy, E.D.x, E.D.y, ysc) < 64) {
      if (b.lock && !E.mine) return true;
      if (!at(w, E.spot.x, E.spot.y, 12)) { goTo(b, E.spot.x, E.spot.y); return true; }
      E.mine = true; b.lock = true; b.go = false; b.pose = 'dig'; b.yawT = 0.2; E.stampT = 0.45;
      const off = Math.min(Math.abs(E.beat), Math.abs(E.beat - 1.4)), ok = E.beat >= -0.2 && off < 0.48;
      E.G.sfx('dig', { x: E.D.x, y: E.D.y }); if (E.G.fx) E.G.fx.burst(E.D.x - 12, E.D.y + 4, 'dirt', 5, 3);
      if (ok) { E.good++; E.mud = E.good / 5; if (!E.talking && E.good < 5) E.say(E.bv, [['Yes!'], ['Again!'], ['Slap, stamp.'], ['One more!']][E.good - 1]); }
      else if (!E.talking && ++E.miss % 2 === 1) E.say(E.bv, [['With me. Wait for the slap.'], ['Slap... then stamp.']][(E.miss >> 1) % 2]);
      E.after(0.5, () => { if (E.state === 'tamp') release(E); });
      return true;
    } else if (E.state === 'reward' && E.step === 3 && E.roots && d2(wx, wy, E.larder.x, E.larder.y - 2, ysc) < 18) { if (!b.lock) { E.want2 = true; goTo(b, E.larder.x - 2, E.larder.y + 6); } return true; }
    return false;
  },
  things(E, out) {
    out.push(E.damT || (E.damT = { k: 3, x: E.D.x, y: E.D.y - 1, draw(ctx, sx, sy) { // the dam itself: logs and mud bank to bank, and a gap that fills
      const log = (x, y, l, c) => { px(ctx, sx + x, sy + y - 3, l, 4, c ? '#6c4a2a' : '#5a3c22'); px(ctx, sx + x, sy + y - 4, l, 1, '#a88048'); px(ctx, sx + x, sy + y + 1, l, 1, '#2e1e12'); px(ctx, sx + x + l - 1, sy + y - 3, 1, 3, '#e0c080'); };
      const tw = (performance.now() / 90) | 0;
      for (const side of [-1, 1]) { const x0 = side < 0 ? -29 : 10; log(x0, 0, 19, 1); log(x0 + 2, -4, 15, 0); log(x0 + (side < 0 ? 0 : 4), 4, 15, 0); px(ctx, sx + x0 + 3, sy - 9, 2, 2, '#6c4a2a'); px(ctx, sx + x0 + 12, sy - 9, 1, 2, '#58902c'); }
      // the gap: three places, filled as the branches arrive
      for (let i = 0; i < 3; i++) { if (i < E.placed) log(-10 + i * 7 - (i === 1 ? 1 : 0), i === 1 ? -3 : 1, 8, i & 1); else { px(ctx, sx - 9 + i * 7, sy - 2, 6, 6, '#2a6a8c'); px(ctx, sx - 9 + i * 7 + ((tw + i * 2) % 5), sy - 1 + (i & 1), 2, 1, '#e8f6ff'); px(ctx, sx - 9 + i * 7 + ((tw + i * 3 + 2) % 5), sy + 2, 2, 1, '#bfe8ff'); } }
      if (E.placed < 3) for (let k = 0; k < 5; k++) px(ctx, sx - 8 + ((tw + k * 4) % 19), sy + 6 + (k % 3), 2, 1, '#e8f6ff'); // white water below the gap
      const m = E.mud; if (m > 0) for (let i = -11; i <= 10; i++) if (hash2(i, 5, 9) < m) { px(ctx, sx + i, sy - 5, 1, 7, i % 3 ? '#4a3220' : '#6a4a2c'); if (i % 4 === 0) px(ctx, sx + i, sy - 6, 2, 1, '#7a5a38'); }
    } }));
    for (const s of E.sticks) if (!s.hidden) out.push(s); out.push(E.twig); if (E.roots) out.push(E.roots);
  },
  overlay(E, ctx, view) {
    if (E.gone || E.done) return;
    if (E.state === 'carry') { if (!E.carry) { for (const s of E.sticks) if (s.state === 'pile') ring(ctx, view, s.x, s.y - 2, 8); } else ring(ctx, view, E.gap.x, E.gap.y - 1, 12, '#bfe8ff'); }
    else if (E.state === 'tamp' && E.beat >= -0.2) { const p = E.beat / 1.4, [sx, sy] = view.fine(E.D.x, E.D.y); // a ring that closes on the dam with each slap
      ctx.fillStyle = '#fff6c0'; const r = 5 + (1 - Math.min(1, Math.max(0, p))) * 14; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ctx.globalAlpha = 0.35 + 0.6 * p; ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.55), 1, 1); } ctx.globalAlpha = 1; }
    else if (E.state === 'reward' && E.step === 3 && E.roots) ring(ctx, view, E.larder.x, E.larder.y - 3, 11);
  },
};

// ================================================================================================
// 2. The otter pup on the wrong bank. She will not ride a bear; she will follow a cub, if you swim
//    on the top side of her and break the current.
const OTTERS = {
  id: 'otters', first: 'play', leave: 230, back: 120,
  home: E => E.P,
  setup(E) {
    const sp = E.G.spots, w = E.w, P = E.P = { x: sp.pool[0], y: sp.pool[1] }, pd = w.S.world.ponds.find(q => Math.hypot(q[0] - P.x, q[1] - P.y) < 60) || [P.x, P.y, 118, 42];
    E.rx = pd[2]; E.ry = pd[3];
    E.top = { x: P.x - E.rx - 54, y: P.y - 26 }; E.foot = { x: P.x - E.rx + 14, y: P.y - 3 };    // the mud slide, west bank: long enough to be worth it
    E.west = { x: P.x - E.rx - 8, y: P.y + 27 }; E.east = { x: P.x + E.rx + 14, y: P.y + 6 };   // where the family waits; where the pup sits
    E.ot = [0, 1, 2, 3].map(i => E.actor('otter', E.top.x + i * 9, E.top.y + 14 + i * 5, { sh: 6, bh: 15, voice: 'muskrat', yaw: 0.2, ph: i * 0.27, cyc: i * 2.3, mode: 'slide' }));
    E.pup = E.actor('otterpup', E.east.x, E.east.y, { sh: 3, bh: 11, voice: 'duckling', yaw: 3 });
    E.fish = []; E.hum = 2; E.drift = 0; E.slides = 0; E.cubSlid = [0, 0]; E.mossWatch = 0; E.sl = null;
  },
  // the family's games go on whatever else is happening: up the bank, down the mud, round the pool
  slideLoop(E, o, dt) {
    const w = E.w, G = E.G; o.cyc += dt; const c = o.cyc % 9;
    if (c < 3.2) { o.pose = null; E.walk(o, E.top.x + (o === E.ot[0] ? 0 : 3), E.top.y, 30, dt); }
    else if (c < 4.2) { const u = (c - 3.2); o.x = E.top.x + (E.foot.x - E.top.x) * u; o.y = E.top.y + (E.foot.y - E.top.y) * u; o.yaw = 0.25; o.pose = 'slide'; o.mv = true; if (u > 0.9 && E.once('sp' + ((o.cyc / 9) | 0) + E.ot.indexOf(o))) { if (G.fx && E.onScreen(o)) G.fx.splash(E.foot.x + 6, E.foot.y, 0.6); if (E.onScreen(o)) G.sfx('plop', { x: o.x, y: o.y, vol: 0.5 }); } }
    else if (c < 6.6) { const a = (c - 4.2) / 2.4 * Math.PI; o.pose = 'swim'; E.walk(o, E.foot.x + 20 + Math.sin(a) * 26, E.foot.y + 8 + Math.sin(a * 2) * 8, 34, dt); }
    else { o.pose = E.w.kindAt(o.x, o.y) === 2 ? 'swim' : null; E.walk(o, E.west.x - 12, E.west.y + 6, 30, dt); }
  },
  gather(E, dt) { E.ot.forEach((o, i) => { const tx = E.west.x - 4 + i * 10, ty = E.west.y - 10 + (i % 2) * 7; if (E.walk(o, tx, ty, 34, dt)) { o.pose = E.talking ? 'talk' : null; E.face(o, E.lookAt ? E.lookAt.x : E.w.bear.x, E.lookAt ? E.lookAt.y : E.w.bear.y, dt); } else o.pose = E.w.kindAt(o.x, o.y) === 2 ? 'swim' : null; }); },
  // Moss stays on the home bank with the otters while the other two are in the water, and is not frightened by it
  mossWaits(E, dt, on) { const c = E.w.cubs[1], G = E.G; if (!on) { if (c.leadBy === 'wait') { c.lead = null; c.leadBy = null; if (c.poseBy === 'wait') { c.pose = null; c.poseBy = null; } } return; }
    takeCub(c, E.west.x - 16, E.west.y + 12, 'wait'); if (d2(c.x, c.y, c.lead.x, c.lead.y, E.w.ysc) < 5) { c.pose = 'sit+peer'; c.poseBy = 'wait'; } if (G.needs) { G.needs.add(c, 'fear', -dt * 0.3); G.needs.add(c, 'cold', -dt * 0.1); } },
  chorus(E, lines, o) { let t = (o && o.delay) || 0; lines.forEach((l, i) => { if (typeof l === 'number') { t += l; return; } t = E.say(E.ot[i % 4], [l], { delay: t + 0.15 }) - 0.9; }); E.talk = Math.max(E.talk, t + 0.9); },
  away(E) { release(E); freeCubs(E); OTTERS.mossWaits(E, 0, false); if (E.state === 'ferry') { E.pupHome = true; } E.once('aw', () => E.say(E.ot[0], E.state === 'slide' || E.state === 'reward' ? ['Come back! You\'ve a go left!'] : ["Don't go! She's still over there!"])); },
  back2(E) { delete E.flags.aw; E.say(E.ot[1], ['Bears are back!']); },
  idle(E, dt) {
    const w = E.w, G = E.G;
    if (E.state === 'play' || E.state === 'after' || E.gone) for (const o of E.ot) OTTERS.slideLoop(E, o, dt);
    for (const f of E.fish) if (f.vz !== undefined) { f.t += dt; const u = Math.min(1, f.t / 0.9); f.x = f.x0 + (f.x1 - f.x0) * u; f.y = f.y0 + (f.y1 - f.y0) * u; f.z = Math.sin(u * Math.PI) * 26; if (u >= 1) { f.vz = undefined; f.z = 0; G.sfx('thump', { x: f.x, y: f.y, vol: 0.3 }); } }
    if (E.pupHome && E.state !== 'done') { const p = E.pup; p.pose = w.kindAt(p.x, p.y) === 2 ? 'swim' : null; if (E.walk(p, E.east.x, E.east.y, 30, dt)) E.pupHome = false; }
    if (E.eatT > 0) E.eatT -= dt;
    // the mother on the slide: carried down the mud whatever she meant to do
    const S = E.sl; if (S) { const b = w.bear; S.t += dt; const u = Math.min(1, S.t / 0.9); b.x = E.top.x + (E.foot.x + 10 - E.top.x) * u; b.y = E.top.y + (E.foot.y + 2 - E.top.y) * u; b.yaw = b.yawT = 0.25; b.pose = 'lie'; b.go = false;
      if (u >= 1) { E.sl = null; if (G.fx) G.fx.splash(b.x + 4, b.y, 1.4); G.sfx('splash', { x: b.x, y: b.y }); release(E); b.tx = b.x; b.ty = b.y; E.slides++; if (G.needs) { G.needs.add(b, 'tired', -0.08); for (const c of w.cubs) G.needs.add(c, 'tired', -0.06); } } }
  },
  states: {
    play: {
      update(E, dt) {
        const d = E.dist(E.west); E.hum -= dt;
        if (d < 190 && E.hum < 0 && E.ot.some(o => E.onScreen(o))) { E.hum = 7; const o = E.ot[(E.t | 0) % 4]; E.say(o, E.once('p1') ? ['Wheee!'] : E.once('p2') ? ['My go!'] : E.once('p3') ? ['That was MY go.'] : E.once('p4') ? ['Again! Again!'] : []); }
        const p = E.pup; p.pose = 'talk'; if (E.dist(p) < 150 && E.onScreen(p) && E.once('pip')) E.say(p, ['...']);
        if ((d < 74 || E.dist(E.pup) < 50) && !E.w.bear.lock) E.go('ask');
      },
    },
    ask: {
      live: true,
      enter(E) { OTTERS.chorus(E, ['Bears!', 'BIG bears!', 'You! Can you swim?', "Pip's stuck.", "She's not stuck. She's scared.", 'She crossed, and now she won\'t come back.', "She won't ride. We tried.", "She'll follow a little one, though.", 'Swim over to her. Bring your loud one.', 'Go to her! Over there!'], { delay: 0.2 }); E.lookAt = null; },
      update(E, dt) { OTTERS.gather(E, dt); E.pup.pose = 'talk'; if (!E.talking || E.dist(E.pup) < 44) E.go('cross'); },
    },
    cross: { // get to her, with Bramble
      live: true,
      enter(E) { E.nag = 0; E.cT = 0; },
      update(E, dt) {
        const w = E.w, B = w.bear, p = E.pup, c0 = w.cubs[0]; OTTERS.gather(E, dt); p.pose = 'talk'; E.face(p, B.x, B.y, dt); E.cT += dt;
        const near = E.dist(p) < 46, c1 = w.cubs[1];
        if (near) takeCub(c0, p.x - 10, p.y + 5);
        OTTERS.mossWaits(E, dt, B.wet || near);
        if (near && d2(c0.x, c0.y, p.x, p.y, w.ysc) < 26) { E.say(p, ['...Hello.', 'Is he coming too?']); G_heart(E, p); E.go('ferry'); return; }
        if (E.cT > 15 && !E.talking && E.nag < 3) { E.cT = 0; E.nag++; E.say(E.ot[E.nag % 4], [['Over there! The far bank!'], ['Swim across! Go to her!'], ['She\'s waiting!']][E.nag - 1]); }
      },
    },
    ferry: { // back across, the cub in front, the mother on the top side
      live: true,
      enter(E) { E.drift = 0; E.fT = 0; E.warn = 0; E.after(1.2, () => OTTERS.chorus(E, ['Now bring her back!', 'Stay right beside her. The TOP side.', 'The water pulls. You break it.', 'Little swims! She is slow. Stay close!'])); },
      update(E, dt) {
        const w = E.w, B = w.bear, p = E.pup, c0 = w.cubs[0], G = E.G, ysc = w.ysc; OTTERS.gather(E, dt); E.fT += dt; E.warn -= dt;
        if (E.pupHome) { if (E.dist(p) < 46 && !E.talking) { E.pupHome = false; E.drift = 0; E.say(p, ['...Again?']); } return; }
        // Bramble swims just ahead of his mother; the pup keeps her nose on his tail
        const dir = Math.atan2((E.west.y - B.y) / ysc, E.west.x - B.x); takeCub(c0, B.x + Math.cos(dir) * 13, B.y + 9 + Math.sin(dir) * 5);
        OTTERS.mossWaits(E, dt, true);
        const follow = d2(c0.x, c0.y, p.x, p.y, ysc) < 60 && E.dist(p) < 70, inWater = w.kindAt(p.x, p.y) === 2;
        // she is small and slow in the water: swim short stretches and let her keep up
        const lee = !inWater || (B.y < p.y + 4 && E.dist(p) < 38);
        if (follow && lee) { p.pose = inWater ? 'swim' : null; if (d2(c0.x, c0.y, p.x, p.y, ysc) > 9) E.walk(p, c0.x + 6, c0.y + 5, inWater ? 17 : 34, dt); }
        else if (!follow) { p.pose = inWater ? 'swim' : 'talk'; if (E.warn < 0 && !E.talking && !inWater) { E.warn = 7; E.say(E.ot[2], [['Wait for her!'], ['Slowly! She\'s only little!']][(E.w2 = (E.w2 || 0) + 1) % 2]); } }
        // the current: it takes her unless the mother is close on her upstream (north) side
        if (inWater) { E.lee = lee;
          if (!lee) { p.pose = 'swim'; p.y += dt * 4; E.drift += dt; if (E.warn < 0 && !E.talking) { E.warn = 5; E.say(E.ot[0], [['Wait for her! Stay right beside her!'], ['Top side of her! You break the pull!'], ['Go back for her! Little swims!']][(E.w3 = (E.w3 || 0) + 1) % 3]); G.sfx('peep', { x: p.x, y: p.y }); } if (G.fx && Math.random() < dt * 3) G.fx.ripple(p.x, p.y, 0.4); }
          else E.drift = Math.max(0, E.drift - dt * 1.5);
          if (E.drift > 7) { E.pupHome = true; E.drift = 0; G.sfx('peep', { x: p.x, y: p.y }); E.say(p, ['Too fast!']); E.say(E.ot[1], ["It's all right! Try again.", 'Stay just above her this time.'], { delay: 1.2 }); freeCubs(E); return; } }
        if (!inWater && (d2(p.x, p.y, E.west.x, E.west.y, ysc) < 48 || p.x < E.P.x - E.rx * 0.8)) { freeCubs(E); E.go('home'); }
      },
    },
    home: {
      live: true,
      enter(E) { OTTERS.mossWaits(E, 0, false); E.lookAt = E.pup; OTTERS.chorus(E, ['PIP!', "She's back! She's back!", 'You great daft pup.', 'Sorry.', 0.5, 'Bears! You get a go. Everyone gets a go.', 'Top of the mud. Climb up!'], { delay: 0.3 }); const G = E.G; if (G.fx) { G.fx.heart(E.pup.x, E.pup.y, 10); G.fx.burst(E.pup.x, E.pup.y - 4, 'star', 8, 8); for (const o of E.ot) G.fx.heart(o.x, o.y, 12); } if (G.music) G.music('nod'); if (G.needs) for (const c of [E.w.bear, ...E.w.cubs]) G.needs.add(c, 'cold', -0.5); E.pup.voice = 'duckling'; },
      update(E, dt) { OTTERS.gather(E, dt); const p = E.pup; p.pose = 'talk'; E.walk(p, E.west.x + 6, E.west.y + 2, 20, dt); if (!E.talking) { E.lookAt = null; E.go('slide'); } },
    },
    slide: { // the second game, and it is only a game
      live: true,
      enter(E) { E.sT = 0; E.nag = 0; E.cubT = 0; },
      update(E, dt) {
        const w = E.w, B = w.bear, G = E.G, [c0, c1] = w.cubs, ysc = w.ysc; E.sT += dt;
        E.ot.forEach((o, i) => { if (i < 2) OTTERS.slideLoop(E, o, dt); else { const tx = E.west.x - 6 + i * 9, ty = E.west.y - 4; if (E.walk(o, tx, ty, 30, dt)) { o.pose = E.talking ? 'talk' : null; E.face(o, B.x, B.y, dt); } } });
        const p = E.pup; if (E.walk(p, E.west.x + 8, E.west.y + 4, 20, dt)) p.pose = null;
        if (E.wantSlide && at(w, E.top.x, E.top.y + 2, 9) && !B.lock && !E.sl) { E.wantSlide = false; E.mine = true; B.lock = true; E.sl = { t: 0 }; G.sfx('squeak', { x: B.x, y: B.y, vol: 0.5 }); if (E.once('first')) E.say(E.ot[2], ['GO!']); }
        // the cubs take turns. Bramble at once; Moss when he has watched enough
        E.cubT -= dt;
        [c0, c1].forEach((c, i) => {
          const S = c._sl;
          if (S) { S.t += dt; const u = Math.min(1, S.t / 0.8); c.x = E.top.x + (E.foot.x + 4 - E.top.x) * u; c.y = E.top.y + 3 + (E.foot.y + 4 - E.top.y - 3) * u; c.pose = 'lie'; c.poseBy = 'event'; c.lead = { x: c.x, y: c.y }; c.leadBy = 'event'; if (u >= 1) { c._sl = null; E.cubSlid[i]++; if (G.fx) G.fx.splash(c.x + 3, c.y, 0.7); G.sfx('plop', { x: c.x, y: c.y }); c.pose = null; c.poseBy = null; c.lead = null; c.leadBy = null; if (i === 1 && E.once('mossdid')) { OTTERS.chorus(E, ['HE DID IT!', 'The small one!', 'Again, small one!']); if (G.fx) G.fx.heart(c.x, c.y, 10); } } return; }
          const ready = i === 0 ? E.slides > 0 || E.sT > 14 : E.cubSlid[0] >= 2 && E.slides > 0 || E.sT > 40;
          if (ready && E.cubSlid[i] < (i ? 1 : 3) && E.cubT < 0 && !c0._sl && !c1._sl && !E.sl) { if (leadCub(c, E.top.x + 2, E.top.y + 3) && d2(c.x, c.y, E.top.x + 2, E.top.y + 3, ysc) < 6) { c._sl = { t: 0 }; E.cubT = 2.5; G.sfx('squeak', { x: c.x, y: c.y, vol: 0.7 }); } }
          else if (c.leadBy === 'event' && !c._sl && !ready) { c.lead = null; c.leadBy = null; }
        });
        if (E.cubSlid[0] >= 1 && E.cubSlid[1] === 0 && E.once('mosswait')) E.say(E.ot[3], ["That one's very small.", 0.3], { delay: 1 }), E.say(E.ot[2], ['Shh.'], { delay: 3 }), E.say(E.ot[3], ['Well, he IS.'], { delay: 4.6 }), E.say(E.ot[1], ["He's thinking about it. Go on, small one!"], { delay: 6.4 });
        if (E.sT > 13 && !E.slides && !E.talking && E.nag < 3) { E.sT = 0; E.nag++; E.say(E.ot[3], [['Top of the mud! Climb up!'], ['Up there, where it shines. Go!'], ["You'll like it. Everyone likes it."]][E.nag - 1]); }
        if ((E.slides >= 1 && E.cubSlid[0] >= 1 && E.cubSlid[1] >= 1 && !E.sl && !c0._sl && !c1._sl) || (E.slides >= 1 && E.sT > 60)) { freeCubs(E); E.go('reward'); }
      },
    },
    reward: {
      live: true,
      enter(E) { const G = E.G, w = E.w; OTTERS.chorus(E, ['Fish for the bears!', 'CATCH!', 'There. All yours. Eat!'], { delay: 0.6 });
        E.spot = { x: E.west.x - 22, y: E.west.y + 22 }; E.after(1.6, () => { for (let i = 0; i < 3; i++) { const f = fishT(E.foot.x + 12, E.foot.y + 6); Object.assign(f, { x0: f.x, y0: f.y, x1: E.spot.x + (i - 1) * 9, y1: E.spot.y + (i & 1) * 4, t: -i * 0.3, vz: 1 }); E.fish.push(f); } G.sfx('splash', { x: E.foot.x, y: E.foot.y, vol: 0.6 }); }); E.step = 0; },
      update(E, dt) {
        const w = E.w, B = w.bear; OTTERS.gather(E, dt); const p = E.pup; if (E.walk(p, E.west.x + 8, E.west.y + 4, 20, dt)) p.pose = null;
        if (E.step === 0 && E.fish.length && E.fish.every(f => f.vz === undefined) && (E.want2 || d2(B.x, B.y, E.spot.x, E.spot.y, w.ysc) < 10) && at(w, E.spot.x - 2, E.spot.y + 6, 11) && !B.lock) { E.want2 = false; E.step = 1; E.t = 0; feast(E, E.spot.x, E.spot.y + 6, 0.45); }
        if (E.step === 1 && E.t > 1.5) E.fish.length = 0;
        if (E.step === 1 && E.t > 2.9) E.go('lore');
        if (E.step === 0 && E.t > 20 && !E.talking && E.once('fnag')) E.say(E.ot[0], ['The fish! On the bank! Eat them!']);
      },
    },
    lore: {
      live: true,
      enter(E) { OTTERS.chorus(E, ['We go up to the lake every year.', 'The fishing up there.', "You'd not believe.", 'Fish like logs.', 'Bigger.', "We'd have gone by now, only SOMEONE crossed the river.", 0.4, 'Up the stream, bears. It goes all the way.', "Don't leave it. See you at the lake!"], { delay: 0.5 }); E.say(E.pup, ['Sorry.'], { delay: 13.2 }); E.say(E.pup, ['Bye, big. Bye, littles.'], { delay: E.talk + 0.3 }); },
      update(E, dt) { OTTERS.gather(E, dt); E.pup.pose = 'talk'; if (!E.talking) { E.G.note('otters', 'The otter pup'); E.done = true; E.pup.mode = 'slide'; E.go('after'); } },
    },
    after: { update(E, dt) { const p = E.pup; p.pose = null; E.walk(p, E.west.x + 4 + Math.sin(E.t * 0.4) * 10, E.west.y + 4, 14, dt); } },
  },
  tap(E, wx, wy) {
    const w = E.w, b = w.bear, ysc = w.ysc; if (E.gone || E.done || (E.G.needs && E.G.needs.open)) return false;
    if ((E.state === 'ask' || E.state === 'cross') && d2(wx, wy, E.pup.x, E.pup.y - 4, ysc) < 22) { if (!b.lock) goTo(b, E.pup.x - 18, E.pup.y + 2); return true; }
    if (E.state === 'ferry' && d2(wx, wy, E.west.x, E.west.y, ysc) < 34) { if (!b.lock) goTo(b, E.west.x + 6, E.west.y - 6); return true; }
    if (E.state === 'slide' && d2(wx, wy, E.top.x, E.top.y - 2, ysc) < 22) { if (!b.lock && !E.sl) { E.wantSlide = true; goTo(b, E.top.x, E.top.y + 2); } return true; }
    if (E.state === 'reward' && E.step === 0 && E.fish.length && d2(wx, wy, E.spot.x, E.spot.y - 2, ysc) < 22) { if (!b.lock) { E.want2 = true; goTo(b, E.spot.x - 2, E.spot.y + 6); } return true; }
    return false;
  },
  things(E, out) {
    out.push(E.mudT || (E.mudT = { k: 3, x: E.top.x, y: E.top.y - 6, draw(ctx, sx, sy) { // the slide: a shining lick of mud from the bank down to the water
      const dx = E.foot.x - E.top.x, dy = E.foot.y - E.top.y; for (let i = 0; i <= 20; i++) { const u = i / 20, x = sx + dx * u, y = sy + 6 + dy * u, wdt = 7 - u * 2; px(ctx, x - wdt / 2, y, wdt, 2, i % 5 === 2 ? '#8a6a44' : '#5e4228'); if (i % 4 === 1) px(ctx, x - 1, y, 2, 1, '#c8a878'); }
    } }));
    for (const f of E.fish) out.push(f);
  },
  overlay(E, ctx, view) {
    if (E.gone || E.done) return;
    if (E.state === 'ask' || E.state === 'cross') ring(ctx, view, E.pup.x, E.pup.y - 4, 10);
    else if (E.state === 'ferry') { ring(ctx, view, E.west.x, E.west.y - 2, 13, '#bfe8ff');
      // the pull of the water, drawn on it; and the quiet patch below the mother
      const t = view.t, P = E.P; ctx.fillStyle = '#e8f6ff';
      for (let i = 0; i < 26; i++) { const x = P.x - E.rx * 0.8 + hash2(i, 1, 4) * E.rx * 1.6, y0 = P.y - E.ry * 0.7 + ((hash2(i, 2, 4) * E.ry * 1.4 + t * 16) % (E.ry * 1.4)); if (((x - P.x) / E.rx) ** 2 + ((y0 - P.y) / E.ry) ** 2 > 0.8) continue; const b = E.w.bear; if (y0 > b.y && y0 < b.y + 34 && Math.abs(x - b.x) < 26) continue; const [sx, sy] = view.fine(x, y0); ctx.globalAlpha = 0.45; ctx.fillRect(Math.round(sx), Math.round(sy), 1, 3); }
      ctx.globalAlpha = 1; }
    else if (E.state === 'slide' && !E.sl) ring(ctx, view, E.top.x, E.top.y - 2, 11);
    else if (E.state === 'reward' && E.step === 0 && E.fish.length) ring(ctx, view, E.spot.x, E.spot.y - 2, 13);
  },
};
function G_heart(E, e) { if (E.G.fx) E.G.fx.heart(e.x, e.y, 10); }

// ================================================================================================
// 3. The honey tree. A woodpecker who cannot get in; a bear who can; bees who mind.
const HONEY = {
  id: 'honey', first: 'drum', leave: 260, back: 120,
  home: E => (E.state === 'bees' || E.state === 'water' || E.state === 'lore' ? E.w.bear : E.state === 'ask' || E.state === 'lead' ? E.wp : E.T),
  setup(E) {
    const sp = E.G.spots, w = E.w; let tr = null, bd = 150;
    for (const t of w.trees) { const d = Math.hypot(t.x - sp.honeyTree[0], (t.y - sp.honeyTree[1]) / w.ysc); if (d < bd && t.s.rad > 5 && t.y < sp.honeyTree[1] + 14) { bd = d; tr = t; } }
    E.T = tr ? { x: tr.x, y: tr.y, rad: tr.s.rad } : { x: sp.honeyTree[0], y: sp.honeyTree[1], rad: 8, none: true };
    const path = (w.S.world.paths || []).find(p => p.length <= 4 && Math.hypot(p[p.length - 1][0] - sp.honeyTree[0], p[p.length - 1][1] - sp.honeyTree[1]) < 120);
    E.fork = path ? { x: path[0][0], y: path[0][1] } : { x: E.T.x + 240, y: E.T.y - 100 };
    E.wp = E.actor('woodpecker', E.fork.x + 8, E.fork.y - 12, { sh: 2, bh: 13, voice: 'bird', z: 10, yaw: 2.6 });
    E.base = { x: E.T.x + 1, y: E.T.y + 5 }; E.hole = tr && tr.s.cBot ? clamp(tr.s.cBot - 16, 12, 26) : 22; E.h = 0; E.side = 0; E.tear = 0; E.bees = []; E.comb = null; E.hum = 3; E.sting = 0; E.wetT = 0; E.sticky = 0;
    E.G.spots.honeyAt = E.T;
  },
  fly(E, x, y, dt, sp = 60) { const j = E.wp; if (E.walk(j, x, y, sp, dt)) { j.z = Math.max(7, j.z - dt * 30); j.pose = null; return true; } j.z = Math.min(18, j.z + dt * 40); j.pose = 'fly'; return false; },
  away(E) { if (E.state === 'climb' || E.state === 'tear') return; release(E); E.once('aw', () => E.say(E.wp, ['The honey! This way! ...Bear?'])); },
  back2(E) { delete E.flags.aw; if (E.state !== 'bees' && E.state !== 'water') E.say(E.wp, ['There you are. Come on.']); },
  idle(E, dt) {
    const w = E.w, b = w.bear, G = E.G;
    if (E.eatT > 0) E.eatT -= dt;
    if (E.sticky > 0) E.sticky -= dt;
    if (E.comb && E.comb.held) { E.comb.x = b.x + Math.cos(b.yaw) * 13; E.comb.y = b.y + 0.6 + Math.sin(b.yaw) * 5; E.comb.z = 9; }
    // the bees: a cloud that wants the bear
    if (E.bees.length) { const tx = E.beeHome ? E.T.x : b.x, ty = (E.beeHome ? E.T.y - E.hole : b.y - 10);
      for (const q of E.bees) { q.a += dt * (4 + q.s * 5); const r = 7 + q.s * 13; q.x += (tx + Math.cos(q.a) * r - q.x) * Math.min(1, dt * (E.beeHome ? 1.2 : 2.4 + q.s * 2)); q.y += (ty + Math.sin(q.a * 1.3) * r * 0.6 - q.y) * Math.min(1, dt * (E.beeHome ? 1.2 : 2.4 + q.s * 2)); }
      if (E.beeHome && (E.beeT += dt) > 6) E.bees.length = 0;
      E.bz = (E.bz || 0) - dt; if (E.bz < 0 && E.bees.length) { E.bz = 0.45; G.sfx('buzz', { x: E.bees[0].x, y: E.bees[0].y, vol: E.beeHome ? 0.4 : 1 }); } }
  },
  states: {
    drum: {
      update(E, dt) {
        const j = E.wp, d = E.dist(E.fork); j.pose = (E.t % 3) < 0.9 ? 'idle' : null; E.hum -= dt;
        if (d < 200 && E.hum < 0) { E.hum = 6; if (E.onScreen(j, -30)) for (let i = 0; i < 5; i++) E.after(i * 0.09, () => E.G.sfx('step', { x: j.x, y: j.y, vol: 1 })); if (E.onScreen(j) && E.once('d1')) E.say(j, ['Tk-tk-tk-tk. Hopeless.']); }
        if (d < 70 && !E.w.bear.lock) E.go('ask');
      },
    },
    ask: {
      live: true,
      enter(E) { E.say(E.wp, ['You! Bear! You like honey.', "Course you do. You're a bear.", "There's a tree. Full of it. To the top.", "I've been at it since the thaw. Wrong beak.", 'You, though. You have paws.', 'Follow me. Follow the hum.'], { delay: 0.2 }); },
      update(E, dt) { HONEY.fly(E, E.fork.x - 14, E.fork.y - 4, dt); E.face(E.wp, E.w.bear.x, E.w.bear.y, dt); if (!E.talking) E.go('lead'); },
    },
    lead: {
      live: true,
      enter(E) { E.wait = 0; E.leg = 0; },
      update(E, dt) {
        const j = E.wp, B = E.w.bear, far = E.dist(j) > 84 && E.dist(B, E.T) > E.dist(j, E.T);
        if (far) { HONEY.fly(E, j.x, j.y, dt); E.face(j, B.x, B.y, dt); E.wait += dt; if (E.wait > 5 && !E.talking) { E.wait = 0; E.say(j, [['This way!'], ['Can you hear it? Follow!'], ['Honey, bear. HONEY.']][(E.n1 = (E.n1 || 0) + 1) % 3]); } return; }
        if (E.dist(j, E.T) < 150 && E.once('l1')) E.say(j, ['Old tree, this. Older than the bend in the stream.', 'My grandmother drummed on it.'], { delay: 0.3 });
        if (HONEY.fly(E, E.T.x + 16, E.T.y + 12, dt, 46) && E.dist(E.T) < 60) E.go('climb');
      },
    },
    climb: { // left paw, right paw
      live: true,
      enter(E) { E.say(E.wp, ['Up there. See the hollow? Hear them?', 'Climb! Touch one side of the trunk, then the other.', 'Left paw, right paw.'], { delay: 0.3 }); E.h = 0; E.side = 0; E.nag = 0; E.cT = 0; },
      update(E, dt) {
        const j = E.wp, b = E.w.bear, G = E.G; HONEY.fly(E, E.T.x + 18, E.T.y + 10, dt); E.cT += dt;
        if (E.mine) { b.x = E.base.x; b.y = E.base.y; b.z = (b.z || 0) + (E.h * E.hole - (b.z || 0)) * Math.min(1, dt * 7); b.pose = 'reach'; b.yaw = b.yawT = -1.57; b.go = false;
          if (E.h < 1 && E.cT > 4 && b.z > 3) { E.h = Math.max(0, E.h - dt * 0.05); } // she slips back a little if left hanging
          if (E.h >= 1 && Math.abs(b.z - E.hole) < 2) E.go('tear'); }
        if (E.cT > 12 && !E.talking && E.nag < 3) { E.cT = 0; E.nag++; E.say(j, E.mine ? [['Other paw! Left, right, left.'], ['One side. Then the other.']][E.nag % 2] : ['The trunk! Paws on the trunk!']); }
        E.w.cubs.forEach((c, i) => leadCub(c, E.T.x + (i ? 16 : -16), E.T.y + 12 + i * 2)); for (const c of E.w.cubs) if (c.leadBy === 'event' && d2(c.x, c.y, c.lead.x, c.lead.y, E.w.ysc) < 5) { c.pose = 'sit+peer'; c.poseBy = 'event'; }
      },
    },
    tear: {
      live: true,
      enter(E) { E.say(E.wp, ["That's it! The hollow!", 'Tear it open! Claw it! Claw, claw, claw!']); E.tear = 0; E.cT = 0; },
      update(E, dt) {
        const j = E.wp, b = E.w.bear; HONEY.fly(E, E.T.x + 18, E.T.y + 10, dt); b.x = E.base.x; b.y = E.base.y; b.z = E.hole; b.go = false; if (b.pose !== 'swipe') b.pose = 'reach'; E.cT += dt;
        if (E.cT > 10 && !E.talking && E.once('tn')) E.say(j, ['The hollow! Where it glows! Claw at it!']);
        if (E.tear >= 5) E.go('bees');
      },
    },
    bees: { // run for the water
      live: true,
      enter(E) {
        const G = E.G, w = E.w, b = w.bear; hush(E, E.wp); E.say(E.wp, ['Honey! You did it! You... oh.', 'BEES.', 'RUN! Follow me! Into the stream!'], { delay: 0.1 });
        for (let i = 0; i < 48; i++) E.bees.push({ x: E.T.x + (Math.random() - 0.5) * 8, y: E.T.y - E.hole, a: Math.random() * TAU, s: Math.random() }); E.beeHome = false; E.beeT = 0;
        E.comb = lump(b.x, b.y, '#e8a820', '#ffe070', '#b87010'); E.comb.held = true;
        freeCubs(E); E.wat = nearestWater(w, E.fork.x, E.fork.y) || [E.fork.x + 140, E.fork.y]; E.past = false; E.sting = 2.2; E.wetT = 0; E.down = true; E.rT = 0; // back down the spur path: a straight line to the stream runs into the trees
      },
      update(E, dt) {
        const w = E.w, b = w.bear, G = E.G, j = E.wp;
        if (E.down) { b.z = Math.max(0, (b.z || 0) - dt * 70); b.pose = 'reach'; if (b.z <= 0) { E.down = false; release(E); if (G.fx) G.fx.dust(b.x, b.y, 4); G.sfx('thump', { x: b.x, y: b.y }); for (const c of w.cubs) c.called = 4; } return; }
        if (!E.past && d2(b.x, b.y, E.fork.x, E.fork.y, w.ysc) < 60) E.past = true;
        { const gx = E.past ? E.wat[0] : E.fork.x, gy = E.past ? E.wat[1] : E.fork.y, dx = gx - b.x, dy = (gy - b.y) / w.ysc, d = Math.hypot(dx, dy) || 1, k = Math.min(d, 52); E.guide = { x: b.x + dx / d * k, y: b.y + dy / d * k * w.ysc }; HONEY.fly(E, E.guide.x, E.guide.y - 6, dt, 110); }
        E.rT += dt;
        for (const c of w.cubs) if (c.called <= 0.5 && E.dist(c) > 40) c.called = 2;
        E.sting -= dt; if (E.sting < 0 && !b.wet) { E.sting = 2.6; const c = w.cubs[(E.rT | 0) % 2]; G.sfx('squeak', { x: c.x, y: c.y, vol: 0.7 }); if (G.fx) G.fx.burst(c.x, c.y - 6, 'star', 2, 6); if (G.needs) G.needs.add(c, 'fear', 0.05); }
        if (E.rT > 7 && !E.talking && !b.wet) { E.rT = 0; E.say(j, [['This way! Follow me! The water!'], ['Back down the path! To the stream!'], ['Keep running! After me!']][(E.n2 = (E.n2 || 0) + 1) % 3]); }
        if (b.wet) { E.wetT += dt; if (E.once('in')) E.say(j, ['Stay in! Right in! They hate it.']); } else E.wetT = Math.max(0, E.wetT - dt * 0.5);
        if (E.wetT > 3.6) { E.beeHome = true; E.beeT = 0; E.go('water'); }
      },
    },
    water: { // safe, and she kept hold of the comb
      live: true,
      enter(E) { const G = E.G; E.say(E.wp, ['There. They give up. They always do.', 'And look. You kept hold of it!', 'Clever bear. Out you come. Eat!'], { delay: 0.8 }); E.step = 0; if (G.needs) for (const c of E.w.cubs) G.needs.add(c, 'fear', -0.3); },
      update(E, dt) {
        const w = E.w, b = w.bear, G = E.G, j = E.wp; HONEY.fly(E, b.x - 20, b.y - 4, dt, 50); E.face(j, b.x, b.y, dt);
        if (E.step === 0 && !b.wet && !b.moving && E.t > 2.5 && !b.lock) { E.step = 1; E.t = 0; const c = E.comb; c.held = false; c.x = b.x + Math.cos(b.yaw) * 12; c.y = b.y + 3; c.z = 0; feast(E, c.x, c.y + 3, 0.6); E.sticky = 60; if (G.needs) for (const c2 of w.cubs) G.needs.add(c2, 'tired', -0.1); }
        if (E.step === 0 && E.t > 16 && !E.talking && E.once('out')) E.say(j, ['Out of the water, and stand still. Then eat.']);
        if (E.step === 1 && E.t > 1.6) E.comb = null;
        if (E.step === 1 && E.t > 3) E.go('lore');
      },
    },
    lore: {
      live: true,
      enter(E) { E.say(E.wp, ['Sticky. All three of you. Good.', "I'll have what's left in the tree. Fair's fair.", 'That tree was old when the lake was young. So they say.', 'Everything up here drinks from the same water.', "You're late going up. The stream doesn't mind.", 'And here you are, back beside it.', 'Follow it. Up. I\'d come, but. Bees.'], { delay: 0.5 }); },
      update(E, dt) { const j = E.wp, b = E.w.bear; HONEY.fly(E, j.x, j.y, dt); E.face(j, b.x, b.y, dt); if (!E.talking) { E.G.note('honey', 'The honey tree'); E.done = true; E.go('off'); } },
    },
    off: { update(E, dt) { const j = E.wp; if (HONEY.fly(E, E.T.x + 14, E.T.y + 8, dt, 70)) { j.z = E.hole - 6; j.pose = (E.t % 2) < 1 ? 'idle' : null; } } },
  },
  tap(E, wx, wy) {
    const w = E.w, b = w.bear, ysc = w.ysc, G = E.G; if (E.gone || E.done || (G.needs && G.needs.open)) return false;
    if (E.state === 'climb' && Math.abs(wx - E.T.x) < 34 && wy > E.T.y - 70 && wy < E.T.y + 22) {
      if (b.lock && !E.mine) return true;
      if (!E.mine) { if (!at(w, E.base.x, E.base.y, 12)) { goTo(b, E.base.x, E.base.y); return true; } E.mine = true; b.lock = true; b.go = false; E.side = 0; }
      const s = wx < E.T.x ? -1 : 1; E.cT = 0;
      if (s !== E.side) { E.side = s; E.h = Math.min(1, E.h + 0.14); G.sfx('step', { x: b.x, y: b.y, vol: 1 }); if (G.fx) G.fx.burst(E.T.x + s * 5, E.T.y - b.z, 'dirt', 2, b.z + 8); }
      else if (!E.talking) E.say(E.wp, ['Other paw! The other side!']);
      return true;
    }
    if (E.state === 'tear' && Math.abs(wx - E.T.x) < 36 && wy > E.T.y - 80 && wy < E.T.y + 22) { E.tear++; E.cT = 0; b.pose = 'swipe'; E.after(0.3, () => { if (E.state === 'tear') b.pose = 'reach'; }); G.sfx('dig', { x: b.x, y: b.y }); if (G.fx) G.fx.burst(E.T.x, E.T.y - 4, 'dirt', 5, E.hole + 14); return true; }
    if (E.state === 'bees' && !E.down && w.kindAt(wx | 0, wy | 0) === 2) return false; // a tap on water is just a walk to it
    return false;
  },
  things(E, out) {
    out.push(E.holeT || (E.holeT = { k: 3, x: E.T.x, y: E.T.y + 1, draw(ctx, sx, sy) { // the hollow, and what runs out of it
      const y = sy - E.hole - 16; px(ctx, sx - 3, y, 6, 7, '#1a0f0a'); px(ctx, sx - 2, y - 1, 4, 1, '#1a0f0a'); px(ctx, sx - 4, y + 1, 1, 5, '#3a2416');
      if (E.tear > 0 || E.done || E.state === 'bees' || E.state === 'water' || E.state === 'lore' || E.state === 'off') { px(ctx, sx - 2, y + 2, 4, 4, '#e8a820'); px(ctx, sx - 1, y + 2, 2, 1, '#ffe070'); const n = Math.min(10, 2 + E.tear * 2); for (let i = 0; i < n; i++) px(ctx, sx - 1 + (i % 2), y + 7 + i, 1, 1, i % 3 ? '#e8a820' : '#ffe070'); }
    } }));
    if (E.comb) out.push(E.comb);
  },
  overlay(E, ctx, view) {
    const w = E.w;
    if (E.bees.length) { ctx.globalAlpha = 1; for (let i = 0; i < E.bees.length; i++) { const q = E.bees[i], [sx, sy] = view.fine(q.x, q.y); if (sx < 0 || sx > view.W || sy < 0 || sy > view.H) continue; ctx.fillStyle = '#201408'; ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1); ctx.fillStyle = '#ffd040'; ctx.fillRect(Math.round(sx) + (i & 1), Math.round(sy), 1, 1); if ((i + ((view.t * 12) | 0)) % 3 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 1); } } }
    if (E.sticky > 0) { ctx.fillStyle = '#ffd040'; ctx.globalAlpha = Math.min(1, E.sticky / 6); for (const e of [w.bear, ...w.cubs]) { const k = e === w.bear ? 12 : 6, [sx, sy] = view.fine(e.x + Math.cos(e.yaw) * k, e.y - (e === w.bear ? 9 : 5) + Math.sin(e.yaw) * k * 0.3); ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1); ctx.fillRect(Math.round(sx), Math.round(sy) + 1, 1, 1); } ctx.globalAlpha = 1; }
    if (E.gone || E.done) return;
    if (E.state === 'climb') { const s = E.side <= 0 ? 1 : -1; if (!E.mine) ring(ctx, view, E.T.x, E.T.y - 6, 12); else { ring(ctx, view, E.T.x + s * 13, E.T.y - 10 - E.h * E.hole, 6); const [sx, sy] = view.fine(E.T.x - s * 13, E.T.y - 10 - E.h * E.hole); ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff6c0'; ctx.fillRect(Math.round(sx) - 1, Math.round(sy), 3, 1); ctx.globalAlpha = 1; } }
    else if (E.state === 'tear') ring(ctx, view, E.T.x, E.T.y - E.hole - 13, 8, '#ffd040');
    else if (E.state === 'bees' && !E.down && !w.bear.wet) { ring(ctx, view, E.wat[0], E.wat[1], 14, '#bfe8ff'); if (E.guide && d2(E.guide.x, E.guide.y, E.wat[0], E.wat[1], w.ysc) > 30) ring(ctx, view, E.guide.x, E.guide.y, 9, '#bfe8ff'); }
  },
};


// ================================================================================================
// A cub's own moment: Bramble and the hollow log. A squirrel scolds from her log beside the trail,
// goes in one end and out the other; Bramble goes in after her and does not come out. His back end
// does all the talking. The mother puts her shoulder to the log (touch it) and he comes loose.
// Plain bubbles: this is not a story, it is a thing that happened to Bramble.
function plain(E, e, lines, o = {}) { // E.say, without the gold ring
  let at = o.delay || 0, said = 0;
  for (const l of [].concat(lines)) { if (typeof l === 'number') { at += l; continue; } at = E.G.say(e, l, { delay: at + (said ? 0.3 : 0), ring: false, dur: clamp(1.2 + l.length * 0.07, 1.4, 5) }); said = 1; }
  E.talk = Math.max(E.talk, at); if (E.G.hush) E.G.hush(at + 3); return at;
}
function drawHollow(ctx, sx, sy) {
  const x = Math.round(sx + (this.of.jx || 0)), y = Math.round(sy - (this.y - this.of.y));
  // drawn twice: whole, and then (in front of whoever is in it) everything but the near half of the mouth
  if (this.cover) { ctx.save(); ctx.beginPath(); ctx.rect(x - 24, y - 16, 42, 20); ctx.clip(); }
  px(ctx, x - 21, y - 12, 40, 12, '#2a1810');                                  // outline
  px(ctx, x - 20, y - 11, 38, 10, '#6c4a2a'); px(ctx, x - 20, y - 11, 38, 2, '#a07a44'); px(ctx, x - 20, y - 9, 38, 1, '#8a6238'); px(ctx, x - 20, y - 3, 38, 2, '#4a3018');
  for (const [bx, bl] of [[-16, 7], [-5, 10], [8, 6]]) px(ctx, x + bx, y - 7, bl, 1, '#4a3018');   // bark
  for (const [bx, bl] of [[-12, 5], [2, 7]]) px(ctx, x + bx, y - 5, bl, 1, '#553a20');
  px(ctx, x - 15, y - 12, 9, 2, '#5c8a34'); px(ctx, x - 13, y - 13, 5, 1, '#7aa844'); px(ctx, x + 1, y - 12, 6, 1, '#5c8a34'); // moss on top
  px(ctx, x - 22, y - 10, 2, 8, '#2a1810'); px(ctx, x - 21, y - 9, 1, 6, '#4a3018');                // the far end, in shadow
  // the near end: a ring of pale wood round the dark
  for (let j = -6; j <= 6; j++) { const hw = Math.round(4.6 * Math.sqrt(1 - (j / 6.6) ** 2)); px(ctx, x + 18 - hw, y - 6 + j, hw * 2 + 1, 1, '#2a1810'); }
  for (let j = -5; j <= 5; j++) { const hw = Math.round(3.6 * Math.sqrt(1 - (j / 5.6) ** 2)); px(ctx, x + 18 - hw, y - 6 + j, hw * 2 + 1, 1, j < -2 ? '#e0c080' : '#c9a36a'); }
  for (let j = -4; j <= 4; j++) { const hw = Math.round(2.3 * Math.sqrt(1 - (j / 4.4) ** 2)); px(ctx, x + 18 - hw, y - 6 + j, hw * 2 + 1, 1, '#140c08'); }
  if (this.cover) ctx.restore();
}
const HOLLOW = {
  id: 'hollowlog', quiet: true, first: 'wait', leave: 250, back: 110,
  home: E => E.L,
  setup(E) {
    const L = E.L = { x: HLOG[0], y: HLOG[1] };
    E.log = { k: 3, x: L.x, y: L.y - 1, jx: 0, draw: drawHollow }; E.log.of = E.log; E.cover = { k: 3, x: L.x, y: L.y + 0.6, of: E.log, cover: true, draw: drawHollow };
    E.mouth = { x: L.x + 22, y: L.y };                  // where a cub goes in (and stops)
    E.shove = { x: L.x - 34, y: L.y + 1 };                  // where she stands to put her shoulder to it
    E.sq = E.actor('squirrel', L.x - 9, L.y - 1, { sh: 0, bh: 22, voice: 'squirrel', z: 11, yaw: 0.5 });
    E.heaves = 0; E.hv = 0; E.wob = 0; E.self = 0; E.cool = 0; E.nagT = 0; E.sqT = 0;
  },
  // the squirrel goes somewhere at a hop; z is her height off the ground (the top of the log is 11)
  hop(E, x, y, z, dt, sp = 70) { const q = E.sq, there = E.walk(q, x, y, sp, dt); q.z += clamp(z - q.z, -dt * 60, dt * 60); q.pose = there ? null : 'walk'; return there && Math.abs(q.z - z) < 1; },
  // he is in the log to the shoulders: only the back half of him shows, and it is busy
  hold(E, out = 0) { const c = E.w.cubs[0], m = E.mouth; c.x = m.x + out; c.y = m.y; c.z = 0; c.yaw = Math.PI; c.lead = { x: c.x, y: c.y }; c.leadBy = 'log'; c.called = 0; c.stray = null; c.pose = 'dig'; c.poseBy = 'log'; },
  // Moss, at the bottom of all this, with his head on one side
  moss(E) { const c = E.w.cubs[1], m = E.mouth; if (c.called > 0) return; if (leadCub(c, m.x - 15, m.y + 15, 'log')) { if (d2(c.x, c.y, c.lead.x, c.lead.y, E.w.ysc) < 5) { c.pose = 'sit+peer'; c.poseBy = 'log'; c.yaw = Math.atan2((m.y - c.y) / E.w.ysc, m.x - c.x); } else if (c.poseBy === 'log') { c.pose = null; c.poseBy = null; } } },
  cam(E, on = true) { const w = E.w, B = w.bear; if (on && E.dist(E.L) < 90) { w.camWant = { x: (E.L.x + 6 - B.x) * 0.85, y: (E.L.y - 4 - B.y) * 0.5, k: 1.6 }; E.camOn = true; } else if (E.camOn) { w.camWant = null; E.camOn = false; } },
  pop(E) { const c = E.w.cubs[0], G = E.G; G.sfx('thump', { x: c.x, y: c.y, vol: 0.6 }); G.sfx('squeak', { x: c.x, y: c.y }); if (G.fx) { G.fx.dust(E.mouth.x, E.mouth.y, 5); G.fx.burst(E.mouth.x, E.mouth.y - 6, 'leaf', 8, 6); } E.wob = 1; },
  away(E) { // she has walked on: he finds he can manage after all, and comes after her
    release(E); E.want = false; HOLLOW.cam(E, false);
    if (E.state === 'stuck') { E.self = 0.01; hush(E, E.sq); }
    else if (E.state === 'scold') { freeCubs(E, 'log'); E.sq.hidden = false; E.sq.x = E.L.x - 9; E.sq.y = E.L.y - 1; E.sq.z = 11; E.cool = 25; E.go('wait'); }
    else if (E.state === 'out') { freeCubs(E, 'log'); E.done = true; E.go('after'); }
  },
  idle(E, dt) {
    if (E.cool > 0) E.cool -= dt;
    // she is walking on without him: the log says so, at the top of its voice, before he gives up and gets himself out
    if (E.ping > 0) E.ping -= dt * 0.8;
    if (E.state === 'stuck' && !E.gone && !E.self && E.dist(E.L) > 120) { const c = E.w.cubs[0], B = E.w.bear; E.cryT = (E.cryT || 0) - dt;
      if (E.cryT < 0) { E.cryT = 1.9; E.ping = 1; E.G.sfx('squeak', { x: B.x + clamp((c.x - B.x) * 0.5, -120, 120), y: B.y + clamp((c.y - B.y) * 0.5, -60, 60), vol: 1 }); if (E.once('left')) { hush(E, E.sq); plain(E, E.sq, ['Bear! BEAR!', 'You have left one in my log!']); } } } else E.cryT = 0.4;
    if (E.wob > 0) { E.wob = Math.max(0, E.wob - dt * 2.2); E.log.jx = Math.round(Math.sin(E.w.t * 34) * E.wob * 1.6); } else E.log.jx = 0;
    if (E.self > 0) { // getting himself out, since nobody is watching
      E.self += dt; const c = E.w.cubs[0];
      if (E.self < 1.5) { HOLLOW.hold(E, Math.sin(E.self * 22) * 0.8); E.wob = Math.max(E.wob, 0.5); }
      else { HOLLOW.pop(E); c.x = E.mouth.x + 3; c.y = E.mouth.y + 9; E.self = 0; freeCubs(E, 'log'); c.rush = true; plain(E, E.sq, ['Oh, NOW he can do it.'], { delay: 0.4 }); E.done = true; E.go('after'); }
    }
  },
  states: {
    wait: { // on her log, with a cone, minding everybody's business
      update(E, dt) {
        const q = E.sq, B = E.w.bear, d = E.dist(E.L); q.pose = d < 200 ? 'alert' : null; if (d < 200) E.face(q, B.x, B.y, dt);
        if (d < 124 && E.cool <= 0 && !B.lock && !E.G.intro && !E.sys.busy && E.onScreen(q)) E.go('scold');
      },
    },
    scold: { // she says the wrong thing to the wrong cub
      live: true,
      enter(E) { plain(E, E.sq, ['Mine! My log!', 'Keep walking!'], { delay: 0.2 }); E.G.sfx('squeak', { x: E.w.cubs[0].x, y: E.w.cubs[0].y, vol: 0.7 }); E.in = 0; },
      update(E, dt) {
        const c = E.w.cubs[0], q = E.sq, m = E.mouth, dc = d2(c.x, c.y, m.x + 6, m.y + 1, E.w.ysc);
        takeCub(c, m.x + 6, m.y + 1, 'log'); c.stray = null; HOLLOW.moss(E);
        if (!E.in) { q.pose = 'alert'; E.face(q, c.x, c.y, dt); if (dc < 34 || E.t > 6) { E.in = E.t; plain(E, q, ['Eep!']); } }
        else if (!q.hidden && HOLLOW.hop(E, m.x - 4, m.y + 1, 3, dt, 90)) { q.hidden = true; E.G.sfx('rustle', { x: m.x, y: m.y, vol: 0.5 }); } // in at this end
        if (E.in && q.hidden && (dc < 5 || E.t > E.in + 4)) E.go('stuck');
      },
    },
    stuck: {
      live: true,
      enter(E) { const G = E.G, m = E.mouth; HOLLOW.hold(E); G.sfx('thump', { x: m.x, y: m.y, vol: 0.7 }); if (G.fx) G.fx.dust(m.x + 4, m.y + 1, 4); E.wob = 1; E.heaves = 0; E.hv = 0; E.want = false; E.told = false; E.nagT = 0; E.nag = 0; E.sqT = 1.2; },
      update(E, dt) {
        const G = E.G, w = E.w, B = w.bear, q = E.sq, c = w.cubs[0], L = E.L, S = E.shove;
        HOLLOW.cam(E); const called = c.called > 0; HOLLOW.hold(E, E.heaves * 2 + (E.hv > 0 && E.hv < 0.45 ? 1 : 0)); HOLLOW.moss(E);
        if (called && E.once('call')) plain(E, q, ['He hears you. He cannot come.']);
        // out at the other end, and up on top to see what she has caught
        if (q.hidden && E.t > 0.8) { q.hidden = false; q.x = L.x - 24; q.y = L.y + 1; q.z = 2; }
        if (!q.hidden && HOLLOW.hop(E, L.x - 9, L.y - 1, 11, dt, 60)) { q.pose = E.talking ? 'alert' : null; E.face(q, E.hv > 0 || !E.told ? c.x : B.x, E.hv > 0 || !E.told ? c.y : B.y, dt);
          if (E.once('ha')) { hush(E, q); plain(E, q, ['Ha!', 0.5, '...Oh.', 'He is stuck in MY log.'], { delay: 0.2 }); }
          else if (!E.talking && !E.told) { E.told = true; plain(E, q, ['Give it a shove, bear.', 'Put your shoulder to the log.']); } }
        // the back half of a cub, objecting
        E.sqT -= dt; if (E.sqT < 0) { E.sqT = 2.1 + (E.heaves ? 0 : 0.9); G.sfx('squeak', { x: c.x, y: c.y, vol: 0.45 }); if (G.fx) G.fx.dust(c.x + 5, c.y + 1, 2); E.wob = Math.max(E.wob, 0.45); }
        // her shoulder to it: one touch, one heave
        if (E.want && Math.hypot(B.tx - S.x, B.ty - S.y) > 4 && E.hv <= 0) E.want = false;      // she was sent somewhere else
        if (E.want && E.hv <= 0 && !B.lock && at(w, S.x, S.y, 9)) { E.want = false; E.hv = 0.95; E.mine = true; B.lock = true; B.go = false; B.pose = 'heave'; B.yawT = 0; G.sfx('huff', { x: B.x, y: B.y, vol: 0.6 }); }
        if (E.hv > 0) {
          const h0 = E.hv; E.hv -= dt; B.go = false;
          if (h0 >= 0.45 && E.hv < 0.45) { E.heaves++; E.wob = 1; E.nagT = 0; G.sfx('thump', { x: L.x, y: L.y, vol: 0.8 }); G.sfx('squeak', { x: c.x, y: c.y, vol: 0.8 }); if (G.fx) { G.fx.dust(L.x - 14, L.y + 1, 4); G.fx.burst(L.x, L.y - 10, 'leaf', 4, 8); }
            if (E.heaves < 3) { hush(E, q); plain(E, q, [['Not THAT hard! I live in there.'], ['Again! He is coming loose!']][E.heaves - 1]); } }
          if (E.hv <= 0) { release(E); if (E.heaves >= 3) { E.go('out'); return; } }
        }
        E.nagT += dt; if (E.told && E.nagT > 13 && !E.talking && E.hv <= 0 && E.nag < 3) { E.nagT = 0; E.nag++; plain(E, q, [E.heaves ? 'Again, bear! Shove it again!' : ['The log, bear! Touch the log!', 'He is not coming out by himself.', 'Your shoulder. The log. Now, please.'][E.nag - 1]]); }
      },
    },
    out: { // backwards, at speed, with half the inside of the log on his head
      live: true,
      enter(E) { const q = E.sq; HOLLOW.pop(E); hush(E, q); plain(E, q, ['Out! Good.', 'And he stays out.', 1.1, '...He may look. From there.'], { delay: 0.7 }); },
      update(E, dt) {
        const G = E.G, w = E.w, c = w.cubs[0], ms = w.cubs[1], m = E.mouth, q = E.sq, u = clamp(E.t / 0.5, 0, 1);
        HOLLOW.cam(E); c.x = m.x + 4 - u * 2; c.y = m.y + 1 + u * 10; c.z = Math.sin(u * Math.PI) * 8; c.lead = { x: c.x, y: c.y }; c.leadBy = 'log'; c.called = 0; c.yaw = u < 1 ? Math.PI : 2.6; c.pose = u < 1 ? 'lie' : E.t < 3.6 ? 'sit+dizzy' : 'sit'; c.poseBy = 'log';
        if (u >= 1 && E.once('land')) { G.sfx('thump', { x: c.x, y: c.y, vol: 0.5 }); if (G.fx) { G.fx.dust(c.x, c.y, 4); G.fx.burst(c.x, c.y - 9, 'star', 3, 8); } }
        // Moss comes and has a look at him, close up
        if (ms.called <= 0 && leadCub(ms, m.x - 9, m.y + 14, 'log')) { if (d2(ms.x, ms.y, ms.lead.x, ms.lead.y, w.ysc) < 9) { ms.pose = E.t < 3.4 ? 'nuzzL' : 'sit'; ms.poseBy = 'log'; ms.yaw = Math.atan2((c.y - ms.y) / w.ysc, c.x - ms.x); } else if (ms.poseBy === 'log') { ms.pose = null; ms.poseBy = null; } }
        HOLLOW.hop(E, E.L.x - 9, E.L.y - 1, 11, dt); q.pose = E.talking ? 'alert' : null; E.face(q, c.x, c.y, dt);
        if (E.t > 2 && E.once('heart')) { if (G.fx) { G.fx.heart(c.x, c.y, 12); G.fx.heart(w.bear.x, w.bear.y, 24); } G.note('hollowlog', 'Bramble and the hollow log'); if (G.needs) for (const n of ['bramble', 'moss']) G.needs.add(n, 'fear', -0.3); if (G.music) G.music('nod'); }
        if (E.t > 6.5 || (E.t > 5 && !E.talking)) { HOLLOW.cam(E, false); freeCubs(E, 'log'); E.done = true; E.sT = 12; E.go('after'); }
      },
    },
    after: { // her log again. She keeps an eye on that one
      update(E, dt) { const q = E.sq, c = E.w.cubs[0]; q.hidden = false; HOLLOW.hop(E, E.L.x - 9, E.L.y - 1, 11, dt); const near = d2(c.x, c.y, E.L.x, E.L.y, E.w.ysc) < 44; q.pose = near ? 'alert' : null; if (near) E.face(q, c.x, c.y, dt);
        E.sT = (E.sT || 0) - dt; if (near && E.sT < 0 && E.flags.heart && E.onScreen(q) && !E.talking && E.once('no')) plain(E, q, ['No. NO.', 'From THERE.']); },
    },
  },
  tap(E, wx, wy) {
    const L = E.L, B = E.w.bear, S = E.shove;
    if (E.state !== 'stuck' || E.gone || Math.abs(wx - (L.x + 4)) > 36 || wy < L.y - 30 || wy > L.y + 10) return false;
    if (B.lock || E.hv > 0) return true;
    E.want = true; goTo(B, S.x, S.y); return true;
  },
  things(E, out) { out.push(E.log, E.cover); },
  overlay(E, ctx, view) {
    if (E.ping > 0 && E.state === 'stuck') { // a squeak you can see, at the edge of the view on his side
      const w = E.w, B = w.bear, c = w.cubs[0], a = Math.atan2((c.y - B.y) / w.ysc, c.x - B.x), [bx, by] = view.fine(B.x, B.y - 8), r0 = Math.min(view.W * 0.42, 60);
      for (let k = 0; k < 3; k++) { const rr = r0 + k * 5 + (1 - E.ping) * 8; ctx.globalAlpha = E.ping * (0.9 - k * 0.25); for (let i = -4; i <= 4; i++) { const aa = a + i * 0.06; px(ctx, bx + Math.cos(aa) * rr, by + Math.sin(aa) * rr * 0.7, 1, 1, '#fff6c0'); } }
      ctx.globalAlpha = 1;
    }
    if (E.state === 'stuck' && (E.told || E.t > 4) && !E.gone && E.hv <= 0 && !E.w.bear.lock) ring(ctx, view, E.L.x + 8, E.L.y - 6, 14);
  },
};

// ================================================================================================
// The ones who only talk. No task: stay near and they go on, a few bubbles at a time; sit down and
// there is more. Each knows something particular about the lake, the mountain, who went up this year.
function teller(o) {
  return {
    id: o.id, first: 'quiet',
    setup(E) { const p = o.at(E); E.a = E.actor(o.kind, p[0], p[1], Object.assign({ yaw: o.yaw || 1.2, pose: o.rest || null }, o.actor)); E.ch = 0; E.sitN = 0; E.gapT = 0; E.sat = false; if (o.setup) o.setup(E); },
    settle(E, on) { E.w.cubs.forEach((c, i) => { if (on) { if (leadCub(c, E.a.x + (i ? 12 : -12) + (o.cubDx || 0), E.a.y + 5 + i * 2, 'teller') && d2(c.x, c.y, c.lead.x, c.lead.y, E.w.ysc) < 5) { c.pose = E.sat > 8 ? 'lie' : 'sit'; c.poseBy = 'teller'; } } else freeCubs(E, 'teller'); }); },
    idle(E, dt) { const a = E.a; if (E.state !== 'quiet' && E.state !== 'done') E.face(a, E.w.bear.x, E.w.bear.y, dt * 0.5); if (o.idle) o.idle(E, dt); },
    states: {
      quiet: { update(E, dt) { const a = E.a; a.pose = o.rest || null; if (E.near(a, o.r || 58) && E.onScreen(a) && !E.w.bear.lock && !E.sys.list.some(q => { const st = q.def.states[q.state]; return q !== E && st && st.live && !q.gone && !q.done && q.state !== 'lore'; })) E.go('talk'); } },
      talk: {
        enter(E) { const first = E.once('met'); const c = o.chapters[E.ch], ch = typeof c === 'function' ? c(E) : c; E.say(E.a, first || !E.back ? ch : [o.again || 'Where was I.', ...ch], { delay: 0.3 }); E.back = false; E.ch++; },
        update(E, dt) { E.a.pose = o.talk || null; if (!E.talking) { E.gapT = 0; E.go('pause'); } },
      },
      pause: { // listening for whether you are still there
        update(E, dt) {
          const a = E.a, B = E.w.bear, d = E.dist(a), def = E.def; a.pose = o.rest || null; E.gapT += dt;
          if (d > 130) { def.settle(E, false); E.sat = 0; if (E.once('bye' + E.ch)) E.say(a, [o.bye]); E.back = true; E.go('quiet'); return; }
          const sitting = d < 64 && !B.moving && B.idle > 3.2 && !B.lock; E.sat = sitting ? (E.sat || 0) + dt : 0; def.settle(E, sitting);
          if (sitting && E.sitN < o.sit.length && E.gapT > 2.2) { E.say(a, o.sit[E.sitN++], { delay: 0.2 }); E.go('saying'); return; }
          if (E.gapT > (o.gap || 3.4) && d < 90) { if (E.ch < o.chapters.length) E.go('talk'); else if (E.once('end')) { E.say(a, o.end, { delay: 0.2 }); E.G.note(o.id, o.title); E.done = true; E.go('saying'); } }
        },
      },
      saying: { update(E, dt) { E.a.pose = o.talk || null; E.def.settle(E, E.sat > 0 && E.near(E.a, 64)); if (!E.talking) { E.gapT = 0; E.go('pause'); } } },
    },
    things: o.things, overlay: o.overlay,
  };
}
const STAG = teller({ id: 'stag', title: 'The old stag', kind: 'deer', actor: { sh: 9, bh: 41, voice: 'badger' }, yaw: 0.9, rest: 'idle', r: 70, gap: 3.6,
  at: E => [E.G.spots.giants[0] - 34, E.G.spots.giants[1] + 30],
  chapters: [
    ['Mm. Bears.', 'Stay, if you like. I am not going anywhere.'],
    ['The herd went up a good while back.', 'I was too slow this year. So they left me the big trees.', 'It is not a bad trade.'],
    ['The old elk leads the line up. Every spring, since before my antlers.', 'She waited a day for me, this year. She does not usually wait.', 'When you reach the lake, go to her. Everyone does.'],
    ['You will know the lake before you see it.', 'The air changes. Colder. Sweeter.', 'Then the trees stop, all at once, and there it is.'],
    ['Everyone is there. Things that would eat each other, down here.', 'Up there they only drink, and look.', 'Nobody has ever explained it to me.'],
    ['Our matriarch leads the herd. She has done it longer than I have been alive.', 'She remembers every animal that ever walked up.', 'If you see her, tell her the old fool is still standing.'],
  ],
  sit: [['These trees were here before the trail.', 'Bears made the trail. Your kind. Going up, coming down.'], ['A long line of you. I have watched a good many.', 'The little ones always come back bigger.'], ["...You don't say much.", 'Good.']],
  bye: 'The water is that way. Keep to it.', again: 'Ah. You came back.',
  end: ['That is all I know.', 'Follow the water. It is the only thing up here that knows where it is going.'] });
const TOAD = teller({ id: 'toad', title: 'The toad on the stone', kind: 'frog', actor: { sh: 3, bh: 9, voice: 'frog', z: 4 }, yaw: 0.4, r: 52, gap: 3.2, cubDx: -8,
  at: E => [streamX(E.w, 1240) - 26, 1242],
  chapters: [
    ['Hrrp.', 'Lake water, this. Every drop of it.'],
    ['It leaves the lake cold as a stone.', 'By the time it reaches me it has calmed down.', 'Watch.'],
    ['Hrrp. Still cold.', 'They say there is a flat rock up there, in the shallows.', 'Always a bear on it. Always has been.'],
  ],
  sit: [['You are good at sitting. Most are not.']],
  bye: 'Hrrp. Mind you keep beside it.', again: 'Hrrp. Still here.',
  end: ['Go on, then. Up. Against it.'],
  // after "Watch.": off the stone, into the stream, and back. He does this instead of talking
  idle(E, dt) {
    const a = E.a, G = E.G;
    if (E.ch === 2 && !E.talking && E.dive === undefined && E.state === 'pause') { E.dive = 0; E.x0 = a.x; E.y0 = a.y; }
    if (E.dive === undefined || E.dive < 0) return;
    E.dive += dt; E.gapT = 0; const t = E.dive, wx = E.x0 + 24, u = t < 0.55 ? t / 0.55 : t > 1.7 ? 1 - Math.min(1, (t - 1.7) / 0.6) : 1;
    a.x = E.x0 + (wx - E.x0) * u; a.y = E.y0; a.z = 4 * (1 - u) + Math.sin(Math.min(1, u) * Math.PI) * 11; a.yaw = t < 1.2 ? 0 : Math.PI; a.mv = t < 0.55 || t > 1.7;
    if (t >= 0.55 && E.once('in')) { a.hidden = true; if (G.fx) G.fx.splash(wx, E.y0, 0.5); }
    if (t >= 1.7 && E.once('out')) { a.hidden = false; if (G.fx) G.fx.splash(wx, E.y0, 0.35); }
    if (t >= 2.3) { a.x = E.x0; a.y = E.y0; a.z = 4; a.yaw = 0.4; E.dive = -1; if (G.fx) G.fx.burst(a.x, a.y - 6, 'water', 5, 6); G.sfx('plop', { x: a.x, y: a.y, vol: 0.4 }); }
  },
  things(E, out) { out.push(E.stone || (E.stone = { k: 3, x: E.a.x, y: E.a.y - 0.5, draw(ctx, sx, sy) { px(ctx, sx - 7, sy - 4, 14, 5, '#6a6e72'); px(ctx, sx - 6, sy - 5, 11, 1, '#9aa0a4'); px(ctx, sx - 5, sy - 6, 7, 1, '#b4babc'); px(ctx, sx - 7, sy, 14, 1, '#3e4246'); px(ctx, sx + 2, sy - 5, 3, 1, '#5e8030'); } })); } });
const GRAN = teller({ id: 'gran', title: 'The hedgehog who counts bears', kind: 'hedgehog', actor: { sh: 4, bh: 10, voice: 'hedgehog' }, yaw: 0.6, r: 54, gap: 3.2,
  at: () => [300, 2336],
  chapters: [
    ['Oh! Feet. Big feet.', 'Bears! I thought the bears had all gone through.'],
    ['They come up this trail every spring. I count them.', 'Eleven, this year. You make twelve. And two halves.'],
    ['The first ones through are always in a hurry.', 'The last ones never are.', 'I like the last ones.'],
    ['My mother told me of a bear who slept a whole summer in that hollow log.', 'Never went up at all. Said the lake could come to him.', 'It did not.'],
    ['Up top, they say, the water is so cold it rings.', 'And there are flowers right down to the edge of it.', 'I have only the telling. My legs are this long.'],
  ],
  sit: [['Sit, sit. Nobody sits any more.'], ['The little ones can keep their noses to themselves.', '...Oh, go on, then. Gently.']],
  bye: 'Back to the water with you. Straight up it.', again: 'Twelve and two halves. Yes. Where was I.',
  end: ['That is my counting done for the year.', 'It gets steep after the big trees. Keep to the water, all three of you.'] });
const HARE = teller({ id: 'hare', title: 'The hare who went up once', kind: 'rabbit', actor: { sh: 4, bh: 13, voice: 'rabbit' }, yaw: 0.8, r: 54, gap: 3.2,
  at: E => [streamX(E.w, 430) - 44, 432],
  chapters: [
    ['Up? Now? Hm.', 'I went up once. When I had the legs for it.'],
    E => (helped() || (E.sys.by.beaver && E.sys.by.beaver.done))
      ? ['Wait. You are the bear. The one who helps beavers.', 'The whole wood has heard. Word travels on water.', 'I am glad of it. Truly.']
      : ['A bear. Good. Bears can carry.', 'If a beaver asks you for anything, say yes.', 'I would, if I had the shoulders.'],
    ['Nobody thanks a beaver. They should.', 'One dam, and the stream goes somewhere new.', 'A pond is born. A path that was, is not.', 'The whole mountain walks where the beavers let it.'],
    ['After the big trees the ground tips up, and you will walk it at night. You are late.', 'It is not as bad as it sounds. Things glow.', 'And then the lake. A hundred animals, and you can hear a fish turn.'],
  ],
  sit: [['Slow is fine. Slow still arrives.', 'Ask the snails. Well. Do not ask the snails.']],
  bye: 'Keep to the water. Even in the dark.', again: 'Still here? Good. Where was I.',
  end: ['I sat by it one whole evening and nothing tried to eat me.', 'Go on. Straight up the stream, and through.'] });

// ================================================================================================
// The small things. Each is a one-off that happens when the family comes near and is then left alone.
function small(G, sys) {
  const w = G.world, sp = G.spots, ysc = w.ysc, b = w.bear, things = [], vis = [];
  const cr = k => sys.cr(k);
  const mk = (kind, x, y, o) => { const e = Object.assign({ k: 3, kind, x, y, yaw: 1, ph: Math.random(), z: 0, pose: null, sh: 5, bh: 14, voice: 'bubble', hidden: false,
    draw(ctx, sx, sy, world) { const C = cr(this.kind); if (this.sh) world.shadow(ctx, Math.round(sx), Math.round(sy), this.sh); ctx.drawImage(C.sprite(world.dirOf(this.yaw), this.pose || 'idle', (this.ph * C.frames) | 0), sx - C.ax, sy - C.ay - Math.round(this.z)); } }, o); things.push(e); return e; };
  const near = (p, r) => d2(b.x, b.y, p.x, p.y, ysc) < r, seen = e => e.x > w.cam.x + 8 && e.x < w.cam.x + w.W - 8 && e.y > w.cam.y + 26 && e.y < w.cam.y + w.H - 4;
  const flags = {}, once = k => (flags[k] ? false : (flags[k] = 1));
  const sayAll = (e, lines, delay = 0) => { let t = delay; for (const l of lines) t = G.say(e, l, { delay: t + 0.3 }); if (G.hush) G.hush(t + 3); return t; };
  // the fox and her kits, on the bank: close enough to see, no closer
  const fox = sp.foxDen && mk('fox', sp.foxDen[0] + 10, sp.foxDen[1] + 6, { sh: 7, bh: 22, yaw: 1.2 }), kits = fox ? [0, 1, 2, 3].map(i => mk('foxkit', sp.foxDen[0] - 8 + i * 9, sp.foxDen[1] + 14 + (i % 2) * 6, { sh: 3, bh: 12, home: [sp.foxDen[0] - 8 + i * 9, sp.foxDen[1] + 14 + (i % 2) * 6], t: i })) : [];
  // the fawn that is not there
  const fawn = sp.fernDell && mk('fawn', sp.fernDell[0] + 26, sp.fernDell[1] + 8, { sh: 0, bh: 12, yaw: 2.4 });
  // the heron at the foot of the pool
  const pool = sp.pool, heron = pool && mk('heron', pool[0] + 40, pool[1] + 44, { sh: 4, bh: 38, voice: 'bird', yaw: 3.4, t: 3 });
  // the squirrel in the giants, and the cones
  const cones = [], giants = sp.giants;
  // the ants
  const ants = { x: (streamX(w, 2230) || 660) - 46, y: 2230 };
  // the way out
  const ex = (w.S.world.exits || [])[0], wayJay = ex && mk('jay', ex.x - 30, ex.y + 74, { sh: 3, bh: 13, voice: 'bird', z: 8, yaw: 1 }), waySq = ex && mk('squirrel', ex.x + 26, ex.y + 96, { sh: 4, bh: 12, voice: 'squirrel', yaw: 2.2 });
  let stare = 0, coneT = 4, drumT = 12, moth = 0;
  const ext = {
    update(dt) {
      if (G.intro || (G.day && G.day.phase === 'night')) return;
      for (const e of things) e.ph = (e.ph + dt * 0.4) % 1;
      if (fox) { const d = d2(b.x, b.y, fox.x, fox.y, ysc); let da = Math.atan2((b.y - fox.y) / ysc, b.x - fox.x) - fox.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (d < 220) fox.yaw += clamp(da, -dt * 3, dt * 3);
        kits.forEach((k, i) => { k.t += dt; const hide = d < 70; const tx = hide ? fox.x - 6 - i * 3 : k.home[0] + Math.sin(k.t * 0.9 + i * 2) * 7, ty = hide ? fox.y + 3 : k.home[1] + Math.cos(k.t * 0.7 + i) * 4, dx = tx - k.x, dy = (ty - k.y) / ysc, dd = Math.hypot(dx, dy); if (dd > 1.5) { const st = Math.min(dd, (hide ? 40 : 12) * dt); k.x += dx / dd * st; k.y += dy / dd * st * ysc; k.yaw = Math.atan2(dy, dx); k.pose = 'walk'; k.ph = (k.ph + dt * 2) % 1; } else k.pose = null; });
        if (d < 120 && seen(fox) && once('fox')) sayAll(fox, ['Close enough.', 'Four mouths. A thin winter.', "The stream's behind you. Keep to it."], 0.2); }
      if (fawn) { const c = w.cubs[1], d = d2(b.x, b.y, fawn.x, fawn.y, ysc);
        if (d < 96 && !flags.fawnDone && !(G.events && G.events.busy)) { if (leadCub(c, fawn.x - 13, fawn.y + 3, 'small')) { if (d2(c.x, c.y, fawn.x - 13, fawn.y + 3, ysc) < 5) { c.pose = 'sit+peer'; c.poseBy = 'small'; stare += dt; if (once('fawnsee')) { if (G.fx) G.fx.puff(c.x + 4, c.y, 8); G.gossip(c, ["He's found something.", 'Still as a stone, the pair of them.'], { delay: 1.2 }); } if (stare > 7) { flags.fawnDone = 1; if (G.fx) G.fx.heart(fawn.x - 6, fawn.y, 12); G.note('fawn2', 'The fawn in the ferns'); } } } }
        else if (c.leadBy === 'small') { c.lead = null; c.leadBy = null; if (c.poseBy === 'small') { c.pose = null; c.poseBy = null; } } }
      if (heron) { heron.t -= dt; if (heron.t < 0) { heron.t = 5 + Math.random() * 5; heron.strike = 0.9; } if (heron.strike > 0) { heron.strike -= dt; heron.pose = 'strike'; heron.ph = 0.05 + (0.9 - heron.strike) * 0.5; if (heron.strike <= 0.45 && heron.strike + dt > 0.45 && seen(heron)) { if (G.fx) G.fx.splash(heron.x + Math.cos(heron.yaw) * 10, heron.y + 3, 0.4); G.sfx('plop', { x: heron.x, y: heron.y, vol: 0.5 }); heron.got = 1.6; } } else heron.pose = null; if (heron.got > 0) heron.got -= dt;
        if (near(heron, 80) && seen(heron) && !(G.events && G.events.busy) && once('heron')) sayAll(heron, ['Stand still. That is all there is to it.', 'Nobody ever does.'], 0.3); }
      if (giants && near({ x: giants[0], y: giants[1] }, 110)) { coneT -= dt; if (coneT < 0 && cones.length < 5) { coneT = 3.5 + Math.random() * 3; const c = w.cubs[(Math.random() * 2) | 0]; cones.push({ k: 3, x: c.x + (Math.random() - 0.5) * 10, y: c.y + 1, z: 90, cub: c, draw(ctx, sx, sy) { const z = Math.round(this.z); px(ctx, sx - 1, sy - 3 - z, 3, 3, '#6a4426'); px(ctx, sx, sy - 4 - z, 1, 1, '#9a6a3a'); } }); if (once('cone')) { const up = { x: giants[0] + 6, y: giants[1] - 10, bh: 60, voice: 'squirrel' }; sayAll(up, ['Mine! All mine!', 'Off! Go on! OFF!'], 0.4); } } }
      for (const c of cones) if (c.z > 0) { c.z -= dt * 120; if (c.z <= 0) { c.z = 0; G.sfx('thump', { x: c.x, y: c.y, vol: 0.4 }); if (d2(c.cub.x, c.cub.y, c.x, c.y, ysc) < 12) { G.sfx('squeak', { x: c.x, y: c.y, vol: 0.6 }); if (G.fx) G.fx.burst(c.x, c.y - 6, 'star', 2, 6); } } }
      if (near(ants, 60) && !(G.events && G.events.busy) && once('ants')) { const c = w.cubs[0]; if (leadCub(c, ants.x, ants.y + 3, 'small')) setTimeout(() => { if (c.leadBy === 'small') { c.lead = null; c.leadBy = null; } }, 6000); G.gossip(c, ["Don't. They bite.", 'He will, though.'], { delay: 2 }); }
      if (ex && b.y < ex.y + 185 && Math.abs(b.x - ex.x) < 170 && once('way')) { const t = sayAll(wayJay, ['You made it! Top of the old forest.', "That's the way up. Straight through, along the water."], 0.3); sayAll(waySq, ['It gets steep after this. And dark.', 'Keep the stream in your ears and you cannot go wrong.'], t + 0.4); }
      if (wayJay) { let da = Math.atan2((b.y - wayJay.y) / ysc, b.x - wayJay.x) - wayJay.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); wayJay.yaw += clamp(da, -dt * 4, dt * 4); }
      // a woodpecker somewhere, heard and not seen
      drumT -= dt; if (drumT < 0) { drumT = 16 + Math.random() * 20; const ox = (Math.random() - 0.5) * 300, oy = (Math.random() - 0.5) * 160; for (let i = 0; i < 6; i++) setTimeout(() => G.sfx('step', { x: b.x + ox, y: b.y + oy, vol: 1 }), i * 85); }
    },
    things(cx, cy, W, H) { vis.length = 0; for (const e of things) if (!e.hidden && e.x > cx - 30 && e.x < cx + W + 30 && e.y > cy - 10 && e.y < cy + H + 50) vis.push(e); for (const c of cones) if (c.x > cx - 10 && c.x < cx + W + 10) vis.push(c); return vis; },
    overlay(ctx, view) {
      const { W, H, t } = view;
      // ants: a line of them, going somewhere
      { const [sx, sy] = view.fine(ants.x, ants.y); if (sx > -40 && sx < W + 40 && sy > -10 && sy < H + 10) { ctx.fillStyle = '#1a1210'; for (let i = 0; i < 22; i++) { const u = ((i / 22 + t * 0.04) % 1), x = sx - 30 + u * 60, y = sy + Math.sin(u * 9) * 2; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } } }
      if (heron && heron.got > 0) { const [sx, sy] = view.fine(heron.x + Math.cos(heron.yaw) * 9, heron.y - 22); ctx.fillStyle = '#c8dcec'; ctx.fillRect(Math.round(sx), Math.round(sy), 3, 1); }
      // moths in the light
      ctx.fillStyle = '#fff6dc'; for (let i = 0; i < 7; i++) { const x = (hash2(i, 1, 8) * W + Math.sin(t * 0.5 + i * 2) * 14 + t * (i % 2 ? 3 : -3)) % W, y = H * (0.15 + hash2(i, 2, 8) * 0.6) + Math.sin(t * 0.8 + i) * 8; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 9 + i * 3); ctx.fillRect(Math.round((x + W) % W), Math.round(y), 1, 1); if (Math.sin(t * 14 + i) > 0) ctx.fillRect(Math.round((x + W) % W) + 1, Math.round(y) - 1, 1, 1); }
      ctx.globalAlpha = 1;
    },
  };
  w.ext.push(ext);
  return ext;
}

export function install(G) {
  if (G.area !== 'old-forest' || !G.events || !G.events.add) return;
  const sp = G.spots || {}, ev = G.events;
  if (sp.wake) ev.add(JAY);
  ev.add(HOLLOW);
  if (sp.dam) ev.add(BEAVER);
  if (sp.pool) ev.add(OTTERS);
  // (the honey tree quest is retired: the bees' bargain on the trail is the area's honey. HONEY is kept above, unused.)
  if (sp.giants) ev.add(STAG);
  ev.add(TOAD); ev.add(GRAN); ev.add(HARE);
  G.area2 = { small: small(G, ev) };
}
