// The Far Stream (day 5): the way down, in full autumn. The work of the day is eating: every animal
// on this side of the mountain is laying in for winter and says so. Walked north to south.
import { clamp, hash2 } from './util.js';

const TAU = Math.PI * 2;

export function install(G) {
  if (G.area !== 'far-stream' || !G.events) return;
  // on the way down nobody says "up the stream": they say down, and they say eat
  G.waterLines = { bird: ['Down the water, bears. Before the snow.', 'Eat as you go. Everything is ripe at once.', 'A bear in autumn. Look at her eat.'],
    squirrel: ['Bears eat for four, this time of year. Everyone knows.', 'Downstream. Not up. Down.', 'Leave some acorns. No? No.'],
    rabbit: ['She is rounder than she was this morning.', 'The stream goes home. So do you.', 'Eat while it is here. It will not be here long.'],
    frog: ['Follow the water down. That is all there is to it.', 'Fat is how a bear carries summer into winter.'], hedgehog: ['Down. Eat. Sleep. Good plan.', 'Rounder. Good. Rounder still.'] };
  const w = G.world, b = w.bear, sp = G.spots || {}, ysc = w.ysc, N = G.needs, D = G.day, WHO = ['mother', 'bramble', 'moss'];
  const P = a => ({ x: a[0], y: a[1] }), dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const noted = id => G.notes.some(n => n.id === id);
  const cubs = (on, spots, poses, tag) => w.cubs.forEach((c, i) => {
    if (on && spots[i]) { if (c.called > 0 && tag !== 'elk') return; if (!c.lead || c.leadBy === tag) { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = tag; if (dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = tag; } else if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } }
    else if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; }
  });
  const ring = (ctx, view, x, y, r, col = '#ffe070', a = 0.95) => { const [sx, sy] = view.fine(x, y); ctx.fillStyle = col; const n = 26, rr = r + Math.sin(view.t * 5) * 1.5; for (let i = 0; i < n; i++) { const an = i / n * TAU + view.t * 0.8; ctx.globalAlpha = a; ctx.fillRect(Math.round(sx + Math.cos(an) * rr), Math.round(sy + Math.sin(an) * rr * 0.6), 2, 1); } ctx.globalAlpha = 1; return [sx, sy]; };
  const arrow = (ctx, view, x, y) => { const [sx, sy0] = view.fine(x, y), sy = Math.round(sy0 - 4 + Math.sin(view.t * 6) * 2); ctx.globalAlpha = 1; for (let j = 0; j < 5; j++) { ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - (4 - j) - 1, sy - 6 + j, (4 - j) * 2 + 3, 1); ctx.fillStyle = '#ffe070'; if (j < 4) ctx.fillRect(Math.round(sx) - (3 - j), sy - 6 + j, (3 - j) * 2 + 1, 1); } };
  const feedAll = amt => { if (N) for (const n of WHO) N.feed(n, amt); };
  const soothe = (k = 1) => { if (N) for (const n of WHO) for (const q of ['fear', 'cold', 'tired']) N.add(n, q, -k); };
  const free = (c, tag) => { if (c.leadBy === tag) { c.lead = null; c.leadBy = null; } if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; c.z = 0; };
  const still = () => !b.moving && b.idle > 3.5 && !b.lock;
  const openUp = (x, y, rx = 60, n = 110) => { w.trees = w.trees.filter(tr => !(Math.abs(tr.x - x) < rx && tr.y > y - 6 && tr.y < y + n)); };
  // the nearest dry, open ground to a point
  const ground = (x, y) => { for (let r = 0; r < 90; r += 8) for (let a = 0; a < TAU; a += 0.7) { const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * ysc; if (w.kindAt(px, py) !== 2 && w.inside(px, py) > 10) return { x: Math.round(px), y: Math.round(py) }; } return { x, y }; };
  // walk her somewhere and then do a thing: a tap elsewhere calls it off
  let want = null;
  const goDo = (x, y, r, fn) => { want = { x, y, r, fn, t: 0 }; b.tx = x; b.ty = y; b.go = true; };
  // small falling things: acorns, cones
  const bits = [];
  const drop = (x, y, z, vx, vy, col = '#8a5a2a', life = 3.2) => bits.push({ x, y, z, vx, vy, vz: 0, col, life });
  const stumpDraw = (ctx, sx, sy, s = 1) => {
    const hw = Math.round(7 * s), hh = Math.round(9 * s);
    ctx.fillStyle = '#2a1810'; ctx.fillRect(sx - hw - 1, sy - hh - 1, hw * 2 + 2, hh + 2);
    ctx.fillStyle = '#6a4428'; ctx.fillRect(sx - hw, sy - hh, hw * 2, hh);
    ctx.fillStyle = '#4a2e1a'; for (let i = 1; i < hw * 2; i += 3) ctx.fillRect(sx - hw + i, sy - hh + 3, 1, hh - 3);
    ctx.fillStyle = '#d8b078'; ctx.fillRect(sx - hw, sy - hh - 1, hw * 2, 3); ctx.fillStyle = '#a87c48'; ctx.fillRect(sx - hw + 3, sy - hh, hw * 2 - 6, 1);
  };
  const F = G.far = { acorns: 0, fish: 0, paid: 0, lost: false, geese: false };
  w.ext.push({
    update(dt) {
      if (want) {
        want.t += dt; const d = dist(b, want);
        if (Math.hypot(b.tx - want.x, b.ty - want.y) > 3) want = null;
        else if (d < want.r || (!b.moving && want.t > 0.5 && d < want.r + 18)) { const fn = want.fn; want = null; b.go = false; fn(); }
        else if (!b.moving && want.t > 0.8) want = null;
      }
      for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life -= dt; if (p.z > 0) { p.vz -= dt * 160; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.z <= 0) { p.z = 0; if (G.sfx && hash2(i, p.x | 0, 3) < 0.3) G.sfx('step', { x: p.x, y: p.y, vol: 0.5 }); } } if (p.life <= 0) bits.splice(i, 1); }
    },
    overlay(ctx, view) {
      for (const p of bits) { const [sx, sy] = view.fine(p.x, p.y); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = '#2a1810'; ctx.fillRect(Math.round(sx) - 1, Math.round(sy - p.z) - 2, 3, 3); ctx.fillStyle = p.col; ctx.fillRect(Math.round(sx) - 1, Math.round(sy - p.z) - 1, 2, 2); ctx.fillStyle = '#4a2e1a'; ctx.fillRect(Math.round(sx) - 1, Math.round(sy - p.z) - 2, 2, 1); }
      ctx.globalAlpha = 1;
    },
  });

  // ============================================================================================
  // Welcome: a jay caching acorns in a stump. Everyone is going down; the cold is behind you.
  const js = ground(sp.wake[0] + 44, sp.wake[1] + 84);
  G.events.add({
    id: 'jay', first: 'wait',
    setup(E) { openUp(js.x, js.y, 50); E.stump = { k: 3, x: js.x, y: js.y, draw(ctx, sx, sy) { stumpDraw(ctx, Math.round(sx), Math.round(sy)); } }; E.jay = E.actor('jay', js.x, js.y + 1, { z: 10, sh: 0, bh: 22, yaw: 2.2 }); E.peck = 0; },
    idle(E, dt) { E.peck -= dt; if (E.peck < 0 && !E.talking && E.onScreen(E.jay)) { E.peck = 2.5 + hash2(w.t | 0, 1, 7) * 3; drop(js.x + 2, js.y, 10, (hash2(w.t | 0, 2, 7) - 0.5) * 20, 6, '#8a5a2a', 1.6); } },
    states: {
      wait: { update(E) { if (!G.intro && w.t > 3 && E.near(E.jay, 110) && E.onScreen(E.jay)) E.go('greet'); } },
      greet: {
        live: true,
        enter(E) { E.say(E.jay, ['Down! Everybody is going down.', 'Acorn. Acorn. Do not look where I put that.', 0.6, 'The cold is behind you now. Keep it there.', 'You will be eating for four, this time of year. Bears do.', 'Follow the water. It only goes one way from here.'], { delay: 0.4 }); },
        update(E, dt) { E.face(E.jay, b.x, b.y, dt); if (!E.talking) { E.done = true; E.go('after'); } },
      },
      after: {},
    },
    things(E, out) { out.push(E.stump); },
  });

  // ============================================================================================
  // The oak grove: a mast year. Shake a trunk and it rains acorns.
  const og = P(sp.oakGrove), oaks = [];
  for (const tr of w.trees.filter(tr => Math.hypot(tr.x - og.x, tr.y - og.y) < 180).sort((p, q) => Math.hypot(p.x - og.x, p.y - og.y) - Math.hypot(q.x - og.x, q.y - og.y))) {
    if (oaks.length >= 3) break;
    if (oaks.some(o => Math.hypot(o.x - tr.x, o.y - tr.y) < 56) || w.inside(tr.x - 15, tr.y + 8) < 8 || w.kindAt(tr.x - 15, tr.y + 8) === 2) continue;
    oaks.push({ x: tr.x, y: tr.y, tr, shaken: false });
  }
  for (const o of oaks) w.trees = w.trees.filter(tr => tr === o.tr || !(Math.abs(tr.x - o.x) < 34 && tr.y > o.y && tr.y < o.y + 70));
  const hg = ground(og.x - 40, og.y + 44);
  G.events.add({
    id: 'acorns', first: 'wait',
    setup(E) { E.hog = E.actor('hedgehog', hg.x, hg.y, { yaw: 2.6 }); E.sh = null; E.sap = null; E.eatT = 0; },
    idle(E, dt) {
      const S = E.sh;
      if (S) {
        S.t += dt; b.lock = true; b.go = false; b.pose = 'stand'; b.yawT = Math.atan2((S.o.y - b.y) / ysc, S.o.x - b.x); S.o.tr.ph += dt * 14;
        if (S.t > 0.5 && S.t < 2.3) { S.n -= dt; if (S.n < 0) { S.n = 0.12; const a = hash2(S.k++, 1, 5) * TAU, r = 8 + hash2(S.k, 2, 5) * 30; drop(S.o.x + Math.cos(a) * r, S.o.y + 6 + Math.sin(a) * r * 0.5, 36 + hash2(S.k, 3, 5) * 30, 0, 0, hash2(S.k, 4, 5) < 0.5 ? '#8a5a2a' : '#a87434', 5); if (S.k % 3 === 0) { if (G.fx) G.fx.burst(S.o.x + (hash2(S.k, 5, 5) - 0.5) * 30, S.o.y - 30, 'leaf', 3, 30); G.sfx('rustle', { x: S.o.x, y: S.o.y, vol: 0.9 }); } } }
        if (S.t > 2.6) {
          b.lock = false; b.pose = null; S.o.shaken = true; F.acorns++; E.sh = null; E.eatT = 3.2;
          E.after(0.9, () => { feedAll(0.32); G.sfx('munch', { x: b.x, y: b.y }); b.pose = 'eat'; });
          E.after(2.6, () => { if (b.pose === 'eat') b.pose = null; });
          if (F.acorns === 1) { G.note('acorns', 'The oak grove'); E.say(E.hog, ['Three meals before noon, that one. I counted.'], { delay: 2.4 }); const s = ground(S.o.x + 34, S.o.y + 26); E.sap = { k: 3, x: s.x, y: s.y, t: 0, n: 0, draw(ctx, sx, sy) { const j = Math.round(Math.sin(this.t * 22) * (this.on ? 1.2 : 0)); sx = Math.round(sx); sy = Math.round(sy); ctx.fillStyle = '#3a2416'; ctx.fillRect(sx, sy - 16, 2, 16); for (let r = -6; r <= 6; r++) { const hw = Math.round(Math.sqrt(49 - r * r)); ctx.fillStyle = '#2a1810'; ctx.fillRect(sx - hw - 1 + j, sy - 22 + r, hw * 2 + 3, 1); } for (let r = -5; r <= 5; r++) { const hw = Math.round(Math.sqrt(36 - r * r)); ctx.fillStyle = r < -1 ? '#f0a030' : r < 3 ? '#d8741c' : '#a84a14'; ctx.fillRect(sx - hw + j, sy - 22 + r, hw * 2 + 1, 1); } ctx.fillStyle = '#ffd060'; ctx.fillRect(sx - 3 + j, sy - 26, 3, 2); } }; }
          if (F.acorns === 2) E.say(E.hog, ['They get rounder as you watch.', 'I find it restful.'], { delay: 2.4 });
          if (F.acorns >= oaks.length) { E.say(E.hog, ['That is the winter going on. You can see it go on.'], { delay: 2.6 }); if (G.music) G.music('nod'); E.done = true; }
        }
      }
      if (E.eatT > 0) { E.eatT -= dt; cubs(E.eatT > 0.1, [[b.x + 14, b.y + 8], [b.x - 12, b.y + 10]], ['eat', 'eat'], 'acorn'); }
      // after the first tree, Bramble tries it on a sapling by himself
      const sa = E.sap;
      if (sa && sa.n < 3 && E.eatT <= 0 && !E.sh) {
        const c = w.cubs[0]; sa.t += dt;
        if (!c.lead || c.leadBy === 'sap') {
          c.lead = { x: sa.x - 7, y: sa.y + 3 }; c.leadBy = 'sap'; sa.on = dist(c, c.lead) < 7;
          if (sa.on) { c.pose = 'stand'; c.poseBy = 'sap'; c.yaw = 0; sa.c = (sa.c || 0) + dt; if (sa.c > 1.3) { sa.c = 0; sa.n++; drop(sa.x + 2, sa.y + 5, 22, 6, 2); G.sfx('rustle', { x: sa.x, y: sa.y, vol: 0.5 }); N.feed('bramble', 0.06); if (sa.n === 3) { free(c, 'sap'); sa.on = false; if (G.fx) G.fx.heart(c.x, c.y, 12); G.sfx('squeak', { x: c.x, y: c.y, vol: 0.6 }); } } }
        }
      }
    },
    states: {
      wait: { update(E) { if (!G.intro && dist(b, og) < 130) E.go('open'); } },
      open: { enter(E) { E.say(E.hog, ['Mast year. The oaks have gone mad.', 'Give one a shake. You have the shoulders for it.'], { delay: 0.4 }); }, update(E, dt) { if (E.near(E.hog, 100)) E.face(E.hog, b.x, b.y, dt); } },
    },
    tap(E, wx, wy) {
      if (b.lock || E.sh) return !!E.sh;
      for (const o of oaks) if (!o.shaken && Math.abs(wx - o.x) < 15 && wy > o.y - 44 && wy < o.y + 10) { goDo(o.x - 15, o.y + 8, 10, () => { E.sh = { o, t: 0, n: 0, k: (o.x | 0) * 7 }; G.sfx('huff', { x: b.x, y: b.y, vol: 0.5 }); }); return true; }
      return false;
    },
    things(E, out) { if (E.sap) out.push(E.sap); },
    overlay(E, ctx, view) { if (E.state === 'wait' || E.sh) return; let first = true; for (const o of oaks) if (!o.shaken) { ring(ctx, view, o.x, o.y - 12, 12); if (first && F.acorns === 0) arrow(ctx, view, o.x, o.y - 34); first = false; } },
  });

  // ============================================================================================
  // The bees' bargain. A hive in an old stump, hard by the trail. She rears up to crack it; the hive comes out and
  // talks her down; a favor (a toad who eats them at their own door will move for a bear, not for bees); three combs;
  // and the three of them sit in the grass and eat honey. Hard to miss, nothing to fail.
  {
    const tr0 = (w.S.world.paths || [])[0] || []; let tp = null;
    for (let i = 1; i < tr0.length; i++) { const a = tr0[i - 1], c = tr0[i]; if ((a[1] - 1300) * (c[1] - 1300) <= 0 && a[1] !== c[1]) { const u = (1300 - a[1]) / (c[1] - a[1]); tp = { x: a[0] + (c[0] - a[0]) * u, y: 1300 }; } }
    if (tp) {
      const side = w.kindAt(tp.x - 40, tp.y) === 2 || w.inside(tp.x - 60, tp.y) < 20 ? 1 : -1; // the side away from the water
      const hv = ground(tp.x + side * 30, tp.y - 6), td = { x: hv.x + side * 15, y: hv.y + 9 }, fld = ground(hv.x + side * 34, hv.y + 46);
      openUp(hv.x + side * 22, hv.y - 44, 125, 250); // nothing grows over the hive or the grass they sit in
      const bees = Array.from({ length: 16 }, (_, i) => ({ a: i * 2.4, r: 3 + (i % 5), s: 2.2 + (i % 4) * 0.7, h: 6 + (i % 6) }));
      const H = { out: 0, calm: 0, combs: 0 }; // how far the swarm is out of the stump (0..1), and how settled
      const hive = { k: 3, x: hv.x, y: hv.y, draw(ctx, sx, sy, world) {
        sx = Math.round(sx); sy = Math.round(sy); world.shadow(ctx, sx, sy, 8); stumpDraw(ctx, sx, sy, 1.25);
        ctx.fillStyle = '#1a0e08'; ctx.fillRect(sx - 3, sy - 8, 6, 5); ctx.fillStyle = '#e8a82a'; ctx.fillRect(sx - 2, sy - 7, 4, 2); ctx.fillStyle = '#ffd86a'; ctx.fillRect(sx - 2, sy - 7, 2, 1); ctx.fillStyle = '#e8a82a'; ctx.fillRect(sx + 1, sy - 3, 1, 2 + ((world.t * 1.5) % 2 | 0));
        const R = 5 + H.out * 20, t = world.t; // the hive itself: a few at the door, or all of them in the air
        for (const q of bees) { const rr = q.r + R * (0.4 + 0.6 * Math.abs(Math.sin(q.a * 1.7))), a = q.a + t * q.s * (1 - 0.6 * H.calm), bx = Math.round(sx + Math.cos(a) * rr), by = Math.round(sy - 8 - H.out * q.h - Math.sin(a * 1.3) * rr * 0.45); ctx.fillStyle = (t * 14 + q.a) % 2 < 1 ? '#ffd23a' : '#2a1c10'; ctx.fillRect(bx, by, 1, 1); if (H.out > 0.3) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(bx, by - 1, 1, 1); } }
      } };
      const comb = (x, y) => ({ k: 3, x, y, z: 0, draw(ctx, sx, sy) { sx = Math.round(sx); sy = Math.round(sy - this.z); ctx.fillStyle = '#7a4a10'; ctx.fillRect(sx - 4, sy - 4, 8, 5); ctx.fillStyle = '#f0b030'; ctx.fillRect(sx - 3, sy - 4, 6, 4); ctx.fillStyle = '#ffe07a'; ctx.fillRect(sx - 3, sy - 4, 2, 1); ctx.fillRect(sx, sy - 3, 2, 1); ctx.fillStyle = '#c88418'; ctx.fillRect(sx - 1, sy - 2, 1, 1); ctx.fillRect(sx + 2, sy - 1, 1, 1); } });
      G.events.add({
        id: 'honey', first: 'wait', leave: 230, back: 120, home: () => hv,
        setup(E) {
          const voice = (dx, bh) => E.actor('bee', hv.x + dx, hv.y, { bh, sh: 0, voice: 'bird', draw() {} });
          E.hiveV = voice(0, 34); E.small = voice(9, 24);                       // the hive speaks as one. Mostly
          E.toad = E.actor('frog', td.x, td.y, { sh: 3, bh: 10, yaw: side > 0 ? Math.PI : 0, voice: 'frog' });
          E.combs = []; E.eat = 0; E.hop = 0;
        },
        idle(E, dt) {
          const st = E.state, wantOut = st === 'stop' || st === 'ask' || st === 'toad' || st === 'pay' ? 1 : st === 'take' ? 0.5 : 0;
          H.out += (wantOut - H.out) * Math.min(1, dt * (wantOut > H.out ? 5 : 1.2)); H.calm += ((st === 'pay' || st === 'take' || st === 'feast' || st === 'after' ? 1 : 0) - H.calm) * Math.min(1, dt);
          if (E.hop > 0) { const t = E.toad; E.hop -= dt; const u = 1 - Math.max(0, E.hop) / 1.6, k = Math.min(1, u * 1.3); t.x = td.x + side * 26 * k; t.y = td.y + 14 * k; t.z = Math.abs(Math.sin(k * Math.PI * 2)) * 6 * (1 - k * 0.5); t.mv = k < 1; }
        },
        away(E) { for (const c of w.cubs) free(c, 'honey'); if (E.mine) { E.mine = false; b.lock = false; b.pose = null; } },
        back2(E) { if (E.state === 'toad') E.say(E.hiveV, ['The toad, bear. He is still at our door.']); else if (E.state === 'take') E.say(E.hiveV, ['Your comb. It is on the grass. We are not carrying it.']); },
        states: {
          wait: { update(E) { // Bramble has his nose at it before she gets there
            if (G.intro || F.lostOn) return; const d = dist(b, hv);
            if (d < 120) { const c = w.cubs[0]; if (!c.lead || c.leadBy === 'honey') { c.lead = { x: hv.x - side * 10, y: hv.y + 7 }; c.leadBy = 'honey'; } }
            if (d < 30 && !b.lock && !G.events.busy) E.go('rear');
          } },
          rear: { // up on her hind legs, one paw back...
            live: true,
            enter(E) { E.mine = true; b.lock = true; b.go = false; b.pose = 'stand'; b.yawT = Math.atan2((hv.y - b.y) / ysc, hv.x - b.x); G.sfx('huff', { x: b.x, y: b.y, vol: 0.6 }); },
            update(E) { b.go = false; if (E.t > 1.1) E.go('stop'); },
          },
          stop: {
            live: true,
            enter(E) {
              G.sfx('buzz', { x: hv.x, y: hv.y, vol: 0.9 }); for (const c of w.cubs) free(c, 'honey');
              E.say(E.hiveV, ['STOP.', 'Paws. Down.'], { delay: 0.1 });
            },
            update(E) { b.go = false; if (E.t > 2.6 && b.pose === 'stand') { b.pose = null; } if (!E.talking) { b.lock = false; E.mine = false; E.go('ask'); } },
          },
          ask: {
            live: true,
            enter(E) {
              E.say(E.hiveV, ['Thank you.', 'We are the hive. We speak as one.'], { delay: 0.2 });
              E.say(E.small, ['Hello!']);
              E.say(E.hiveV, ['Mostly.', 'Every autumn, a bear. A whole summer, gone in one paw.', 'A bargain, this year. There is a toad at our door. He eats us as we come out.', 'Three weeks we have asked. He does not move for bees.']);
              E.say(E.toad, ['Mm.']);
              E.say(E.hiveV, ['Move him, and there is honey in it.']);
            },
            update(E, dt) { cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'honey'); E.face(E.toad, hv.x, hv.y, dt); if (!E.talking) E.go('toad'); },
          },
          toad: { // one thing to do: go and stand over the toad
            live: true,
            enter(E) { E.nag = 9; E.n = 0; },
            update(E, dt) {
              cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'honey'); E.nag -= dt;
              if (E.nag < 0 && !E.talking && E.n < 2) { E.nag = 12; E.say(E.n++ ? E.small : E.hiveV, E.n > 1 ? ['Just stand on him a bit!'] : ['The toad, bear. Go and look at him. Closely.']); if (E.n > 1) E.say(E.hiveV, ['We do not say "stand on him", Hazel.']); }
            },
          },
          loom: { // she lowers her head over him. That is all it takes
            live: true,
            enter(E) { const L = G.life; if (L && L.bub) for (let i = L.bub.length - 1; i >= 0; i--) if ((L.bub[i].e === E.hiveV || L.bub[i].e === E.small || L.bub[i].e === E.toad) && L.bub[i].start > w.t + 0.05) L.bub.splice(i, 1); E.talk = 0; // she has gone to do it: the hive stops explaining
              E.mine = true; b.lock = true; b.go = false; b.pose = 'eat'; b.yawT = Math.atan2((E.toad.y - b.y) / ysc, E.toad.x - b.x); G.sfx('huff', { x: b.x, y: b.y, vol: 0.5 }); E.say(E.toad, ['...', 'I was leaving anyway.'], { delay: 0.9 }); },
            update(E) { b.go = false; if (E.t > 2.2 && E.once('hop')) { E.hop = 1.6; G.sfx('frog', { x: td.x, y: td.y }); } if (E.t > 3 && b.lock) { b.lock = false; b.pose = null; E.mine = false; } if (E.t > 3 && !E.talking) E.go('pay'); },
          },
          pay: {
            live: true,
            enter(E) {
              E.say(E.hiveV, ['He moved.', 'Three weeks. And he moved for a BEAR.'], { delay: 0.2 });
              E.say(E.hiveV, ['A bargain is a bargain. Comb. Three pieces. The old comb, from the back.']);
              E.say(E.small, ['The GOOD comb!']);
              E.say(E.hiveV, ['Not the good comb, Hazel.', '...', 'Fine. The good comb.']);
            },
            update(E) {
              cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'honey');
              if (!E.talking && E.once('drop')) { [[-6, 13], [3, 16], [-14, 18]].forEach(([dx, dy], i) => E.after(i * 0.35, () => { const c = comb(hv.x + dx * -side, hv.y + dy); c.z = 10; E.combs.push(c); G.sfx('plop', { x: c.x, y: c.y, vol: 0.5 }); })); E.after(1.4, () => { E.say(E.hiveV, ['Take it to the grass and sit down with it.', 'Not here. You are large, and we are nervous.']); E.go('take'); }); }
              for (const c of E.combs) c.z = Math.max(0, c.z - 0.6);
            },
          },
          take: { live: true, update(E) { for (const c of E.combs) c.z = Math.max(0, c.z - 0.6); cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'honey'); } },
          feast: { // the three of them in the grass with a comb each
            live: true,
            enter(E) { E.mine = true; b.lock = true; b.go = false; b.pose = 'sit'; b.yawT = Math.PI / 2; E.combs.forEach((c, i) => { c.x = fld.x + [0, 13, -13][i] + 3; c.y = fld.y + [7, 9, 9][i]; c.z = 0; }); G.sfx('munch', { x: b.x, y: b.y }); if (G.music) G.music('nod'); },
            update(E, dt) {
              b.go = false; cubs(true, [[fld.x + 13, fld.y + 5], [fld.x - 13, fld.y + 5]], [E.t > 9 ? 'lie' : 'eat', E.t > 9 ? 'lie' : 'eat'], 'honey'); E.eat += dt;
              if (E.t > 1.5 && E.t < 9) b.pose = (E.t % 2.4) < 1.5 ? 'eat' : 'sit'; else b.pose = 'sit';
              if (E.eat > 1.6 && E.t < 9) { E.eat = 0; feedAll(0.16); G.sfx('munch', { x: b.x, y: b.y, vol: 0.6 }); if (G.fx) G.fx.burst(b.x + (Math.random() - 0.5) * 20, b.y - 6, 'petal', 2, 8); }
              if (E.t > 5 && E.combs.length > 2) E.combs.pop(); if (E.t > 7 && E.combs.length > 1) E.combs.pop(); if (E.t > 9 && E.combs.length) E.combs.pop();
              if (E.t > 9.5 && E.once('h')) { if (G.fx) { G.fx.heart(b.x, b.y, 30); for (const c of w.cubs) G.fx.heart(c.x, c.y, 14); } soothe(0.5); G.note('honey', "The bees' bargain"); E.say(E.hiveV, ['Same time next year, bear.']); E.say(E.small, ['Bring the big one for the toad!']); E.say(E.hiveV, ['...Yes. Do.']); }
              if (E.t > 12 && (w.ptr.raw || E.t > 30)) { b.lock = false; b.pose = null; E.mine = false; for (const c of w.cubs) free(c, 'honey'); E.done = true; E.go('after'); } // they sit for as long as she likes
            },
          },
          after: {},
        },
        tap(E, wx, wy) {
          if (E.state === 'wait' && Math.abs(wx - hv.x) < 14 && wy > hv.y - 24 && wy < hv.y + 8) { b.tx = hv.x - side * 14; b.ty = hv.y + 6; b.go = true; return true; }
          if ((E.state === 'toad' || (E.state === 'ask' && E.t > 12)) && Math.abs(wx - E.toad.x) < 16 && Math.abs(wy - E.toad.y + 4) < 16) { goDo(E.toad.x - side * 12, E.toad.y + 5, 9, () => E.go('loom')); return true; }
          if (E.state === 'take' && E.combs.length && Math.hypot(wx - (hv.x - side * 6), wy - (hv.y + 15)) < 26) { goDo(hv.x - side * 4, hv.y + 22, 10, () => { for (const c of E.combs) c.z = 9; E.carry = true; goDo(fld.x, fld.y, 9, () => { E.carry = false; E.go('feast'); }); }); return true; }
          if (E.state === 'take' && E.carry) { goDo(fld.x, fld.y, 9, () => { E.carry = false; E.go('feast'); }); return true; } // any touch while she has it: on to the grass
          return E.state === 'rear' || E.state === 'loom' || (E.state === 'feast' && E.t < 12);
        },
        things(E, out) { out.push(hive); if (E.carry) E.combs.forEach((c, i) => { c.x = b.x + Math.cos(b.yaw) * 11 + (i - 1) * 2; c.y = b.y + 0.7 + i * 0.1; c.z = 9 + i; }); for (const c of E.combs) out.push(c); },
        overlay(E, ctx, view) {
          const st = E.state;
          if (st === 'wait' && dist(b, hv) < 150) { ring(ctx, view, hv.x, hv.y - 8, 11); arrow(ctx, view, hv.x, hv.y - 30); }
          if (st === 'toad' || (st === 'ask' && E.t > 12)) { ring(ctx, view, E.toad.x, E.toad.y - 3, 9); arrow(ctx, view, E.toad.x, E.toad.y - 20); }
          if (st === 'take' && E.combs.length) { if (E.carry) { ring(ctx, view, fld.x, fld.y, 12); arrow(ctx, view, fld.x, fld.y - 20); } else { ring(ctx, view, hv.x - side * 6, hv.y + 15, 12); arrow(ctx, view, hv.x - side * 6, hv.y - 2); } }
        },
      });
    }
  }

  // ============================================================================================
  // The run pool: red fish going up to spawn. Here a swipe lands. Bramble gets one of his own.
  const rp = P(sp.runPool), prx = 96, pry = 34;
  const run = Array.from({ length: 14 }, (_, i) => ({ u: hash2(i, 1, 4), v: hash2(i, 2, 4) * 2 - 1, s: 0.05 + hash2(i, 3, 4) * 0.05 }));
  const flying = [];
  const hr = ground(rp.x + 70, rp.y + pry + 14);
  G.events.add({
    id: 'run', first: 'wait',
    setup(E) {
      E.h = E.actor('heron', hr.x, hr.y, { sh: 5, bh: 40, yaw: 3 }); E.cd = 0; E.br = null; openUp(rp.x, rp.y, 110, 90);
      E.shoal = { k: 3, x: rp.x, y: rp.y - pry, draw(ctx, sx, sy) {
        sy += pry; const t = w.t, thin = F.fish > 5 ? 4 : run.length;
        for (let i = 0; i < thin; i++) { const f = run[i], u = (f.u + t * f.s) % 1, x = Math.round(sx + (u * 2 - 1) * prx * 0.8), y = Math.round(sy + f.v * pry * 0.55 * Math.sqrt(1 - (u * 2 - 1) ** 2) + Math.sin(t * 3 + i) * 1.5); ctx.globalAlpha = 0.85 * Math.min(1, u * 6, (1 - u) * 6); ctx.fillStyle = '#7a1410'; ctx.fillRect(x, y, 6, 2); ctx.fillStyle = '#e04a30'; ctx.fillRect(x + 1, y, 4, 1); ctx.fillStyle = '#7a1410'; ctx.fillRect(x - 2, y - 1 + ((t * 6 + i) & 1), 2, 2); }
        ctx.globalAlpha = 1;
      } };
    },
    things(E, out) { out.push(E.shoal); },
    idle(E, dt) {
      if (E.cd > 0) E.cd -= dt;
      for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.u += dt * 1.8; if (f.u >= 1) flying.splice(i, 1); }
      const B = E.br; if (!B) return;
      const c = w.cubs[0]; B.t += dt;
      if (B.st === 0) { c.lead = { x: B.x, y: B.y }; c.leadBy = 'run'; if (dist(c, B) < 8 || B.t > 5) { B.st = 1; B.t = 0; G.sfx('splash', { x: c.x, y: c.y, vol: 0.6 }); if (G.fx) G.fx.splash(c.x, c.y - 4, 0.7); } }
      else if (B.st === 1) { c.lead = { x: c.x, y: c.y }; c.pose = 'stand'; c.poseBy = 'run'; if (B.t > 0.5 && E.once('brs')) { E.say(E.h, ['He has one.', 'He has no idea what to do with it.'], { delay: 0.2 }); G.sfx('squeak', { x: c.x, y: c.y, vol: 0.7 }); } if (B.t > 2.6) { B.st = 2; B.t = 0; c.pose = 'lie'; G.sfx('thump', { x: c.x, y: c.y, vol: 0.5 }); if (G.fx) G.fx.dust(c.x, c.y); } }
      else { if (B.t > 2) { N.feed('bramble', 0.3); if (G.fx) G.fx.heart(c.x, c.y, 12); free(c, 'run'); E.br = null; E.say(E.h, ['None of them do, the first time.'], { delay: 0.3 }); G.note('bramblefish', "Bramble's fish"); } }
    },
    states: {
      wait: { update(E) { if (!G.intro && dist(b, rp) < 150 && E.onScreen(E.h)) E.go('open'); } },
      open: { enter(E) { E.say(E.h, ['Red ones. They only run on this side.', 'Wade in. You cannot miss them, they are not looking.'], { delay: 0.4 }); }, update(E, dt) { if (E.near(E.h, 120)) E.face(E.h, b.x, b.y, dt); } },
    },
    tap(E, wx, wy) {
      if (b.lock || ((wx - rp.x) / (prx + 4)) ** 2 + ((wy - rp.y) / (pry + 4)) ** 2 > 1 || w.kindAt(wx, wy) !== 2) return false;
      if (b.wet && Math.hypot(wx - b.x, (wy - b.y) / ysc) < 50) {
        if (E.cd > 0) return true; E.cd = 0.7;
        b.yawT = Math.atan2((wy - b.y) / ysc, wx - b.x); b.pose = 'swipe'; G.sfx('splash', { x: wx, y: wy, vol: 0.7 }); if (G.fx) { G.fx.splash(wx, wy, 0.9); G.fx.burst(wx, wy, 'water', 8, 6); }
        E.after(0.5, () => { if (b.pose === 'swipe') b.pose = null; });
        F.fish++; const rich = F.fish <= 5, c = w.cubs[F.fish % 2]; flying.push({ x: wx, y: wy, tx: F.fish % 3 === 0 ? b.x : c.x, ty: F.fish % 3 === 0 ? b.y : c.y, u: 0 });
        E.after(0.6, () => { feedAll(rich ? 0.26 : 0.05); G.sfx('munch', { x: b.x, y: b.y }); });
        if (F.fish === 1) G.note('run', 'The red run');
        if (F.fish === 2 && !E.br) { const g = ground(rp.x - 30, rp.y + pry + 8); E.br = { st: 0, t: 0, x: g.x, y: g.y }; }
        if (F.fish === 5) E.say(E.h, ['That is the thick of them gone by.', 'Leave me the stragglers. I have a winter too.'], { delay: 0.8 });
      } else { b.tx = wx; b.ty = wy; b.go = true; }
      return true;
    },
    overlay(E, ctx, view) {
      if (F.fish < 3 && !b.lock && E.state !== 'wait' && dist(b, rp) < 220) { ring(ctx, view, rp.x, rp.y, 16); if (F.fish === 0) arrow(ctx, view, rp.x, rp.y - 18); }
      for (const f of flying) { const x = f.x + (f.tx - f.x) * f.u, y = f.y + (f.ty - f.y) * f.u - Math.sin(f.u * Math.PI) * 24, [fx2, fy2] = view.fine(x, y); ctx.fillStyle = '#5a100c'; ctx.fillRect(Math.round(fx2) - 3, Math.round(fy2) - 1, 7, 3); ctx.fillStyle = '#e8503a'; ctx.fillRect(Math.round(fx2) - 2, Math.round(fy2) - 1, 5, 2); }
      const B = E.br; if (B && B.st === 1) { const c = w.cubs[0], [cx, cy] = view.fine(c.x, c.y); ctx.fillStyle = '#5a100c'; ctx.fillRect(Math.round(cx) - 4, Math.round(cy) - 25, 8, 4); ctx.fillStyle = '#e8503a'; ctx.fillRect(Math.round(cx) - 3, Math.round(cy) - 24, 6, 2); ctx.fillStyle = '#5a100c'; ctx.fillRect(Math.round(cx) + 4, Math.round(cy) - 26 + ((view.t * 8) & 1), 2, 3); }
    },
  });

  // ============================================================================================
  // The bramble bank: the last dark berries. The birds have been at them since dawn.
  const bb = P(sp.brambles);
  G.events.add({
    id: 'brambles', first: 'wait',
    setup(E) { const p = (w.props || {}).berry2, at = p ? { x: p.x + 4, y: p.y + 2 } : bb; E.wp = E.actor('woodpecker', at.x, at.y, { z: 12, sh: 0, bh: 26, yaw: 1.2 }); },
    idle(E) { const n = D ? (D.t > 0.75 ? 3 : D.t > 0.5 ? 2 : D.t > 0.3 ? 1 : 0) : 0, list = (G.food && G.food.berries) || []; for (const B of list) if (B.bites < n && G.food.pick) { B.bites++; G.food.pick(B); } },
    states: {
      wait: { update(E) { if (!G.intro && E.near(E.wp, 96) && E.onScreen(E.wp) && !G.events.busy) E.go('said'); } },
      said: { enter(E) { E.say(E.wp, ['The last of them.', 'We have been at these since dawn. Sorry.', 'Well. Not very sorry.', 'The dark ones are the sweetest. Go on.'], { delay: 0.3 }); }, update(E, dt) { if (E.near(E.wp, 110)) E.face(E.wp, b.x, b.y, dt); } },
    },
  });

  // ============================================================================================
  // The squirrel's accounts. Dig anywhere and it turns out to be hers; she follows, reading out the debt;
  // every dig after that is one of her OTHER stores, which she had lost. She softens, rides Moss, shows her best stump.
  const stp = ground(sp.stump[0], sp.stump[1]);
  if (G.food && G.food.digs) for (const q of [[820, 640], [650, 1180], [800, 1420], [840, 1850], [720, 2080], [640, 2300]]) { const g = ground(q[0], q[1]); if (!G.food.digs.some(d => Math.hypot(d.x - g.x, d.y - g.y) < 60)) G.food.digs.push({ x: g.x, y: g.y, dug: false }); }
  // every dig must be on ground she can reach, and not under a crown
  if (G.food && G.food.digs) for (const d of G.food.digs) { if (w.inside(d.x, d.y) < 14 || w.kindAt(d.x, d.y) === 2) { const g = ground(d.x, d.y); d.x = g.x; d.y = g.y; } openUp(d.x, d.y, 34, 80); }
  const NAG = [
    ['Forty-one. You owe forty-one.', 'I am not leaving. I have nothing else on today.', 'Do you know how long forty-one takes? Do you?', 'The small one is chewing. I can see him chewing.', 'That is interest. I am charging interest.', 'I have other stores, you know. Somewhere. I forget where.'],
    ['Twenty-seven.', 'You dig neatly. For a bear.', 'I am still cross. Slightly less.', 'Keep the big cub off the next one.'],
    ['Fourteen. It hardly seems worth shouting.', 'I forget half of what I bury. Everybody does.', 'That is where oak trees come from. Me. Forgetting.', 'The small one has a kind face. I have decided.'],
  ];
  const FOUND = [
    ['That is... mine. That is MINE!', 'I buried that in the spring. I looked for it for a week.', 'Fourteen in there. Call it twenty-seven owing.'],
    ['The root store! I thought the jay had that one.', 'I have said things about the jay.', 'Thirteen. Fourteen owing.'],
    ['Oh.', 'Oh, I remember this one.', 'I buried this the day my kits left.', 0.8, 'Fifteen. That is one over.', 'I owe YOU one. Do not spend it.'],
  ];
  const RIDE = ['Left a bit. No. I do not know. I am enjoying this.', 'You will be eating for the three of you until the snow. I know the look.', 'I have a stump. Down by the east bank. Take the side path when you see it.', 'It is my best one. I do not show it.'];
  G.events.add({
    id: 'accounts', first: 'wait',
    setup(E) { E.sq = E.actor('squirrel', 0, 0, { hidden: true, sh: 3, bh: 16 }); E.stump = { k: 3, x: stp.x, y: stp.y, draw(ctx, sx, sy) { stumpDraw(ctx, Math.round(sx), Math.round(sy), 1.5); } }; E.nag = 6; E.ni = 0; E.cone = 20; E.said = 0; openUp(stp.x, stp.y, 60); },
    states: {
      wait: { update(E) { const d = G.food && G.food.digs.find(q => q.dug); if (d && !(G.food.act && G.food.act.type === 'dig')) { const s = E.sq; s.hidden = false; s.x = d.x + 96; s.y = d.y - 30; E.go('rage'); } } },
      rage: {
        update(E, dt) {
          const s = E.sq;
          if (!E.flags.there) { if (E.walk(s, b.x + 22, b.y + 6, 84, dt) || E.dist(s) < 26) { E.flags.there = 1; G.sfx('chitter', { x: s.x, y: s.y, vol: 0.9 }); E.say(s, ['STOP. Paws where I can see them.', 'That was mine. That was the east bank store.', 'Forty-one nuts. I counted them in. I count everything.', 'You owe forty-one.'], { delay: 0.2 }); } return; }
          E.face(s, b.x, b.y, dt); if (E.dist(s) > 40) E.walk(s, b.x + 22, b.y + 6, 60, dt);
          if (!E.talking) E.go('follow');
        },
      },
      follow: {
        update(E, dt) {
          const s = E.sq, d = E.dist(s), tx = b.x - Math.cos(b.yaw) * 24 + 8, ty = b.y - Math.sin(b.yaw) * 12 + 7;
          if (d > 30) E.walk(s, tx, ty, d > 110 ? 96 : 58, dt); else E.face(s, b.x, b.y, dt);
          const paid = Math.min(3, G.food.digs.filter(q => q.dug).length - 1);
          if (paid > F.paid && !(G.food.act && G.food.act.type === 'dig')) { F.paid++; E.say(s, FOUND[F.paid - 1], { delay: 0.5 }); G.sfx('chitter', { x: s.x, y: s.y, vol: 0.7 }); if (G.fx) G.fx.heart(s.x, s.y, 10); E.ni = 0; E.nag = 9; if (F.paid === 3) { E.go('mount'); } return; }
          if (E.talking || G.events.busy) return;
          E.nag -= dt; E.cone -= dt;
          if (E.nag < 0) { const L = NAG[F.paid] || NAG[0]; E.say(s, [L[E.ni % L.length]]); E.ni++; E.nag = 11 + (E.ni % 3) * 3; if (F.paid === 0 && E.ni === 6 && E.once('hint')) E.say(s, ['Your nose is better than mine. Find me one and we will talk.'], { delay: 3.4 }); }
          if (F.paid === 0 && E.cone < 0 && d < 60) { E.cone = 26; const k = 0.9; bits.push({ x: s.x, y: s.y, z: 8, vx: (b.x - s.x) / k, vy: (b.y - s.y) / k, vz: 70, col: '#6a4a2a', life: 2 }); E.after(1, () => E.say(s, ['That one was free.'])); }
        },
      },
      mount: {
        update(E, dt) { const s = E.sq, m = w.cubs[1]; if (E.talking) { E.face(s, b.x, b.y, dt); if (E.dist(s) > 60) E.walk(s, b.x + 18, b.y + 8, 70, dt); return; } if (E.once('up')) E.say(s, ['Hold still, small one. I am getting on.']); if (E.walk(s, m.x, m.y + 1, 80, dt) || dist(s, m) < 6) { G.sfx('squeak', { x: m.x, y: m.y, vol: 0.5 }); E.say(s, ['This is much better than walking.'], { delay: 0.6 }); E.nag = 10; E.ni = 0; E.go('ride'); } },
      },
      ride: {
        update(E, dt) {
          const s = E.sq, m = w.cubs[1]; s.x = m.x - Math.cos(m.yaw) * 1; s.y = m.y + 0.6; s.z = 9 + (m.z || 0); s.yaw = m.yaw; s.sh = 0;
          if (dist(b, stp) < 110 && !G.events.busy) { E.go('show'); return; }
          if (E.talking || G.events.busy) return;
          E.nag -= dt; if (E.nag < 0 && E.ni < RIDE.length && !G.floorBusy(s)) { E.say(s, [RIDE[E.ni++]]); E.nag = 20; } // she waits her turn: the hare may be talking
        },
      },
      show: {
        live: true,
        enter(E) { E.say(E.sq, ['Here. Stop here. Let me down.', 'Nobody knows about this one.', 'Not the jay. Especially not the jay.', 'Go on. All of it. I cannot count that high anyway.'], { delay: 0.3 }); E.sq.sh = 3; },
        update(E, dt) { const s = E.sq; if (s.z > 10.5 || dist(s, stp) > 3) { s.z = Math.max(10, (s.z || 0) - dt * 4); E.walk(s, stp.x, stp.y + 1, 70, dt); } else { s.z = 10 * 1.5; E.face(s, b.x, b.y, dt); } },
      },
      feast: {
        live: true,
        enter(E) { b.lock = true; b.pose = 'eat'; G.sfx('munch', { x: b.x, y: b.y }); },
        update(E, dt) {
          E.sq.z = 15; cubs(true, [[stp.x - 16, stp.y + 9], [stp.x + 15, stp.y + 10]], ['eat', 'eat'], 'feast');
          if (E.t > 1.2 && E.once('fed')) { feedAll(0.45); soothe(0.5); if (G.fx) G.fx.heart(b.x, b.y, 22); if (G.music) G.music('nod'); }
          if (E.t > 3.4 && E.once('bye')) { b.lock = false; b.pose = null; E.say(E.sq, ['Forty-one.', 'I had the number wrong, you know. It was forty.', 0.6, 'Mind how you go. Down is easy. Winter is not.']); G.note('accounts', "The squirrel's accounts"); }
          if (E.t > 5 && !E.talking) { cubs(false, null, null, 'feast'); E.done = true; E.go('after'); }
        },
      },
      after: { update(E, dt) { if (E.near(E.sq, 90)) E.face(E.sq, b.x, b.y, dt); } },
    },
    away(E) { if (E.state === 'feast') { b.lock = false; b.pose = null; } },
    tap(E, wx, wy) {
      if (E.state !== 'show' || b.lock) return false;
      if (Math.hypot(wx - stp.x, (wy - (stp.y - 6)) / ysc) < 22) { goDo(stp.x - 16, stp.y + 4, 12, () => E.go('feast')); return true; }
      return false;
    },
    things(E, out) { out.push(E.stump); },
    overlay(E, ctx, view) {
      if (E.state === 'show' && !b.lock) { ring(ctx, view, stp.x, stp.y - 6, 14); arrow(ctx, view, stp.x, stp.y - 30); }
      if (E.state === 'follow' && !(G.food.act)) { let best = null, bd = 190; for (const q of G.food.digs) { if (q.dug) continue; const d = dist(b, q); if (d < bd) { bd = d; best = q; } } if (best) { ring(ctx, view, best.x, best.y, 9); if (F.paid === 0) arrow(ctx, view, best.x, best.y - 12); } }
    },
  });

  // ============================================================================================
  // The hare who is half white. He walks with the family, because a bear is good cover.
  const hs = ground(640, 1190), wr = P(sp.wolfRock);
  const HARE = [
    ['Look at me. Half and half.', 'Brown where the snow is not. White where the leaves are not.', 'Twice a year I match nothing at all.'],
    ['I get thin for winter. You lot get round.', 'Seems unfair.'],
    ['The elk sent word down, you know. Both sides of the mountain.', 'Watch for the late bear, she said. And her two.', 'See they get down.', 'Nobody argues with her.'],
    ['So I am watching. This is me, watching.', 'I had not planned on doing it from so close.'],
    ['It was all up, in the spring. Everybody going up.', 'Now it is all down. Same animals. Fatter.'],
    ['My mother went white in a week.', 'I am taking a month about it.', 'She said I never finish anything.'],
    ['Nothing fruited on this stretch. It happens.', 'The year gives out in patches before it gives out altogether.'],
  ];
  const hareE = G.events.add({
    id: 'hare', first: 'wait',
    setup(E) { E.h = E.actor('hare', hs.x, hs.y, { sh: 4, bh: 18, yaw: 4.2 }); E.ch = 0; E.next = 0; E.with = false; },
    states: {
      wait: { update(E, dt) { if (!G.intro && E.near(E.h, 76) && E.onScreen(E.h) && !G.events.busy) { E.say(E.h, ['A bear. Good.', 'Walk on. I will walk with you.', 'Nothing hunts a hare that is standing next to that.', 'A bear is good cover.'], { delay: 0.3 }); E.next = b.y + 150; E.go('with'); } } },
      with: {
        enter(E) { E.with = true; },
        update(E, dt) {
          const h = E.h, d = E.dist(h), shy = dist(b, wr) < 130, side = Math.cos(b.yaw) > 0 ? 1 : -1;
          const tx = shy ? wr.x + 150 : b.x + Math.cos(b.yaw) * 18 - Math.sin(b.yaw) * 22, ty = shy ? wr.y + 70 : b.y + Math.sin(b.yaw) * 9 + Math.cos(b.yaw) * 11 * side + 8;
          if (Math.hypot(h.x - tx, (h.y - ty) / ysc) > (b.moving ? 10 : 26)) { E.walk(h, tx, ty, d > 120 ? 110 : b.run ? 92 : 50, dt); h.z = Math.abs(Math.sin(h.ph * TAU)) * 3; } else { h.z = 0; E.face(h, b.x, b.y, dt); }
          if (shy && E.once('shy')) E.say(h, ['I will wait over here.', 'No reason.']);
          if (E.talking || G.events.busy || shy) return;
          if (b.y > 2520 && !F.lostOn) { E.say(h, ['This is me. I stop where the pines stop.', 'Go well, bear. Both of yours, too.']); E.with = false; E.done = true; G.note('hare', 'The hare who is half white'); E.go('after'); return; }
          if (b.y > E.next && E.ch < HARE.length && d < 70 && !G.floorBusy(h)) { E.say(h, HARE[E.ch++], { delay: 0.3 }); E.next = b.y + 170; }
        },
      },
      after: { update(E, dt) { E.h.z = 0; if (E.near(E.h, 100)) E.face(E.h, b.x, b.y, dt); } },
    },
  });
  const hareSay = (lines, o) => { const E = hareE; if (E && E.with && E.dist(E.h) < 140) { E.say(E.h, lines, o); return true; } return G.gossip ? G.gossip(b, [].concat(lines).filter(l => typeof l === 'string'), Object.assign({ ring: true }, o)) : false; };

  // ============================================================================================
  // The maple hollow: a drift of leaves. Tap it and whoever is nearest goes in.
  const mp = ground(sp.maples[0] - 24, sp.maples[1] + 46);
  G.events.add({
    id: 'leaves', first: 'open',
    setup(E) { E.pile = { k: 3, x: mp.x, y: mp.y + 4, puff: 0, draw(ctx, sx, sy) { sx = Math.round(sx); sy = Math.round(sy); const cols = ['#c8501c', '#e88a24', '#f0b83a', '#a83a18', '#d8682a']; const pf = this.puff > 0 ? 2 : 0; for (let j = 0; j < 13; j++) { const hw = Math.round(23 * Math.sqrt(1 - ((j - 12) / 13) ** 2)) + pf; ctx.fillStyle = '#3a1a0c'; ctx.fillRect(sx - hw - 1, sy - 13 + j + pf, hw * 2 + 3, 2); } for (let j = 0; j < 13; j++) { const hw = Math.round(23 * Math.sqrt(1 - ((j - 12) / 13) ** 2)) + pf; for (let i = -hw; i <= hw; i += 2) { ctx.fillStyle = cols[(hash2(i, j, 31) * cols.length) | 0]; ctx.fillRect(sx + i, sy - 13 + j + pf, 2, 1); } } } }; E.j = null; E.n = 0; openUp(mp.x, mp.y, 60); },
    idle(E, dt) {
      if (E.pile.puff > 0) E.pile.puff -= dt;
      const J = E.j; if (!J) return; J.t += dt;
      const c = J.c;
      if (J.st === 0) { c.lead = { x: mp.x - 10, y: mp.y + 6 }; c.leadBy = 'pile'; if (dist(c, c.lead) < 8 || J.t > 6) { J.st = 1; J.t = 0; } }
      else if (J.st === 1) { c.lead = { x: mp.x, y: mp.y + 2 }; const u = Math.min(1, J.t / 0.5); c.x += (mp.x - c.x) * Math.min(1, dt * 8); c.y += (mp.y + 2 - c.y) * Math.min(1, dt * 8); c.z = Math.sin(u * Math.PI) * 15; if (u >= 1) { J.st = 2; J.t = 0; c.z = 0; c.pose = 'lie'; c.poseBy = 'pile'; boom(E); N.add(c === w.cubs[0] ? 'bramble' : 'moss', 'fear', -0.4); N.add(c === w.cubs[0] ? 'bramble' : 'moss', 'tired', -0.06); } }
      else if (J.t > 1.6) { free(c, 'pile'); E.j = null; }
    },
    states: { open: {} },
    tap(E, wx, wy) {
      if (b.lock || E.j || Math.hypot(wx - mp.x, (wy - (mp.y - 4)) / ysc) > 24) return false;
      const near = w.cubs.filter(c => !c.lead && dist(c, mp) < 150).sort((p, q) => dist(p, mp) - dist(q, mp))[0];
      if (near && (dist(near, mp) < dist(b, mp) + 30 || E.n % 3 !== 2)) E.j = { c: near, st: 0, t: 0 };
      else goDo(mp.x - 4, mp.y + 5, 12, () => { boom(E); b.pose = 'lie'; N.add('mother', 'fear', -0.4); N.add('mother', 'tired', -0.06); E.after(1.5, () => { if (b.pose === 'lie') b.pose = null; }); });
      return true;
    },
    things(E, out) { out.push(E.pile); },
    overlay(E, ctx, view) { if (!E.j && !b.lock && dist(b, mp) < 200) { ring(ctx, view, mp.x, mp.y - 4, 15); if (E.n === 0) arrow(ctx, view, mp.x, mp.y - 22); } },
  });
  function boom(E) { E.n++; E.pile.puff = 0.5; G.sfx('rustle', { x: mp.x, y: mp.y, vol: 1 }); if (G.fx) { G.fx.burst(mp.x, mp.y - 4, 'leaf', 26, 10); G.fx.burst(mp.x, mp.y - 8, 'leaf', 12, 22); } if (E.n === 1) { G.note('leaves', 'The leaf pile'); hareSay(['Again. They will want it again.'], { delay: 1.2 }); } }

  // ============================================================================================
  // The geese. Sit still in the open, below the middle of the valley, and the year goes over, loudly.
  const skeins = [];
  let geeseT = -1, honk = 0;
  w.ext.push({
    update(dt) {
      if (geeseT < 0) { if (!F.geese && !F.lostOn && dist(b, wr) > 170 && b.y > 1300 && !b.moving && b.idle > 6 && !b.lock && !G.events.busy && w.inside(b.x, b.y) > 26 && !(D && D.phase === 'night')) { geeseT = 0; F.geese = true; G.note('geese', 'The geese'); } return; }
      if (geeseT > 62) return;
      geeseT += dt; honk -= dt;
      if (geeseT < 52 && (skeins.length === 0 || skeins[skeins.length - 1].t > 5.5)) skeins.push({ t: 0, n: 5 + ((hash2(skeins.length, 1, 77) * 6) | 0), y: 0.12 + hash2(skeins.length, 2, 77) * 0.3, sp: 0.075 + hash2(skeins.length, 3, 77) * 0.03, lop: hash2(skeins.length, 4, 77) < 0.4 });
      for (const s of skeins) s.t += dt;
      if (honk < 0 && geeseT < 58) { honk = 0.35 + hash2((geeseT * 10) | 0, 5, 77) * 1.3; G.sfx('quack', { vol: 0.16 + hash2((geeseT * 10) | 0, 6, 77) * 0.2 }); }
      if (!b.moving) cubs(true, [[b.x + 15, b.y + 7], [b.x - 13, b.y + 9]], ['sit', 'sit'], 'geese'); else cubs(false, null, null, 'geese');
      if (geeseT > 7 && !F.gs1) { F.gs1 = 1; hareSay(['There they go.', 'That is the year, leaving.'], { delay: 0.2 }); }
      if (geeseT > 34 && !F.gs2) { F.gs2 = 1; hareSay(['Loud about it. They always are.', 'I would be, if I could leave.'], { delay: 0.2 }); }
      if (geeseT > 62) { cubs(false, null, null, 'geese'); soothe(0.6); }
    },
    overlay(ctx, view) {
      if (geeseT < 0 || geeseT > 70) return;
      for (const s of skeins) {
        const hx = -30 + s.t * s.sp * (view.W + 120), hy = view.H * s.y + s.t * 5; if (hx > view.W + 90) continue;
        for (let i = 0; i < s.n * 2 - 1; i++) { const k = (i + 1) >> 1, side = i & 1 ? 1 : -1, arm = s.lop && side > 0 ? Math.min(k, 2) : k, x = Math.round(hx - arm * 6), y = Math.round(hy + side * arm * 4 - (i ? 0 : 0)), fl = ((view.t * 5 + i * 0.7) | 0) & 1; ctx.fillStyle = '#1c1c24'; ctx.fillRect(x, y, 3, 1); ctx.fillRect(x - 2, y - (fl ? 1 : -1), 2, 1); ctx.fillRect(x + 3, y - (fl ? 1 : -1), 2, 1); }
      }
    },
  });

  // ============================================================================================
  // The old wolf on his rock. Nothing to ask; stay and he talks; sit and he says the rest.
  const WOLF = [
    ['I had a pack. Eleven, the best winter.', 'You do not leave a pack. It goes on a little faster than you, one day.', 'That is all it is.'],
    ['They looked back. I will say that for them.', 'Twice.'],
    ['There was an elk. Up top. You will have met her.', 'I chased her four autumns. Never once laid a tooth on her.', 'She took to waiting for me at the treeline. To be polite.'],
    ['She sent down, this year. To me. Imagine it.', 'A late bear is coming down the far stream, she said. With two.', 'See them past your rock.', 'So. I am seeing you past my rock.'],
  ];
  const WSIT = [
    ['Being left is not the worst of it. Nor is the quiet.', 'The worst is the first night you are warm enough alone.', 'You notice you are managing.'],
    ['Eat. Everything. It is the last fat week of the year, and you have three coats to fill.', 'I used to be what the thin ones were afraid of. Now I tell them to eat.'],
    ['Your two are asleep on my rock.', 'Nothing has slept near me in three winters.', 'Do not wake them yet.'],
    ['Go on down, when they stir. The low valley takes the snow last.', 'You have time. Not a great deal.'],
  ];
  function drawWolf(ctx, sx, sy, world) { const C = this.E.sys.cr('wolf'), pose = this.pose || 'lie', spr = C.sprite(world.dirOf(this.yaw), pose, (this.ph * C.frames) | 0, pose === 'lie' && (world.t % 5) < 0.18); ctx.drawImage(spr, Math.round(sx) - C.ax, Math.round(sy) - C.ay - Math.round(this.z)); }
  // his rock: a broad flat slab, with room for a wolf to lie along it
  const slab = { k: 3, x: wr.x + 2, y: wr.y + 10, draw(ctx, sx, sy) {
    sx = Math.round(sx); sy = Math.round(sy);
    for (let j = 0; j < 30; j++) { const top = j < 16, u = top ? (j - 8) / 8 : 0, hw = top ? Math.round(34 * Math.sqrt(1 - u * u * 0.9)) : Math.round(34 - (j - 16) * 0.5 - ((j - 16) > 10 ? (j - 26) * 3 : 0)), y = sy - 27 + j;
      ctx.fillStyle = '#1a1a22'; ctx.fillRect(sx - hw - 1, y, hw * 2 + 2, 1);
      for (let i = -hw; i < hw; i += 2) { const n = hash2(i >> 1, j, 51); ctx.fillStyle = top ? (n < 0.12 ? '#9aa0aa' : n < 0.5 ? '#7c828e' : '#6c727e') : (n < 0.2 ? '#4a4e5a' : n < 0.7 ? '#3c404c' : '#30343e'); ctx.fillRect(sx + i, y, 2, 1); } }
    ctx.fillStyle = '#7a9a4a'; for (let i = 0; i < 9; i++) ctx.fillRect(sx - 30 + ((hash2(i, 1, 52) * 60) | 0), sy - 13 + ((hash2(i, 2, 52) * 3) | 0), 3, 1);
    ctx.fillStyle = '#c8702a'; for (let i = 0; i < 6; i++) ctx.fillRect(sx - 28 + ((hash2(i, 3, 52) * 56) | 0), sy - 24 + ((hash2(i, 4, 52) * 10) | 0), 2, 1);
  } };
  G.events.add({
    id: 'wolf', first: 'idle',
    setup(E) { E.a = E.actor('wolf', wr.x + 2, wr.y + 11, { z: 19, sh: 0, bh: 52, yaw: 0.9, pose: 'liehead', draw: drawWolf, voice: 'fox' }); const rk = (w.props || {}).wolfRock; if (rk && rk.item) rk.item.hidden = true; E.ch = 0; E.sx = 0; E.gap = 2; openUp(wr.x, wr.y - 20, 80, 150); },
    states: { idle: { update(E, dt) {
      const a = E.a, d = E.dist(a), near = d < 130, sit = near && !b.moving && b.idle > 3.5;
      if (d < 140) E.face(a, b.x, b.y, dt * 0.25);
      a.pose = E.talking ? 'talk' : near && E.flags.hi && !E.done && E.gap < 2.2 ? 'lie' : 'liehead';
      const deep = E.sx >= 2 && sit;
      cubs(near && E.flags.hi && !G.events.busy, deep ? [[wr.x - 22, wr.y + 24], [wr.x + 22, wr.y + 26]] : [[b.x - 16, b.y + 20], [b.x + 12, b.y + 22]], deep ? ['lie', 'lie'] : ['sit', 'sit'], 'wolf');
      for (const c of w.cubs) if (c.leadBy === 'wolf') c.asleep = deep && c.pose === 'lie';
      if (G.events.busy || E.talking || (D && D.phase === 'night')) return;
      if (!E.flags.hi) { if (d < 116 && E.onScreen(a)) { E.flags.hi = 1; E.say(a, ['Do not stop the cubs\' ears. I am past all that.', 'There is enough. I am not what I was.'], { delay: 0.3 }); for (const n of ['bramble', 'moss']) N.add(n, 'fear', 0.25); E.gap = 3; } return; }
      if (!near) { if (E.ch > 0 && (E.ch < WOLF.length || E.sx < WSIT.length) && d < 190 && E.once('bye' + E.ch + E.sx)) E.say(a, ['Go well. Keep to the water. It keeps to you.']); return; }
      E.gap -= dt; if (E.gap > 0) return;
      if (E.ch < WOLF.length) { E.say(a, WOLF[E.ch++]); E.gap = 3.4; }
      else if (E.sx < WSIT.length) { if (sit) { E.say(a, WSIT[E.sx++]); E.gap = 4; if (E.sx === WSIT.length) { G.note('wolf', 'The old wolf'); soothe(); if (G.music) G.music('nod'); E.done = true; } } else if (E.once('sitHint')) { E.say(a, ['Sit, if the small ones will let you. There is a little more.']); E.gap = 8; } }
    } } },
    things(E, out) { out.push(slab); },
  });

  // ============================================================================================
  // The thin stretch, below the low pool: nothing fruited. One root, and she gives it away.
  const rt = ground(852, 1812);
  G.events.add({
    id: 'thin', first: 'wait',
    setup(E) { E.root = { k: 3, x: rt.x, y: rt.y, draw(ctx, sx, sy) { sx = Math.round(sx); sy = Math.round(sy); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx - 3, sy - 1, 6, 2); ctx.fillStyle = '#7a9a3a'; ctx.fillRect(sx - 1, sy - 5, 1, 4); ctx.fillRect(sx + 1, sy - 4, 1, 3); ctx.fillStyle = '#a8c050'; ctx.fillRect(sx - 2, sy - 6, 2, 1); } }; E.dg = 0; },
    states: {
      wait: { update(E) { if (!G.intro && b.y > 1700 && b.y < 1980 && !G.events.busy && dist(b, rt) < 170) E.go('lag'); } },
      lag: {
        enter(E) { E.at = w.cubs.map(c => [c.x, c.y]); hareSay(['They have stopped.', 'Small legs. Empty ground.'], { delay: 1 }); for (const n of ['bramble', 'moss']) N.add(n, 'tired', 0.12); },
        update(E, dt) {
          if (E.dg > 0) { E.dg += dt; b.lock = true; b.pose = 'dig'; if (E.dg > 1.7) { E.dg = 0; b.lock = false; b.pose = null; E.go('give'); } return; }
          const far = dist(b, { x: E.at[0][0], y: E.at[0][1] }) > 300; cubs(!far, E.at, ['sit', 'sit'], 'thin');
        },
      },
      give: {
        enter(E) { G.sfx('dig', { x: rt.x, y: rt.y }); },
        update(E, dt) {
          cubs(true, [[b.x + 13, b.y + 7], [b.x - 11, b.y + 9]], ['eat', 'eat'], 'thin');
          if (E.t > 1.6 && E.once('fed')) { N.feed('bramble', 0.22); N.feed('moss', 0.22); G.sfx('munch', { x: b.x, y: b.y }); b.pose = 'sit'; }
          if (E.t > 2.4 && E.once('say')) hareSay(['All of it. To them.', 'They do that.'], { delay: 0.2 });
          if (E.t > 5) { if (b.pose === 'sit') b.pose = null; cubs(false, null, null, 'thin'); G.note('thin', 'The thin stretch'); E.done = true; E.go('after'); }
        },
      },
      after: {},
    },
    tap(E, wx, wy) { if (E.state !== 'lag' || b.lock || Math.hypot(wx - rt.x, (wy - rt.y) / ysc) > 16) return false; goDo(rt.x - 9, rt.y + 2, 10, () => { E.dg = 0.01; G.sfx('dig', { x: rt.x, y: rt.y }); if (G.fx) G.fx.burst(rt.x, rt.y, 'dirt', 8, 4); }); return true; },
    things(E, out) { if (E.state === 'wait' || E.state === 'lag') out.push(E.root); },
    overlay(E, ctx, view) { if (E.state === 'lag' && !b.lock) { ring(ctx, view, rt.x, rt.y - 2, 9); arrow(ctx, view, rt.x, rt.y - 14); } },
  });

  // ============================================================================================
  // Lost at dusk. Bramble is gone. Her nose loses the trail on the wet leaves; Moss picks it up, and leads.
  let lt = null;
  { let bd = 1e9; for (const tr of w.trees) { const d = Math.hypot(tr.x - (stp.x - 86), tr.y - (stp.y + 34)); if (d < bd && Math.hypot(tr.x - stp.x, tr.y - stp.y) > 44 && w.inside(tr.x - 15, tr.y + 9) > 8 && w.kindAt(tr.x - 15, tr.y + 9) !== 2) { bd = d; lt = tr; } } }
  // the way Moss leads: short hops from where he is to the foot of the tree. Below the neck of the valley (the last stretch
  // before the gap) the only way is back up the trail, so the first hops keep to it
  const tr0 = (w.S.world.paths || [])[0] || [], ex0 = (w.S.world.exits || [])[0], neck = ex0 ? ex0.y - 200 : 1e9;
  const trailX = y => { for (let i = 0; i < tr0.length - 1; i++) { const a = tr0[i], c = tr0[i + 1]; if ((y - a[1]) * (y - c[1]) <= 0) return a[0] + (c[0] - a[0]) * ((y - a[1]) / ((c[1] - a[1]) || 1)); } return tr0.length ? tr0[tr0.length - 1][0] : 700; };
  const route = m0 => {
    const end = { x: lt.x - 18, y: lt.y + 12 }, pts = [];
    let from = m0; if (m0.y > neck) { for (let y = m0.y - 44; y > neck - 40; y -= 44) pts.push(ground(trailX(y), y)); if (pts.length) from = pts[pts.length - 1]; }
    const n = Math.max(2, Math.ceil(Math.hypot(end.x - from.x, end.y - from.y) / 95));
    for (let i = 1; i <= n; i++) pts.push(i === n ? end : ground(from.x + (end.x - from.x) * i / n, from.y + (end.y - from.y) * i / n));
    return pts;
  };
  if (lt) { w.trees = w.trees.filter(tr => tr === lt || !(Math.abs(tr.x - lt.x) < 40 && tr.y > lt.y && tr.y < lt.y + 80)); G.events.add({
    id: 'lost', first: 'wait',
    setup(E) { E.i = 0; E.wp = []; },
    idle(E, dt) {
      if (E.state === 'wait' || E.state === 'after' || E.state === 'down') return;
      const c = w.cubs[0];
      // at the way out with one cub: she does not go, and somebody says why
      const ex = (w.S.world.exits || [])[0]; if (ex && dist(b, ex) < ex.r + 12 && E.once('gap')) { hareSay(['Not without the loud one, bear.', 'The small one knows where. Follow him.'], { delay: 0.2 }); G.sfx('squeak', { x: w.cubs[1].x, y: w.cubs[1].y, vol: 0.8 }); }
      // nobody is kept here for ever: if she will not look, he gets himself down in the end and comes after her
      E.lostT = (E.lostT || 0) + (dt || 0); if (E.lostT > 240) { c.z = 0; free(c, 'lost'); free(w.cubs[1], 'lostM'); c.rush = true; F.lostOn = false; G.noTips = false; E.done = true; E.go('after'); return; }
      if (!E.up) { c.lead = { x: lt.x + 2, y: lt.y + 3 }; c.leadBy = 'lost'; if (!E.onScreen(c, -20) || dist(c, c.lead) < 10 || E.t > 14) E.up = true; }
      if (E.up) { c.x = lt.x + 3; c.y = lt.y + 2; c.z = 30; c.lead = { x: c.x, y: c.y }; c.leadBy = 'lost'; c.pose = 'sit'; c.poseBy = 'lost'; c.yaw = 1.6; }
    },
    states: {
      // It used to begin at y 2160, twelve seconds' walk from the way out: a family that kept walking was through the gap before
      // anyone had noticed he was missing. Now it begins as the trail comes out below the wolf's turning (y 1990), with a long
      // stretch of trail still ahead; and the way out is not taken while a cub is missing (G.noLeave, below).
      wait: { update(E) {
        const th = G.events.by.thin, hungry = th && (th.state === 'give' || (th.state === 'lag' && dist(b, rt) < 200));
        if (!G.intro && !G.events.busy && !b.lock && !hungry && w.t > 20 && (b.y > 1990 || (D && D.t > 0.74 && b.y > 1500)) && dist(b, lt) > 150 && (geeseT < 0 || geeseT > 62)) { F.lostOn = true; E.lostT = 0; E.go('gone'); }
      } },
      gone: {
        update(E, dt) {
          if (E.t > 5 && E.once('n1')) { hareSay(['Wait.', 'Where is the loud one?'], { delay: 0.1 }); G.noTips = true; }
          if (E.t > 9 && !b.moving) { E.go('nose'); }
          if (E.t > 16) E.go('nose');
        },
      },
      nose: {
        enter(E) { b.fid = { base: 'idle', k: 'sniff', t: 0, dur: 1.8 }; if (G.fx) G.fx.puff(b.x + Math.cos(b.yaw) * 15, b.y, 13); hareSay(['She has it.', 0.9, 'No. It goes thin on the wet leaves.'], { delay: 0.8 }); },
        update(E, dt) { if (E.t > 6.5) { const m = w.cubs[1]; G.sfx('squeak', { x: m.x, y: m.y, vol: 0.8 }); hareSay(['Look at the small one.', 'He has something. Follow him.'], { delay: 0.6 }); E.wp = route({ x: m.x, y: m.y }); E.i = 0; E.go('lead'); } },
      },
      lead: { // a cub leading his mother: he trots ahead, stops, looks back, waits for her
        update(E, dt) {
          const m = w.cubs[1], p = E.wp[E.i]; m.lead = { x: p.x, y: p.y }; m.leadBy = 'lostM'; m.called = 0;
          // she has not followed (or has walked on out of sight of him): he runs back to fetch her, says so, and sets off again
          const dm = dist(b, m); E.farT = dm > 150 || E.fetch ? (E.farT || 0) + dt : Math.min(0, E.farT || 0);
          if (!E.fetch && E.farT > 2.5) E.fetch = true;
          if (E.fetch) { const a = Math.atan2((p.y - b.y) / ysc, p.x - b.x); m.lead = { x: b.x + Math.cos(a) * 24, y: b.y + Math.sin(a) * 24 * ysc };
            if ((m.y > neck - 60 || b.y > neck - 60) && Math.abs(b.y - m.y) > 50) { const y = m.y + Math.sign(b.y - m.y) * 36; m.lead = { x: trailX(y), y }; } // through the neck of the valley by the trail, as she came if (m.poseBy === 'lostM') { m.pose = null; m.poseBy = null; }
            if (dm < 44) { E.fetch = false; E.farT = -7; E.wp = route({ x: m.x, y: m.y }); E.i = 0; G.sfx('squeak', { x: m.x, y: m.y, vol: 0.9 }); if (G.fx) G.fx.burst(m.x, m.y - 8, 'star', 3, 8); }
            return; }
          const there = dist(m, p) < 9;
          if (there) { m.pose = 'sit'; m.poseBy = 'lostM'; m.yaw = Math.atan2((b.y - m.y) / ysc, b.x - m.x); if (dist(b, m) < 52) { if (E.i < E.wp.length - 1) { E.i++; m.pose = null; G.sfx('squeak', { x: m.x, y: m.y, vol: 0.4 }); if (G.fx && E.i % 2) G.fx.puff(m.x + 6, m.y, 8); } else E.go('found'); } }
          else if (m.poseBy === 'lostM') { m.pose = null; m.poseBy = null; }
          if (dist(b, lt) < 40) E.go('found');
        },
      },
      found: {
        enter(E) { const c = w.cubs[0]; G.sfx('squeak', { x: c.x, y: c.y, vol: 1 }); hareSay(['Up there. Look up.'], { delay: 0.5 }); const m = w.cubs[1]; m.lead = { x: lt.x - 18, y: lt.y + 12 }; m.leadBy = 'lostM'; m.pose = 'sit'; m.poseBy = 'lostM'; },
        update(E, dt) { if (E.t % 4 < dt) G.sfx('squeak', { x: lt.x, y: lt.y, vol: 0.7 }); },
      },
      down: {
        enter(E) { b.lock = true; b.pose = 'stand'; b.yawT = Math.atan2((lt.y - b.y) / ysc, lt.x - b.x); G.sfx('huff', { x: b.x, y: b.y, vol: 0.6 }); },
        update(E, dt) {
          const c = w.cubs[0], m = w.cubs[1];
          if (E.t < 1.2) { c.x = lt.x + 3; c.y = lt.y + 2; c.z = 30; c.lead = { x: c.x, y: c.y }; }
          else if (E.t < 2.3) { const u = (E.t - 1.2) / 1.1; c.x = lt.x + 3 - u * 4; c.y = lt.y + 2 + u * 9; c.z = 30 * (1 - u * u); c.lead = { x: c.x, y: c.y }; c.pose = 'lie'; c.poseBy = 'lost'; if (u > 0.9 && E.once('thud')) { G.sfx('thump', { x: c.x, y: c.y, vol: 0.6 }); if (G.fx) { G.fx.dust(c.x, c.y); G.fx.burst(c.x, c.y - 20, 'leaf', 10, 20); } } }
          else { c.z = 0; c.lead = { x: c.x, y: c.y }; c.pose = 'lie'; c.poseBy = 'lost'; b.pose = E.t > 3 ? 'nuzzR' : 'stand'; }
          if (E.t > 3 && E.once('say')) { b.lock = false; if (G.fx) { G.fx.heart(c.x, c.y, 14); G.fx.heart(m.x, m.y, 14); } hareSay(['He went up after a squirrel and could not think how to come down.', 'And the small one found him.', 'Not you. Not me.', 'Him.'], { delay: 0.2 }); if (G.music) G.music('nod'); }
          if (E.t > 6.5) { b.pose = null; free(c, 'lost'); free(m, 'lostM'); soothe(); F.lost = true; F.lostOn = false; G.noTips = false; G.nightOwl = 'The small one led today. Did you see?'; G.note('lost', 'Lost at dusk'); E.done = true; E.go('after'); }
        },
      },
      after: { update(E) { if (E.once('fr')) { free(w.cubs[0], 'lost'); free(w.cubs[1], 'lostM'); } } },
    },
    tap(E, wx, wy) {
      if (E.state !== 'found' || b.lock) return false;
      if (Math.abs(wx - lt.x) < 20 && wy > lt.y - 50 && wy < lt.y + 14) { goDo(lt.x - 16, lt.y + 9, 12, () => E.go('down')); return true; }
      return false;
    },
    overlay(E, ctx, view) {
      if (E.state === 'nose') { const k = clamp(1 - E.t / 5.5); for (let i = 0; i < 9; i++) { const u = ((view.t * 0.25 + i / 9) % 1), x = b.x + 14 + u * 70, y = b.y - 6 - Math.sin(u * 5 + i) * 5, [sx, sy] = view.fine(x, y); ctx.globalAlpha = k * (1 - u) * 0.8; ctx.fillStyle = '#fff4c8'; ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1); } ctx.globalAlpha = 1; }
      if (E.state === 'lead') { const m = w.cubs[1]; arrow(ctx, view, m.x, m.y - 18); for (let i = 0; i < 5; i++) { const u = ((view.t * 0.5 + i / 5) % 1), [sx, sy] = view.fine(m.x + 5 + u * 12, m.y - 3 - Math.sin(u * 6 + i) * 2); ctx.globalAlpha = (1 - u) * 0.8; ctx.fillStyle = '#fff4c8'; ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1); } ctx.globalAlpha = 1; }
      if (E.state === 'found' && !b.lock) { ring(ctx, view, lt.x, lt.y - 14, 13); arrow(ctx, view, lt.x, lt.y - 46); }
    },
  }); }

  Object.assign(F, { oaks, tree: lt, stump: stp, pile: mp, root: rt });
  G.noLeave = () => !!F.lostOn;   // the family does not go through the gap one cub short
  // ============================================================================================
  // The way out. The last word on this side of the mountain.
  const wy0 = ground(sp.way[0] + 40, sp.way[1] - 30);
  G.events.add({
    id: 'wayhome', first: 'wait',
    setup(E) { E.j = E.actor('jay', wy0.x, wy0.y, { yaw: 2.4 }); },
    states: {
      wait: { update(E) { if (!G.intro && E.near(E.j, 160) && E.onScreen(E.j) && !G.events.busy) E.go('said'); } },
      said: { enter(E) { E.say(E.j, ['You again! I came down the quick way.', "You know this valley's end.", "You were born a morning's walk from here.", 'Follow the water out. It stops at your own door.'], { delay: 0.3 }); }, update(E, dt) { if (E.near(E.j, 120)) E.face(E.j, b.x, b.y, dt); } },
    },
  });
}
