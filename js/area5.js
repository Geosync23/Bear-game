// The Lake (day 4): arrival, the cubs' day, the rock, the three across the water, the showing, the elk.
// This is the turn of the whole walk. Everything before it climbs toward this water; after it, down.
import { clamp, hash2, makeCanvas } from './util.js';
import { card } from './intro.js';

const TAU = Math.PI * 2;

export function install(G) {
  if (G.area !== 'lake' || !G.events) return;
  const w = G.world, b = w.bear, sp = G.spots || {}, ysc = w.ysc, N = G.needs, WHO = ['mother', 'bramble', 'moss'];
  const P = a => ({ x: a[0], y: a[1] }), dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const L = G.lake = { fish: 0, rock: false, three: false, showing: false, elk: false, morning: false };
  // nobody at the lake says "up the stream": the stream ends here. They send you to the elk, and afterwards to the way down.
  const TO_ELK = { bird: ['The elk is waiting to the right, round the east shore.', 'Right is the way on. Left is worth a look first.'], rabbit: ['Everyone stands aside for the elk. Even the moose.', 'The old elk is to the right. No hurry. She waits.'], frog: ['The stream ends here. The elk is to the right.', 'Left, there is a moose. Right, the elk. See both.'], squirrel: ['Right, round the lake. The elk asked after you.'], hedgehog: ['Elk. Right. Go.'], duck: ['Have you been to the elk? To the right. Go to the elk.'] };
  const TO_GAP = { bird: ['The way down is past the elk. East, through the gap.'], rabbit: ['Down the far stream, they say. East.'], frog: ['A new stream to follow. East side.'], squirrel: ['East. The gap in the trees.'], hedgehog: ['East. Down. Go.'] };
  G.waterLines = () => (L.elk ? TO_GAP : TO_ELK);
  G.noLeave = () => !L.morning;   // the way down is hers to give
  G.noSleep = () => !L.elk;       // and no one beds down at the lake before the showing
  const noted = id => G.notes.some(n => n.id === id);
  // true before the elk's evening begins, and again the morning after: the times the cubs' own moments can happen
  const elkQuiet = () => { const k = G.events.by.elk; return !k || k.state === 'wait' || (k.state === 'after' && L.morning); };
  // park the cubs somewhere with something to do, or let them go; `tag` says whose lead it is
  const cubs = (on, spots, poses, tag) => w.cubs.forEach((c, i) => {
    if (on && spots[i]) { if (c.called > 0 && tag !== 'elk') return; if (!c.lead || c.leadBy === tag) { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = tag; if (dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = tag; } else if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } }
    else if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; }
  });
  const ring = (ctx, view, x, y, r, col = '#ffe070', a = 0.95) => { const [sx, sy] = view.fine(x, y); ctx.fillStyle = col; const n = 26, rr = r + Math.sin(view.t * 5) * 1.5; for (let i = 0; i < n; i++) { const an = i / n * TAU + view.t * 0.8; ctx.globalAlpha = a; ctx.fillRect(Math.round(sx + Math.cos(an) * rr), Math.round(sy + Math.sin(an) * rr * 0.6), 2, 1); } ctx.globalAlpha = 1; return [sx, sy]; };
  const arrow = (ctx, view, x, y) => { const [sx, sy0] = view.fine(x, y), sy = Math.round(sy0 - 4 + Math.sin(view.t * 6) * 2); ctx.globalAlpha = 1; for (let j = 0; j < 5; j++) { ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - (4 - j) - 1, sy - 6 + j, (4 - j) * 2 + 3, 1); ctx.fillStyle = '#ffe070'; if (j < 4) ctx.fillRect(Math.round(sx) - (3 - j), sy - 6 + j, (3 - j) * 2 + 1, 1); } };
  const feedAll = amt => { if (N) for (const n of WHO) N.feed(n, amt); };
  const soothe = () => { if (N) for (const n of WHO) for (const k of ['fear', 'cold', 'tired']) N.add(n, k, -1); };
  const unsay = e => { const Lf = G.life; if (Lf && Lf.bub) for (let i = Lf.bub.length - 1; i >= 0; i--) if (Lf.bub[i].e === e) Lf.bub.splice(i, 1); };
  const swipeAt = (x, y) => { b.yawT = Math.atan2((y - b.y) / ysc, x - b.x); b.pose = 'swipe'; G.sfx('splash', { x, y, vol: 0.7 }); if (G.fx) { G.fx.splash(x, y, 0.9); G.fx.burst(x, y, 'water', 8, 6); } };
  // keep tall crowns from standing in front of the places where things happen (a crown hides whatever is just north of its trunk)
  const openUp = (x, y, rx = 60, n = 130) => { w.trees = w.trees.filter(tr => !(Math.abs(tr.x - x) < rx && tr.y > y - 6 && tr.y < y + n)); };
  for (const k of ['showing', 'rockShore', 'shallows', 'bog', 'elkShallow', 'otters']) if (sp[k]) openUp(sp[k][0], sp[k][1], k === 'showing' ? 120 : 70);
  if (sp.farShore) w.trees = w.trees.filter(tr => !(Math.abs(tr.x - sp.farShore[0]) < 90 && Math.abs(tr.y - sp.farShore[1] - 20) < 70));
  // fish thrown ashore: little silver arcs
  const flying = [];
  const toss = (x, y, tx, ty) => flying.push({ x, y, tx, ty, u: 0 });
  // the flat rock stands dry out of the water: a bear can stand on it
  const rock = P(sp.flatRock);
  for (let y = -10; y <= 8; y += 2) for (let x = -20; x <= 20; x += 2) if ((x / 20) ** 2 + (y / 9) ** 2 < 1) { const kx = clamp((rock.x + x) >> 1, 0, w.kw - 1), ky = clamp((rock.y + y) >> 1, 0, w.kh - 1); w.kind[kx + ky * w.kw] = 1; }

  // ============================================================================================
  // 1. Arrival: the owl, as she promised; and the shallows, where nobody can miss
  const shal = P(sp.shallows);
  G.events.add({
    id: 'top', first: 'wait',
    setup(E) { E.owl = E.actor('owl', sp.arrive[0] + 30, sp.arrive[1] - 30, { sh: 5, bh: 30 }); },
    states: {
      wait: { update(E) { if (!G.intro && w.t > 3 && E.near(E.owl, 120) && E.onScreen(E.owl)) E.go('greet'); } },
      greet: {
        live: true,
        enter(E) { E.say(E.owl, ['I said I would see you at the top.', 'Last ones up. But up.', 0.8, 'Eat. The shallows, straight ahead. Nobody can miss.', 'Then go and look at the rock. They have kept it empty.', 0.6, 'And before the light goes: right, round the east shore.', 'The elk is waiting for you there. She has been, for days.'], { delay: 0.4 }); },
        update(E, dt) { E.face(E.owl, b.x, b.y, dt); if (!E.talking) { E.done = true; E.go('after'); } },
      },
      after: {},
    },
  });
  const shoal = Array.from({ length: 16 }, (_, i) => ({ a: hash2(i, 1, 9) * TAU, r: 10 + hash2(i, 2, 9) * 34, s: 0.5 + hash2(i, 3, 9) }));
  G.events.add({
    id: 'spawn', first: 'open',
    states: { open: {} },
    tap(E, wx, wy) {
      if (b.lock || Math.hypot(wx - shal.x, (wy - shal.y) / ysc) > 64 || w.kindAt(wx, wy) !== 2) return false;
      if (dist(b, shal) < 52 && b.wet) { // in among them: every swipe is a fish
        if (E.cd > 0) return true; E.cd = 0.5; swipeAt(wx, wy); E.after(0.5, () => { if (b.pose === 'swipe') b.pose = null; });
        L.fish++; const c = w.cubs[L.fish % 2]; toss(wx, wy, L.fish % 3 === 0 ? b.x : c.x, L.fish % 3 === 0 ? b.y : c.y);
        E.after(0.6, () => { feedAll(0.34); G.sfx('munch', { x: b.x, y: b.y }); if (L.fish === 3 && G.music) G.music('nod'); });
        if (L.fish === 1) G.note('spawn', 'The spawning shallows');
        if (L.fish === 4) G.gossip(b, ['Look at them eat.', 'Up here, everyone eats.'], { delay: 0.6 });
      } else { b.tx = shal.x; b.ty = shal.y + 1; b.go = true; }
      return true;
    },
    idle(E, dt) { if (E.cd > 0) E.cd -= dt; for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i]; f.u += dt * 1.8; if (f.u >= 1) flying.splice(i, 1); } },
    overlay(E, ctx, view) {
      const [sx, sy] = view.fine(shal.x, shal.y); if (sx > -80 && sx < view.W + 80 && sy > -60 && sy < view.H + 60) {
        ctx.fillStyle = '#0c2a52'; // the water is dark with them
        for (const f of shoal) { const a = f.a + view.t * f.s * 0.6, x = sx + Math.cos(a) * f.r * 1.4, y = sy - 6 + Math.sin(a * 1.3) * f.r * 0.32; ctx.globalAlpha = 0.5; ctx.fillRect(Math.round(x), Math.round(y), 4, 1); ctx.fillRect(Math.round(x) + 1, Math.round(y) - 1, 2, 1); if (Math.sin(view.t * 3 + f.a * 9) > 0.96) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.fillRect(Math.round(x), Math.round(y), 2, 1); ctx.fillStyle = '#0c2a52'; } }
        ctx.globalAlpha = 1;
        if (L.fish < 3 && !b.lock) { ring(ctx, view, shal.x, shal.y - 4, 16); if (L.fish === 0) arrow(ctx, view, shal.x, shal.y - 22); }
      }
      for (const f of flying) { const x = f.x + (f.tx - f.x) * f.u, y = f.y + (f.ty - f.y) * f.u - Math.sin(f.u * Math.PI) * 26, [fx2, fy2] = view.fine(x, y); ctx.fillStyle = '#1c2a3a'; ctx.fillRect(Math.round(fx2) - 3, Math.round(fy2) - 1, 7, 3); ctx.fillStyle = '#dfeaf4'; ctx.fillRect(Math.round(fx2) - 2, Math.round(fy2), 5, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(fx2) - 1, Math.round(fy2) - 1, 2, 1); }
    },
  });

  // ============================================================================================
  // 2. The rock, and the three across the water
  const rs = P(sp.rockShore), far = P(sp.farShore);
  const TELL = [['h', "That is the bears' rock."], ['h', 'There is always a bear on it.'], ['o', 'Not this year.'], ['h', 'She held it longer than I have had this stone.'], ['o', 'The old one. From the low den, down where the stream starts.'], ['o', 'Slow. Kind about the eyes.'], ['o', 'Snored. You could hear her clear across the water.'], ['h', 'She did not come up, this spring.'], ['o', 'So nobody has stood on it. It did not seem right.'], ['h', '...'], ['h', 'You have her way of standing.']];
  const farBears = { k: 3, x: far.x, y: far.y + 30, show: false, t: 0, draw(ctx, sx, sy) { // a mother and three cubs on the far shore, too far to be anything but shapes
    const C = w.bearC, K = w.kinds.cub1, t = w.t; if (!C || !K) return;
    ctx.drawImage(C.sprite(5, 'idle', ((t * 0.3) % 1 * C.frames) | 0), sx - C.ax, sy - C.ay);
    for (let i = 0; i < 3; i++) { const a = t * (0.5 + i * 0.13) + i * 2.1, x = sx + [-24, 20, 34][i] + Math.cos(a) * 6, y = sy + [5, 7, -1][i] + Math.sin(a) * 2, mv = Math.sin(a * 2) > 0; ctx.drawImage(K.sprite(((a * 2.5) | 0) & 15, mv ? 'walk' : 'idle', ((t * (mv ? 2 : 0.4) + i * 0.3) % 1 * K.frames) | 0), Math.round(x) - K.ax, Math.round(y) - K.ay); }
  } };
  G.events.add({
    id: 'rock', first: 'wait', leave: 260, back: 150, home: E => rs,
    setup(E) { E.h = E.actor('heron', rs.x - 34, rs.y + 4, { sh: 5, bh: 40, yaw: 0.2 }); E.o = E.actor('otter', rs.x + 24, rs.y + 12, { sh: 6, bh: 16, yaw: 2.6 }); E.i = 0; E.caught = 0; E.cd = 0; E.side = 1; },
    idle(E, dt) { if (E.cd > 0) E.cd -= dt; },
    states: {
      wait: { update(E) { if (!G.intro && dist(b, rs) < 92 && E.onScreen(E.h)) E.go('tell'); } },
      tell: { // piece by piece, between the two of them, while you stand there
        live: true,
        update(E, dt) {
          E.face(E.h, E.i >= 9 ? b.x : rock.x, E.i >= 9 ? b.y : rock.y, dt); E.face(E.o, E.i >= 9 ? b.x : rock.x, E.i >= 9 ? b.y : rock.y, dt);
          if (dist(b, rock) < 12 && !b.moving) { E.go('on'); return; }
          if (E.talking || E.i >= TELL.length) return;
          const [who, line] = TELL[E.i++]; E.say(who === 'h' ? E.h : E.o, [line], { delay: E.i === 1 ? 0.4 : 1.1 });
        },
      },
      on: { // on the rock. The fish come past it, as they always have
        live: true,
        enter(E) { E.t0 = 0; },
        update(E, dt) {
          if (dist(b, rock) > 16) { E.go('tell'); cubs(false, null, null, 'rock'); return; }
          cubs(true, [[rs.x - 4, rs.y + 16], [rs.x + 10, rs.y + 20]], ['sit', 'sit'], 'rock');
          E.face(E.h, b.x, b.y, dt); E.face(E.o, b.x, b.y, dt); farBears.show = true;
          if (E.caught >= 3 && !E.talking && E.t > 3 && E.once('three')) E.go('three');
        },
      },
      three: { // nothing is said, and nothing can be done: the lake is between them
        live: true,
        enter(E) { b.lock = true; b.go = false; },
        update(E, dt) {
          const t = E.t; b.go = false;
          if (t < 2.2) { b.yawT = Math.atan2((far.y - b.y) / ysc, far.x - b.x); b.pose = null; }
          else if (t < 14.5) { w.camWant = { x: far.x - b.x, y: (farBears.y - b.y) + w.H * 0.2, k: 1.1 }; }
          else if (t < 18.5) { w.camWant = null; if (E.once('sq')) { G.sfx('squeak', { vol: 0.8 }); b.yawT = Math.atan2((rs.y - b.y) / ysc, rs.x - b.x); } }
          else { b.lock = false; L.rock = L.three = true; L.rockAt = w.t; G.note('rock', 'The rock'); E.done = true; cubs(false, null, null, 'rock'); E.go('after'); }
        },
      },
      after: {},
    },
    tap(E, wx, wy) {
      if (E.done || E.state === 'three' || E.state === 'wait') return false;
      if (E.state === 'on') { // any tap on the water by the rock is a swipe, and here it lands
        if (Math.hypot(wx - rock.x, (wy - rock.y) / ysc) > 46) return false;
        if (E.cd > 0 || b.lock) return true; E.cd = 0.9; const fx0 = rock.x + E.side * 20, fy0 = rock.y + 7; swipeAt(fx0, fy0); E.after(0.5, () => { if (b.pose === 'swipe') b.pose = null; });
        E.caught++; E.side = -E.side; toss(fx0, fy0, rs.x + 4, rs.y + 16); E.after(0.7, () => { feedAll(0.2); });
        if (E.caught === 2) { E.say(E.h, ['Hm.', 'There is a bear on the rock again.'], { delay: 0.8 }); E.say(E.o, ['Well.', 'About time.'], { delay: 4.6 }); if (G.music) G.music('nod'); }
        return true;
      }
      if (Math.hypot(wx - rock.x, (wy - (rock.y - 4)) / ysc) < 34 && !b.lock) { b.tx = rock.x; b.ty = rock.y; b.go = true; return true; }
      return false;
    },
    things(E, out) { if (farBears.show) out.push(farBears); },
    overlay(E, ctx, view) {
      if (E.done || E.gone) return;
      if (E.state === 'tell' && E.i >= 2) { ring(ctx, view, rock.x, rock.y - 5, 15); arrow(ctx, view, rock.x, rock.y - 26); }
      if (E.state === 'on' && E.caught < 3) { // a fish coming past, and where to strike
        const fx0 = rock.x + E.side * 20, fy0 = rock.y + 7, [sx, sy] = view.fine(fx0 - E.side * ((view.t * 14) % 24 - 12), fy0);
        ctx.fillStyle = '#0c2a52'; ctx.globalAlpha = 0.6; ctx.fillRect(Math.round(sx) - 3, Math.round(sy), 7, 2); ctx.globalAlpha = 1; ring(ctx, view, fx0, fy0, 9); if (!E.caught) arrow(ctx, view, fx0, fy0 - 14);
      }
    },
  });

  // ============================================================================================
  // 3. The moose who will not move, and the lily she cannot leave to fetch
  const bog = P(sp.bog), lily = { x: (w.S.world.ponds[1] || [470, 1000])[0] + 8, y: (w.S.world.ponds[1] || [470, 1000])[1] };
  G.events.add({
    id: 'moose', first: 'wait', leave: 230, back: 130, home: E => bog,
    setup(E) { E.m = E.actor('moose', bog.x, bog.y, { sh: 13, bh: 60, yaw: 0.4 }); E.calf = E.actor('moosecalf', bog.x - 4, bog.y - 3, { sh: 6, bh: 30, hidden: true }); E.h = E.actor('heron', bog.x + 40, bog.y + 26, { sh: 5, bh: 40, yaw: 3 }); E.has = false; E.given = false; E.no = 0; },
    idle(E, dt) {
      if (E.done) { // the calf has found some bears her own size
        const c = w.cubs[0], k = E.calf; if (dist(k, c) > 26) E.walk(k, c.x + 14, c.y + 4, 30, dt); else { k.pose = null; E.face(k, c.x, c.y, dt); }
        if (dist(E.m, k) > 120) E.walk(E.m, k.x + 40, k.y - 10, 16, dt);
      }
    },
    states: {
      wait: { update(E) { if (!G.intro && dist(b, bog) < 84 && E.onScreen(E.m)) E.go('block'); } },
      block: {
        live: true,
        enter(E) { E.say(E.m, ['No.'], { delay: 0.5 }); E.say(E.h, ['She will not move.', 'I have asked. I ask every morning.', 'She wants the lily. The white one, out on the little pool.', 'She cannot go for it. You will see why.', 'The lily, bear. Fetch it for her.'], { delay: 2.4 }); },
        update(E, dt) {
          E.face(E.h, b.x, b.y, dt);
          if (E.has && E.lilyD) { E.lilyD.x = b.x + Math.cos(b.yaw) * 13; E.lilyD.y = b.y + 0.6; E.lilyD.z = 12; } // in her mouth
          if (!E.has && dist(b, lily) < 12) { E.has = true; G.sfx('plop', { x: lily.x, y: lily.y }); if (G.fx) G.fx.ripple(lily.x, lily.y, 0.8); unsay(E.h); E.say(E.h, ['That one. Now take it to her.']); }
          if (!E.has && b.run && b.moving && dist(b, E.m) < 40 && E.no < 2 && !E.talking) { E.no++; E.say(E.m, ['No.']); } // a bluff does nothing
          if (E.has && dist(b, E.m) < 30 && !b.moving) { E.has = false; E.given = true; E.go('shift'); }
        },
      },
      shift: {
        live: true,
        enter(E) { E.m.pose = 'graze'; G.sfx('munch', { x: bog.x, y: bog.y }); },
        update(E, dt) {
          if (E.t > 2.2) { E.m.pose = null; if (E.walk(E.m, bog.x + 34, bog.y - 16, 14, dt) && E.once('calf')) { E.say(E.h, ['Ah.', 'That is why.'], { delay: 0.3 }); E.say(E.m, ['...Yes.'], { delay: 3.4 }); soothe(); if (G.fx) G.fx.heart(E.calf.x, E.calf.y, 30); if (G.music) G.music('nod'); } }
          if (E.t > 2.6) E.calf.hidden = false;
          if (E.flags.calf && !E.talking) { G.note('moose', 'The moose who would not move'); E.done = true; E.go('after'); }
        },
      },
      after: {},
    },
    tap(E, wx, wy) {
      if (E.state !== 'block' || b.lock) return false;
      if (!E.has && Math.hypot(wx - lily.x, (wy - lily.y) / ysc) < 26) { b.tx = lily.x; b.ty = lily.y; b.go = true; return true; }
      if (E.has && Math.hypot(wx - E.m.x, (wy - (E.m.y - 14)) / ysc) < 34) { b.tx = E.m.x - 18; b.ty = E.m.y + 8; b.go = true; return true; }
      return false;
    },
    things(E, out) { if (!E.given) out.push(E.lilyD || (E.lilyD = { k: 3, E, x: lily.x, y: lily.y, draw(ctx, sx, sy) { const x = Math.round(sx), y = Math.round(sy - (this.z || 0)); ctx.fillStyle = '#2e7c42'; ctx.fillRect(x - 5, y, 10, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 3, 5, 3); ctx.fillRect(x - 3, y - 2, 7, 1); ctx.fillStyle = '#ffe070'; ctx.fillRect(x, y - 2, 1, 1); } })); },
    overlay(E, ctx, view) { if (E.state !== 'block' || E.gone) return; if (!E.has) { ring(ctx, view, lily.x, lily.y - 2, 11); arrow(ctx, view, lily.x, lily.y - 16); } else { ring(ctx, view, E.m.x, E.m.y - 14, 16); arrow(ctx, view, E.m.x, E.m.y - 52); } },
  });

  // ============================================================================================
  // 4. The shadow on the meadow
  const mead = P(sp.meadow), eTrail = ((w.S.world.paths || [])[1] || []).slice(1, 4).map(P); // the east-shore trail, from its first bend (past the shallows) round toward the otters: open grass all the way
  const onEast = () => { for (let i = 0; i + 1 < eTrail.length; i++) { const p = eTrail[i], q = eTrail[i + 1], dx = q.x - p.x, dy = (q.y - p.y) / ysc, u = clamp(((b.x - p.x) * dx + ((b.y - p.y) / ysc) * dy) / (dx * dx + dy * dy || 1), 0.12, 0.9); if (Math.hypot(b.x - (p.x + dx * u), (b.y - p.y) / ysc - dy * u) < 60) return true; } return false; };
  G.events.add({
    id: 'eagle', first: 'wait', home: E => b, leave: 400, back: 300, // the shadow goes where she goes: it cannot be walked away from half-way through (which left the small one hanging in the air)
    setup(E) { E.a = 0; E.lift = 0; },
    states: {
      // on the meadow, as before; and now also on the open shore the trail crosses on its way round to the elk, where nobody can walk past it
      wait: { update(E) {
        if (G.intro || b.lock || !elkQuiet()) return;
        const mf = G.events.by.mossfish, busy = mf && (mf.state === 'strike' || mf.state === 'carry' || mf.state === 'give' || mf.bt >= 0);
        if ((dist(b, mead) < 110 || onEast()) && !busy && !G.events.list.some(q => q !== E && q.talking && q.actors.some(a => !a.hidden && dist(a, b) < 150))) E.go('circle');
      } },
      circle: { // a shadow going round on the grass. Call them in, or stand over them
        live: true,
        enter(E) { G.gossip(b, ['Shadow!', 'Trees! Or get them under you, bear!', 'Call them in!'], { delay: 0.3, ring: true }); if (N) for (const n of ['bramble', 'moss']) N.add(n, 'fear', 0.35); },
        update(E, dt) {
          E.a += dt * 1.5; const safe = w.cubs.every(c => dist(c, b) < 30);
          if (E.t > 9 || (safe && E.t > 4)) { if (safe) { E.go('gone'); G.gossip(b, ['Gone. She will not come down on a bear.'], { delay: 0.6 }); soothe(); } else E.go('stoop'); }
        },
      },
      stoop: { // too slow: she takes the small one a body's height off the grass, and lets go
        live: true,
        update(E, dt) {
          const m = w.cubs[1]; E.lift = E.t < 1.2 ? E.t / 1.2 : E.t < 1.8 ? 1 : Math.max(0, 1 - (E.t - 1.8) * 3); m.z = E.lift * 16;
          if (E.once('cry')) G.sfx('squeak', { x: m.x, y: m.y });
          if (E.t > 2.3) { m.z = 0; G.sfx('thump', { x: m.x, y: m.y, vol: 0.5 }); if (N) N.add('moss', 'fear', 0.8); m.lead = null; G.gossip(m, ['He is all right.', 'It happens to everyone once.'], { delay: 1 }); E.go('gone'); }
        },
      },
      gone: { enter(E) { G.note('eagle', 'The shadow on the meadow'); E.done = true; } },
    },
    overlay(E, ctx, view) {
      if (E.state !== 'circle' && E.state !== 'stoop') return;
      const c = E.state === 'stoop' ? w.cubs[1] : { x: b.x + Math.cos(E.a) * 44, y: b.y + Math.sin(E.a) * 44 * ysc }, [sx, sy] = view.fine(c.x, c.y);
      ctx.fillStyle = '#000'; ctx.globalAlpha = 0.34; for (let j = -3; j <= 3; j++) { const hw = Math.round(15 * Math.sqrt(1 - (j / 3.6) ** 2)); ctx.fillRect(Math.round(sx) - hw, Math.round(sy) + j, hw * 2, 1); } ctx.fillRect(Math.round(sx) - 22, Math.round(sy) - 1, 44, 2); ctx.globalAlpha = 1;
      if (E.state === 'stoop') { const y = Math.round(sy - 26 - E.lift * 16); ctx.fillStyle = '#2a1c14'; ctx.fillRect(Math.round(sx) - 14, y, 28, 3); ctx.fillRect(Math.round(sx) - 3, y - 2, 6, 7); ctx.fillStyle = '#f4efe4'; ctx.fillRect(Math.round(sx) - 2, y - 3, 4, 2); }
    },
  });

  // ============================================================================================
  // 5. The showing, and the elk
  const show = P(sp.showing), elkAt = { x: sp.elkShallow[0] - 30, y: sp.elkShallow[1] - 10 }, LINES = [
    'I knew you when you were the small one. You came up behind your mother, every spring.',
    'I saw you at the river. You looked behind you for one who was not there.',
    'I have done that. More springs than I will tell you.',
    'It does not get lighter. You get stronger at carrying it.',
    'Summer is short up here. In the morning, take them down. The way is just past me.',
    'Eat, all the way down. Winter only asks what you carried into it.',
    'Look at them. Fat. Loud. Asleep without fear.',
    'That is your doing. All of it. You are a good mother, bear. She would say so.'];
  const FAM = [ // who comes down to the water, where in the line, and from where
    { slot: -5, big: 'duck', small: 'duckling', n: 4, from: [-150, 60] }, { slot: -3, big: 'otter', small: 'otterpup', n: 1, from: [200, 30] }, { slot: -1.6, big: 'doe', small: 'fawn', n: 1, from: [-60, 140] },
    { slot: 1.8, big: 'moose', small: 'moosecalf', n: 1, from: [-260, 20] }, { slot: 3.6, big: 'muskrat', small: 'muskit', n: 3, from: [160, 90] }];
  const beds = () => { // the den with all four beds filled, for that night's dream
    const im = card(), c = makeCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0);
    for (const [bx, by, rx, ry] of [[84, 86, 30, 9], [60, 54, 9, 3.5], [160, 90, 9, 3.5], [140, 104, 10, 4]]) for (let j = -ry; j <= ry; j++) { const hw = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); x.fillStyle = j < -ry * 0.3 ? '#9a6a3a' : j < ry * 0.4 ? '#7a4e28' : '#4e3018'; x.fillRect(Math.round(bx - hw), Math.round(by + j), hw * 2, 1); }
    return c;
  };
  G.events.add({
    id: 'elk', first: 'wait', leave: 2000, back: 1500, home: E => show,
    setup(E) {
      E.elk = E.actor('elkold', elkAt.x, elkAt.y, { sh: 15, bh: 58, yaw: 2.6, voice: 'elk' }); // she stands in her shallow all day, where the way down begins; nobody passes without seeing her
      E.herd = [[66, 24, 2.6], [100, -10, 3.3], [58, -44, 2.2]].map(([dx, dy, yaw], i) => E.actor('elk', elkAt.x + dx, elkAt.y + dy, { sh: 14, bh: 54, yaw, pose: i === 1 ? null : 'graze', gz: i * 2.3 }));
      E.who = [];
      for (const f of FAM) { const sx = show.x + f.slot * 17, big = E.actor(f.big, show.x + f.from[0], show.y + f.from[1], { hidden: true, slot: [sx, show.y + 2], sh: f.big === 'moose' ? 13 : 6, bh: f.big === 'moose' ? 60 : f.big === 'doe' ? 41 : 16 }); E.who.push(big); for (let i = 0; i < f.n; i++) E.who.push(E.actor(f.small, big.x + 8 + i * 6, big.y + 6, { hidden: true, slot: [sx + 7 + i * 6, show.y - 2 + (i & 1) * 2], young: true, sh: 3, bh: f.small === 'moosecalf' ? 30 : f.small === 'fawn' ? 27 : 10 })); }
      E.li = -1; E.lt = 0; E.bars = 0; E.stars = 0; E.sleepAt = [elkAt.x + 78, elkAt.y + 56]; // the grass behind, where the cubs go to sleep
    },
    idle(E, dt) { G.noTips = E.state !== 'wait' && E.state !== 'after'; const tgt = (E.state === 'speak' || E.state === 'lean' || E.state === 'held') ? 1 : 0; E.bars += (tgt - E.bars) * Math.min(1, dt * 1.2); E.stars += ((E.state === 'held' ? 1 : 0) - E.stars) * Math.min(1, dt * 0.4); if (E.lt > 0) E.lt -= dt; },
    states: {
      wait: { update(E) {
        const D = G.day; if (G.intro || !D || D.phase !== 'day' || b.lock) return;
        if (D.t > 0.78) D.hold = true; // dusk waits for her
        for (const h of E.herd) { h.gz += 1 / 60; h.pose = (h.gz % 9) < 5.5 ? 'graze' : null; }
        E.face(E.elk, b.x, b.y, 0.01);
        const free = !G.events.list.some(q => q !== E && q.def.states[q.state] && q.def.states[q.state].live && !q.gone && !q.done);
        if (dist(b, elkAt) < 120 && free) { D.hold = true; D.t = Math.max(D.t, 0.8); L.showing = true; E.go('come'); return; } // she walked round to the elk: the elk does not make her wait for dusk
        const sw = G.events.by.swim, swimHadItsTurn = !sw || sw.state !== 'wait' || w.t > (L.rockAt || 0) + 4; // the rock ends beside the showing place: let the first swim start before the gathering can
        if ((D.t > 0.78 || (L.rock && swimHadItsTurn) || noted('swim')) && dist(b, show) < 180 && !G.events.list.some(q => q !== E && q.def.states[q.state] && q.def.states[q.state].live && !q.gone && !q.done)) E.go('gather');
      } },
      gather: { // the one hour when nothing hunts and everyone drinks: they come down to the water with this year's young
        live: true,
        enter(E) { const D = G.day; D.hold = true; D.t = Math.max(D.t, 0.8); E.elk.hidden = false; for (const a of E.who) a.hidden = false; L.showing = true;
          E.say(E.who[5] || E.who[0], ['Dusk. Nothing hunts at dusk. Not here.'], { delay: 2.5 }); E.say(E.who[0], ["Everyone brings this year's young down to the water."], { delay: 7 }); E.say(E.who[E.who.length - 4], ['So the lake can see them.'], { delay: 11.5 }); },
        update(E, dt) {
          for (const a of E.who) { if (E.walk(a, a.slot[0], a.slot[1], a.young ? 34 : 26, dt)) { a.yaw = -Math.PI / 2; a.pose = null; } }
          E.face(E.elk, show.x, show.y - 60, dt);
          cubs(dist(b, show) < 46, [[show.x - 9, show.y + 1], [show.x + 9, show.y + 2]], ['sit', 'sit'], 'show');
          if (dist(b, { x: show.x, y: show.y + 5 }) < 14 && !b.moving && E.t > 6) E.go('stand');
        },
      },
      stand: { // she stands in the line with her two. And looks behind her
        live: true,
        enter(E) { b.lock = true; b.go = false; b.yawT = -Math.PI / 2; },
        update(E, dt) {
          const t = E.t; b.go = false; cubs(true, [[show.x - 9, show.y + 1], [show.x + 9, show.y + 2]], ['sit', 'sit'], 'show');
          if (t > 1.5) for (const a of E.who) if (a.young) { const u = clamp((t - 1.5 - Math.abs(a.slot[0] - show.x) * 0.012) / 1.2); a.y = a.slot[1] - u * 5; } // the young ones, a step forward to the water
          if (t > 2 && E.once('h')) { for (const a of E.who) if (a.young && G.fx && hash2(a.x | 0, 3, 1) > 0.5) G.fx.heart(a.x, a.y, a.bh || 10); }
          if (t > 5 && t < 9.5) { b.fid = b.fid && b.fid.k === 'lookL' ? b.fid : { base: 'idle', k: 'lookL', t: 0, dur: 4.4 }; b.pose = null; }
          if (t > 6.2) E.face(E.elk, b.x, b.y, dt * 0.5); // she has seen it
          if (t > 10.5) { b.lock = false; cubs(false, null, null, 'show'); E.go('drift'); }
        },
      },
      drift: { // they go, in ones and twos. The lake's music goes with them. She stays
        live: true,
        enter(E) { if (G.audio) { if (G.audio.hushMusic) G.audio.hushMusic(3.5, 900); G.audio.quiet = 1; } E.go2 = false; },
        update(E, dt) {
          let left = 0; for (const a of E.who) { if (a.hidden) continue; left++; const f = FAM.find(q => q.big === a.kind || q.small === a.kind) || FAM[0]; if (E.t > 1 + Math.abs(a.slot[0] - show.x) * 0.02) { if (E.walk(a, show.x + f.from[0] * 1.2, show.y + f.from[1] * 1.2 + 30, a.young ? 30 : 22, dt) || E.t > 16) a.hidden = true; } }
          if (E.t < 5) E.face(E.elk, b.x, b.y, dt * 0.5); else if (E.walk(E.elk, elkAt.x, elkAt.y, 24, dt)) { E.face(E.elk, b.x, b.y, dt); if (!left || E.t > 18) E.go('come'); }
        },
      },
      come: { // the only thing there is to do: walk to her
        live: true,
        update(E, dt) {
          for (const a of E.who) a.hidden = true;
          E.face(E.elk, b.x, b.y, dt * 0.6);
          const near = dist(b, elkAt) < 170; cubs(near, [[E.sleepAt[0] - 5, E.sleepAt[1]], [E.sleepAt[0] + 6, E.sleepAt[1] + 3]], ['curl', 'curl'], 'elk');
          for (const c of w.cubs) if (c.leadBy === 'elk' && c.pose === 'curl') c.asleep = true;
          if (dist(b, E.elk) < 50 && !b.moving) E.go('speak'); // near enough: the bank is uneven, and she need not stand on one exact spot
        },
      },
      speak: { // one line for each tap: the player sets the pace
        live: true,
        enter(E) { b.lock = true; b.go = false; b.pose = null; b.yawT = Math.atan2((E.elk.y - b.y) / ysc, E.elk.x - b.x); E.li = -1; E.lt = 1.4; E.next = true; w.camWant = { x: (E.elk.x - b.x) * 0.5, y: -10, k: 0.7 }; },
        update(E, dt) {
          b.go = false; E.face(E.elk, b.x, b.y, dt * 0.5);
          cubs(true, [[E.sleepAt[0] - 5, E.sleepAt[1]], [E.sleepAt[0] + 6, E.sleepAt[1] + 3]], ['curl', 'curl'], 'elk'); for (const c of w.cubs) if (c.pose === 'curl') c.asleep = true;
          if (E.next && E.lt <= 0) {
            E.next = false; E.li++; unsay(E.elk);
            if (E.li >= LINES.length) { E.go('lean'); return; }
            G.say(E.elk, LINES[E.li], { dur: 600, ring: true }); E.lt = 1.6; if (E.li === 3 && G.music) G.music('elk');
          }
        },
      },
      lean: { // and then one thing to do
        live: true,
        enter(E) { b.lock = false; E.at = false; },
        update(E, dt) {
          E.face(E.elk, b.x, b.y, dt * 0.5);
          if (E.want) E.wt = (E.wt || 0) + dt;
          if (E.want && !b.moving && (dist(b, { x: E.elk.x + 16, y: E.elk.y + 3 }) < 7 || (E.wt > 1.2 && dist(b, E.elk) < 56))) { b.lock = true; b.go = false; b.yawT = Math.atan2((E.elk.y - b.y) / ysc, E.elk.x - b.x); E.go('held'); }
        },
      },
      held: { // the two of them, the water, the first stars. It ends when she walks back to her cubs
        live: true,
        enter(E) { b.pose = 'nuzzL'; E.elk.pose = 'graze'; if (G.fx) G.fx.heart((b.x + E.elk.x) / 2, b.y - 6, 20); },
        update(E, dt) {
          if (E.t < 5) { b.go = false; b.pose = 'nuzzR'; return; }
          if (b.lock) { b.lock = false; }
          if (!b.moving && dist(b, E.elk) < 24) { b.pose = 'sit+shut'; return; } // as long as the player likes
          if (b.pose === 'nuzzR' || b.pose === 'sit+shut') b.pose = null;
          E.elk.pose = null; E.face(E.elk, b.x, b.y, dt * 0.4);
          if (dist(b, { x: E.sleepAt[0], y: E.sleepAt[1] }) < 26) { // back with them
            w.camWant = null; if (G.audio) G.audio.quiet = 0; L.elk = true; G.note('elk', 'The elk');
            G.nightOwl = ''; G.nightDream = beds(); G.stayOnWake = true; G.onMorning = morning;
            const D = G.day; D.hold = false; D.t = Math.max(D.t, 0.975); soothe(); E.done = true; E.go('after');
          }
        },
      },
      after: { update(E, dt) { E.elk.pose = null; if (!L.morning) cubs(true, [[E.sleepAt[0] - 5, E.sleepAt[1]], [E.sleepAt[0] + 6, E.sleepAt[1] + 3]], ['curl', 'curl'], 'elk'); else { cubs(false, null, null, 'elk'); E.elk.hidden = true; } } },
    },
    tap(E, wx, wy) {
      if (E.state === 'speak') { if (E.lt <= 0) E.next = true; return true; } // anywhere: the next thing she has to say
      if (E.state === 'lean') { E.want = true; b.tx = E.elk.x + 16; b.ty = E.elk.y + 3; b.go = true; return true; } // there is one thing to do, and any tap does it
      if (E.state === 'held' && E.t < 5) return true;
      if (E.state === 'gather' && Math.hypot(wx - show.x, (wy - show.y) / ysc) < 24 && !b.lock) { b.tx = show.x; b.ty = show.y + 5; b.go = true; return true; }
      return false;
    },
    overlay(E, ctx, view) {
      const { W, H } = view;
      if (E.state === 'gather') { ring(ctx, view, show.x, show.y + 3, 12); arrow(ctx, view, show.x, show.y - 14); }
      if (E.state === 'come') { ring(ctx, view, E.elk.x + 20, E.elk.y + 5, 11, '#ffe070', 0.8); arrow(ctx, view, E.elk.x + 20, E.elk.y - 10); }
      if (E.state === 'lean') { ring(ctx, view, E.elk.x, E.elk.y - 18, 20); arrow(ctx, view, E.elk.x, E.elk.y - 60); }
      if (E.bars > 0.01) { // the one scene staged like theatre: the dark closes in above and below
        const h = Math.round(H * 0.13 * E.bars); ctx.globalAlpha = 1; ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, W + 1, h); ctx.fillRect(0, H - h, W + 1, h + 1);
        if (E.stars > 0.01) { ctx.fillStyle = '#e8f0ff'; for (let i = 0; i < 26; i++) { const x = Math.round(hash2(i, 1, 77) * W), y = Math.round(h + hash2(i, 2, 77) * H * 0.3); ctx.globalAlpha = E.stars * (0.3 + 0.7 * Math.max(0, Math.sin(view.t * (1 + hash2(i, 3, 77)) + i))); ctx.fillRect(x, y, 1, 1); } ctx.globalAlpha = 1; }
        if (E.state === 'speak' && E.lt <= 0 && E.li >= 0) { ctx.fillStyle = '#f3ea78'; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(view.t * 4); const cx = Math.round(W / 2), cy = H - Math.round(h / 2) - 1; for (let j = 0; j < 3; j++) ctx.fillRect(cx - 2 + j, cy - 2 + j, 5 - j * 2, 1); ctx.globalAlpha = 1; }
      }
    },
  });

  // ============================================================================================
  // 6. The morning after
  let mist = 0, bv = null, mornT = 0, told = false;
  function morning() { L.morning = true; mist = 1; mornT = 0; if (G.audio) G.audio.quiet = 0; if (G.song) G.song(); }
  G.events.add({
    id: 'news', first: 'wait', leave: 400, back: 300, home: E => (E.bv ? E.bv : show),
    setup(E) { E.bv = E.actor('beaver', sp.arrive[0], sp.arrive[1] + 120, { hidden: true, sh: 7, bh: 18 }); bv = E.bv; },
    states: {
      wait: { update(E, dt) { if (!L.morning) return; mornT += dt; if (mornT > 40) { E.bv.hidden = false; E.bv.x = b.x + 30; E.bv.y = b.y + 150; if (w.inside(E.bv.x, E.bv.y) < 6) { E.bv.x = sp.arrive[0]; E.bv.y = sp.arrive[1]; } E.go('come'); } } },
      come: { solo: true, live: true, update(E, dt) { if (E.walk(E.bv, b.x + 18, b.y + 8, 40, dt) || dist(E.bv, b) < 24) E.go('tell'); } },
      tell: {
        live: true,
        enter(E) { E.say(E.bv, ['There you are. Bears.', "It's finished. Best I ever built.", 'The whole lower valley. Water to the tops of the alders.', 1, 'You, ah.', "You can't go home that way.", 1.2, "There's the far stream. East side, through the gap.", 'Down the other face of the mountain. Longer.', "Nobody's dammed that one. Yet."], { delay: 0.5 }); },
        update(E, dt) { E.bv.pose = E.talking ? 'talk' : null; E.face(E.bv, b.x, b.y, dt); if (!E.talking) { told = true; G.note('news', "The beaver's news"); E.done = true; E.go('after'); } },
      },
      after: {},
    },
    overlay(E, ctx, view) {
      if (mist > 0.01) { // mist on the water, first thing
        if (L.morning && G.day && G.day.t > 0.06) mist = Math.max(0, mist - 0.0006);
        ctx.fillStyle = '#eef4f8'; for (let i = 0; i < 7; i++) { const y = Math.round(view.H * (0.12 + i * 0.12) + Math.sin(view.t * 0.2 + i) * 4), x = Math.round(((view.t * (3 + i) + i * 60) % (view.W + 120)) - 60); ctx.globalAlpha = 0.1 * mist; ctx.fillRect(x - 70, y, 140, 9); ctx.fillRect(x - 40, y - 4, 90, 17); } ctx.globalAlpha = 1;
      }
      if (told) { const e = (w.S.world.exits || [])[0]; if (e) arrow(ctx, view, e.x, e.y - 22); }
    },
  });

  // ============================================================================================
  // The first swim. After the rock: Bramble goes in after her without being asked; Moss will not. He will ride, though.
  G.events.add({
    id: 'swim', first: 'wait', leave: 320, back: 200, home: E => rs,
    setup(E) { E.sq = 0; },
    states: {
      wait: { update(E) { if (L.three && elkQuiet() && !b.lock && dist(b, rock) < 20) E.go('cry'); } },
      cry: { // one in the water beside her, one on the bank making a noise about it
        live: true,
        enter(E) { G.gossip(w.cubs[1], ['The small one will not come.', 'He would ride, though. Go and fetch him.', 'He is waiting for you.'], { delay: 1.2, ring: true }); },
        update(E, dt) {
          const [c0, m] = w.cubs;
          if (!c0.lead || c0.leadBy === 'swim') { c0.lead = { x: b.x + 15, y: b.y + 5 }; c0.leadBy = 'swim'; }
          if (!m.lead || m.leadBy === 'swim') { m.lead = { x: rs.x + 6, y: rs.y + 14 }; m.leadBy = 'swim'; if (dist(m, m.lead) < 6) { m.pose = 'sit'; m.poseBy = 'swim'; } }
          E.sq -= dt; if (E.sq < 0) { E.sq = 3.6; G.sfx('squeak', { x: m.x, y: m.y, vol: 0.7 }); if (G.fx) G.fx.burst(m.x, m.y - 10, 'star', 2, 6); }
          if (E.want && dist(b, m) < 17 && !b.moving) { E.go('ride'); }
        },
      },
      ride: { // up he gets
        live: true,
        enter(E) { G.sfx('squeak', { x: b.x, y: b.y, vol: 0.5 }); if (G.fx) G.fx.heart(b.x, b.y, 22); E.say({ x: rs.x - 34, y: rs.y + 4, bh: 40, E }, ['There. Now out to the rock with him.'], { delay: 0.6 }); },
        update(E, dt) {
          const [c0, m] = w.cubs;
          m.x = b.x - Math.cos(b.yaw) * 3; m.y = b.y + 0.5; m.z = 13 - (b.sink || 0); m.yaw = b.yaw; m.pose = 'lie'; m.poseBy = 'swim'; m.lead = { x: m.x, y: m.y }; m.leadBy = 'swim';
          if (!c0.lead || c0.leadBy === 'swim') { c0.lead = { x: b.x + 15, y: b.y + 6 }; c0.leadBy = 'swim'; }
          if (dist(b, rock) < 13 && !b.moving) { m.z = 0; m.x = rock.x + 9; m.y = rock.y + 2; G.note('swim', 'The first swim'); soothe(); if (G.fx) { G.fx.heart(m.x, m.y, 14); G.fx.splash(c0.x, c0.y, 0.8); } if (G.music) G.music('nod'); E.go('done'); }
        },
      },
      done: { live: true, update(E, dt) { const m = w.cubs[1]; if (E.t < 5 && dist(b, rock) < 16) { m.lead = { x: rock.x + 9, y: rock.y + 2 }; m.leadBy = 'swim'; m.pose = 'sit'; m.poseBy = 'swim'; return; } for (const c of w.cubs) if (c.leadBy === 'swim') { c.lead = null; c.leadBy = null; c.pose = null; c.poseBy = null; c.z = 0; } E.done = true; E.go('after'); } },
      after: {},
    },
    away(E) { for (const c of w.cubs) if (c.leadBy === 'swim') { c.lead = null; c.leadBy = null; c.pose = null; c.poseBy = null; c.z = 0; } if (E.state === 'ride') E.state = 'cry'; },
    tap(E, wx, wy) {
      if (b.lock || E.gone) return false; const m = w.cubs[1];
      if (E.state === 'cry' && Math.hypot(wx - m.x, (wy - (m.y - 5)) / ysc) < 26) { E.want = true; b.tx = m.x + 9; b.ty = m.y - 3; b.go = true; return true; }
      if (E.state === 'ride' && Math.hypot(wx - rock.x, (wy - (rock.y - 4)) / ysc) < 34) { b.tx = rock.x; b.ty = rock.y; b.go = true; return true; }
      return false;
    },
    overlay(E, ctx, view) { const m = w.cubs[1]; if (E.gone) return; if (E.state === 'cry') { ring(ctx, view, m.x, m.y - 5, 10); arrow(ctx, view, m.x, m.y - 18); } if (E.state === 'ride') { ring(ctx, view, rock.x, rock.y - 5, 15); arrow(ctx, view, rock.x, rock.y - 26); } },
  });

  // ============================================================================================
  // A cub's own moment: Moss's first fish. He does not go in the water. He stands at the very edge of
  // it, beside the heron, and looks, the way the heron looks; and if his mother can keep still for a
  // few breaths (standing by, or busy in the shallows: anything but walking about) he strikes, once.
  // Bramble has been in the shallows the whole time, catching water. Plain bubbles; nothing to touch.
  {
    const TAG = 'fish', c0 = w.cubs[0], ms = w.cubs[1];
    const stand = (() => { let x = shal.x - 22, y = shal.y + 24; for (let i = 0; i < 44 && w.kindAt(x, y - 3) !== 2 && w.kindAt(x + 2, y - 3) !== 2; i++) y--; return { x, y }; })();   // the last dry ground
    const pool = { x: stand.x + 8, y: stand.y - 7 };                                   // the water under his nose
    const splashAt = [{ x: shal.x + 24, y: shal.y - 2 }, { x: shal.x + 32, y: shal.y + 3 }, { x: shal.x + 20, y: shal.y - 9 }];   // to one side of where she fishes
    const bank = { x: stand.x + 16, y: stand.y + 8 };
    const say = (E, e, lines, delay = 0) => { let at = delay, n = 0; for (const l of [].concat(lines)) { if (typeof l === 'number') { at += l; continue; } at = G.say(e, l, { delay: at + (n++ ? 0.3 : 0), ring: false, dur: clamp(1.2 + l.length * 0.07, 1.5, 5) }); } E.talk = Math.max(E.talk, at); return at; };
    const freeC = c => { if (c.leadBy === TAG) { c.lead = null; c.leadBy = null; } if (c.poseBy === TAG) { c.pose = null; c.poseBy = null; } };
    const hold = (c, x, y) => { c.lead = { x, y }; c.leadBy = TAG; c.stray = null; };
    const fish = { k: 3, x: 0, y: 0, z: 0, on: false, s: 1, draw(ctx, sx, sy) { const x = Math.round(sx), y = Math.round(sy - this.z); if (this.s < 0.5) { ctx.fillStyle = '#9fb6c8'; ctx.fillRect(x - 1, y - 2, 3, 2); return; } ctx.fillStyle = '#1c2a3a'; ctx.fillRect(x - 4, y - 4, 8, 4); ctx.fillRect(x + 3, y - 5, 2, 6); ctx.fillStyle = '#9fb6c8'; ctx.fillRect(x - 3, y - 3, 6, 2); ctx.fillStyle = '#e8f4ff'; ctx.fillRect(x - 2, y - 3, 4, 1); ctx.fillStyle = '#7890a4'; ctx.fillRect(x + 3, y - 4, 1, 4); ctx.fillStyle = '#101820'; ctx.fillRect(x - 3, y - 3, 1, 1); } };
    const dry = (p, q) => { for (let i = 1; i < 10; i++) { const x = p.x + (q.x - p.x) * i / 10, y = p.y + (q.y - p.y) * i / 10; if (w.kindAt(x, y) === 2 && w.waterAt(x, y) > 7) return false; } return true; };
    G.events.add({
      id: 'mossfish', quiet: true, first: 'wait',
      setup(E) { E.h = E.actor('heron', stand.x - 15, stand.y + 2, { sh: 5, bh: 40, yaw: -0.5, voice: 'bird', t: 4 }); E.p = 0; E.cool = 0; E.farT = 0; E.moveT = 0; E.spl = 0; E.si = 0; E.bt = -1; },
      look(E, on) { if (on) { w.camWant = { x: (stand.x + 4 - b.x) * 0.5, y: (stand.y - 12 - b.y) * 0.5, k: 1.2 }; E.cam = true; } else if (E.cam) { w.camWant = null; E.cam = false; } },   // when she stops to watch, the view takes him in
      stop(E, cool = 4) { E.def.look(E, false); freeC(c0); freeC(ms); E.cool = cool; E.farT = 0; E.go('wait'); },
      // Bramble, in the shallows, hard at it
      thrash(E, dt) {
        if (c0.called > 0) return; if (c0.lead && c0.leadBy !== TAG) return;
        E.spl -= dt; if (E.spl < 0) { E.spl = 1.5 + hash2(E.si, 7, 3) * 1.2; E.si++; if (c0.wet && E.onScreen(c0)) { G.sfx('splash', { x: c0.x, y: c0.y, vol: 0.35 }); if (G.fx) { G.fx.splash(c0.x + 3, c0.y, 0.55); G.fx.burst(c0.x, c0.y, 'water', 5, 5); } } }
        const q = splashAt[E.si % 3], west = dist(b, shal) > 34 ? -26 : 0; hold(c0, q.x + west, q.y + (west ? 2 : 0)); if (c0.poseBy === 'm') { c0.pose = null; c0.poseBy = null; } // nearer his brother, unless she is fishing there
      },
      idle(E, dt) {
        const h = E.h; if (E.cool > 0) E.cool -= dt;
        // the heron fishes the way herons do, whenever nobody small is copying him
        if (E.state === 'wait' || E.state === 'after') { h.t -= dt; if (h.t < 0) { h.t = 6 + hash2(E.si++, 3, 5) * 5; h.strike = 0.9; } }
        if (h.strike > 0) { const s0 = h.strike; h.strike -= dt; h.pose = 'strike'; h.ph = 0.05 + (0.9 - h.strike) * 0.5; if (s0 > 0.45 && h.strike <= 0.45 && E.onScreen(h)) { if (G.fx) G.fx.splash(h.x + 9, h.y - 5, 0.4); G.sfx('plop', { x: h.x, y: h.y, vol: 0.5 }); } if (h.strike <= 0) h.pose = null; }
        if (fish.on && fish.by) { const c = fish.by; fish.x = c.x + Math.cos(c.yaw) * 7; fish.y = c.y + 0.4 + Math.sin(c.yaw) * 2; fish.z = 5 + (c.z || 0); }
        // Bramble's opinion of all this (runs by itself once the fish is out of the water)
        if (E.bt >= 0) {
          const t0 = E.bt; E.bt += dt; const t = E.bt;
          if (c0.lead && c0.leadBy !== TAG && t < 9) { /* somebody else has him: let it go */ }
          else if (t < 1.3) { hold(c0, c0.x, c0.y); c0.called = 0; if (c0.poseBy === 'm') { c0.pose = null; c0.poseBy = null; } c0.yaw = Math.atan2((ms.y - c0.y) / ysc, ms.x - c0.x); }
          else if (!E.bAt) { hold(c0, bank.x, bank.y); c0.called = 0; if (dist(c0, bank) < 6 || t > 6) { E.bAt = t; G.sfx('squeak', { x: c0.x, y: c0.y, vol: 1 }); if (G.fx) G.fx.burst(c0.x, c0.y - 10, 'star', 4, 8); } }
          else if (t < E.bAt + 1.5) { hold(c0, c0.x, c0.y); c0.called = 0; c0.pose = 'stand'; c0.poseBy = TAG; c0.yaw = Math.atan2((ms.y - c0.y) / ysc, ms.x - c0.x); }       // up on his hind legs about it
          else if (t < E.bAt + 6.5) { if (c0.poseBy === TAG) { c0.pose = null; c0.poseBy = null; } hold(c0, splashAt[0].x, splashAt[0].y); c0.called = 0; // and straight back in, to do it properly
            if (c0.wet) { E.spl -= dt; if (E.spl < 0) { E.spl = 0.45; G.sfx('splash', { x: c0.x, y: c0.y, vol: 0.5 }); if (G.fx) { G.fx.splash(c0.x, c0.y, 0.8); G.fx.burst(c0.x, c0.y, 'water', 8, 7); } } }
            if (t0 < E.bAt + 3.4 && t >= E.bAt + 3.4) say(E, h, ['The loud one has caught a great deal of water.']); }
          else { freeC(c0); E.bt = -1; }
        }
      },
      states: {
        wait: { update(E) {
          if (G.intro || b.lock || E.cool > 0 || !elkQuiet()) return;
          const eg = G.events.by.eagle; if (eg && (eg.state === 'circle' || eg.state === 'stoop')) return;
          if (dist(b, stand) < 130 && dist(ms, stand) < 220 && ms.called <= 0 && (!ms.lead || ms.leadBy === TAG)) E.go('watch');
        } },
        watch: { // he looks. The heron looks. Somebody else falls about in the shallows
          enter(E) { E.farT = 0; E.moveT = 0; E.at = 0; },
          update(E, dt) {
            const h = E.h, d = dist(b, stand);
            const eg = G.events.by.eagle; if (!elkQuiet() || (b.lock && d > 60) || (eg && (eg.state === 'circle' || eg.state === 'stoop'))) { E.def.stop(E, 6); return; } // something bigger is happening: he goes to her
            E.farT = d > 170 ? E.farT + dt : 0; if (E.farT > 2) { E.p *= 0.5; E.def.stop(E, 3); return; }               // she has gone on: he comes after her
            if (ms.called > 0 || (ms.lead && ms.leadBy !== TAG)) { E.p *= 0.6; E.def.stop(E, 7); return; }                // she called him away from it: he comes
            hold(ms, stand.x, stand.y); E.def.thrash(E, dt); E.def.look(E, !b.moving && !b.lock && d < 125 && Math.abs(stand.x - b.x) > 34);
            const shade = b.x > stand.x - 31 && b.x < stand.x + 17 && b.y > stand.y - 2 && b.y < stand.y + 27; // stood right over him: her shadow is on his water (and she is in front of the picture)
            const there = dist(ms, stand) < 5, still = !b.moving && d < 125 && !shade;
            if (!there) { if (ms.poseBy === TAG) { ms.pose = null; ms.poseBy = null; } return; }
            E.at += dt; ms.yaw = Math.atan2((pool.y - ms.y) / ysc, pool.x - ms.x); ms.pose = E.p > 0.3 ? 'nose' : 'idle+peer'; ms.poseBy = TAG;
            if (E.at > 0.8 && E.once('hm')) say(E, h, ['Hm.', 'This one watches.']);
            if (still) { const p0 = E.p; E.p += dt / 8.5; E.moveT = Math.max(0, E.moveT - dt);
              if (p0 < 0.4 && E.p >= 0.4) { say(E, h, ['Wait.']); if (G.fx) G.fx.ripple(pool.x + 6, pool.y - 2, 0.4); }
              if (p0 < 0.78 && E.p >= 0.78) { say(E, h, ['Wait...']); if (G.fx) G.fx.ripple(pool.x + 2, pool.y - 1, 0.4); }
            } else if (shade && !b.moving) { E.p = Math.max(0, E.p - dt * 0.1); E.shT = (E.shT || 0) + dt; if (E.shT > 1.2 && !E.talking && (E.once('sh1') || (E.shT > 9 && E.once('sh2')))) say(E, h, E.flags.sh2 ? ['Your shadow is on his water. A step back.'] : ['Out of his light, bear.']);
            } else { E.p = Math.max(0, E.p - dt * 0.22); E.moveT += dt; if (E.moveT > 2.2 && !E.talking && E.at > 2 && (E.once('still1') || (E.moveT > 9 && E.once('still2')))) { say(E, h, [E.flags.still2 ? 'Still, bear. Still as a stone.' : 'Keep still, bear. He is fishing.']); E.moveT = 0; } }
            if (E.p >= 1) E.go('strike');
          },
        },
        strike: { // one paw, the way he has watched her do it all the way up the mountain
          enter(E) { hold(ms, stand.x, stand.y); ms.called = 0; ms.pose = 'swipe'; ms.poseBy = TAG; },
          update(E, dt) {
            const h = E.h; hold(ms, stand.x, stand.y); ms.called = 0; E.def.thrash(E, dt * (E.t < 0.4 ? 1 : 0));
            if (E.t > 0.25 && E.once('hit')) { G.sfx('splash', { x: pool.x, y: pool.y, vol: 0.8 }); if (G.fx) { G.fx.splash(pool.x, pool.y, 0.7); G.fx.burst(pool.x, pool.y, 'water', 9, 6); } fish.on = true; fish.by = ms; fish.s = 1; }
            if (E.t > 0.5) { ms.pose = 'sit'; ms.poseBy = TAG; ms.yaw = 1.1; if (E.bt < 0 && E.once('bt')) { E.bt = 0; E.bAt = 0; } }                       // sat down with the shock of it
            if (E.t > 0.7 && E.once('star')) { G.sfx('squeak', { x: ms.x, y: ms.y, vol: 0.8 }); if (G.fx) G.fx.burst(ms.x, ms.y - 10, 'star', 5, 8); say(E, h, ['Hm!', 'First strike. It took me a summer.'], 0.5); if (G.music) G.music('nod'); }
            if (E.t > 2.6) E.go('carry');
          },
        },
        carry: { // and takes it to her, wherever she has got to
          enter(E) { E.def.look(E, false); E.dryT = 0; E.leg = 0; },
          update(E, dt) {
            // somewhere dry beside her; if she is out in the lake there is nowhere, and he does not go in: he holds it up
            let T = null; for (const [ox, oy] of [[ms.x < b.x ? -15 : 15, 5], [ms.x < b.x ? 15 : -15, 5], [0, 13], [-13, 12], [13, 12], [0, 20]]) { const x = b.x + ox, y = b.y + oy; if (!(w.kindAt(x, y) === 2 && w.waterAt(x, y) > 2)) { T = { x, y }; break; } }
            if (!T) { E.dryT += dt; hold(ms, ms.x, ms.y); ms.called = 0; ms.pose = 'sit'; ms.poseBy = TAG; ms.yaw = Math.atan2((b.y - ms.y) / ysc, b.x - ms.x); }
            else { if (ms.poseBy === TAG) { ms.pose = null; ms.poseBy = null; }
              // round by the ford, not through the bay: he will wade a stream behind his mother, but that is all
              const via = [{ x: stand.x - 12, y: stand.y + 44 }, { x: stand.x - 76, y: stand.y + 46 }];
              if (dry(ms, T)) E.leg = 2; else if (E.leg < 2 && dist(ms, via[E.leg]) < 10) E.leg++;
              const q = E.leg < 2 ? via[E.leg] : T; hold(ms, q.x, q.y); ms.called = 0; }
            if ((T && dist(ms, T) < 8) || dist(ms, b) < 17 || E.dryT > 5 || E.t > 22) E.go('give');
          },
        },
        give: {
          enter(E) { fish.by = null; fish.x = ms.x + (b.x - ms.x) * 0.45; fish.y = ms.y + (b.y - ms.y) * 0.45 + 1; fish.z = 0; E.gx = ms.x; E.gy = ms.y;
            if (G.fx) { G.fx.heart(ms.x, ms.y, 12); G.fx.heart(b.x, b.y, 26); } G.note('mossfish', "Moss's first fish"); if (N) { N.add('moss', 'fear', -0.5); N.add('moss', 'tired', -0.2); } },
          update(E, dt) {
            hold(ms, E.gx, E.gy); ms.called = 0; ms.yaw = Math.atan2((b.y - ms.y) / ysc, b.x - ms.x); ms.pose = E.t < 2.2 ? 'sit' : 'eat'; ms.poseBy = TAG;
            if (E.t > 2.2) { ms.yaw = Math.atan2((fish.y - ms.y) / ysc, fish.x - ms.x); if (E.once('munch')) G.sfx('munch', { x: ms.x, y: ms.y, vol: 0.6 }); }
            if (E.t > 3.2) fish.s = 0.4;
            if (E.t > 4.2 && E.once('fed')) { fish.on = false; if (N) N.feed('moss', 0.25); }
            if (E.t > 4.8 || dist(b, { x: E.gx, y: E.gy }) > 90) { fish.on = false; freeC(ms); E.done = true; E.go('after'); }
          },
        },
        after: {},
      },
      things(E, out) { if (fish.on) out.push(fish); },
      overlay(E, ctx, view) {
        if (E.state !== 'watch' || !(E.at > 0)) return; // a fish, coming in under his nose a little at a time; it backs off when the bank shakes
        const k = 1 - clamp(E.p), t = view.t, [sx, sy] = view.fine(pool.x + 3 + k * 20 + Math.sin(t * 1.3) * 2, pool.y - 1 - k * 7 + Math.sin(t * 0.9) * 1.2);
        ctx.fillStyle = '#0c2a52'; ctx.globalAlpha = 0.45 + 0.3 * (1 - k); ctx.fillRect(Math.round(sx) - 3, Math.round(sy), 6, 2); ctx.fillRect(Math.round(sx) + 3, Math.round(sy) - 1, 2, 4); ctx.globalAlpha = 1;
      },
    });
    w.ext.push({ update() { if (G.day && G.day.phase === 'night') { freeC(c0); freeC(ms); } } }); // nobody is left at the water's edge overnight
  }

  // The way in to the rock and the first swim. Both are a little way west along the shore, and the elk (where everyone is
  // sent) is east: so, once, Bramble breaks off along the shore to the rock and stands there making a noise until she
  // comes to see, or has plainly gone the other way. Nothing is said in gold; it is only a cub being a cub.
  G.events.add({
    id: 'rockrun', quiet: true, first: 'wait',
    setup(E) { E.near = 0; E.sq = 0; E.ping = 0; E.spot = { x: rs.x + 6, y: rs.y + 13 }; },
    end(E) { const c = w.cubs[0]; if (c.leadBy === 'rockrun') { c.lead = null; c.leadBy = null; c.rush = true; } if (c.poseBy === 'rockrun') { c.pose = null; c.poseBy = null; } E.done = true; E.go('after'); },
    states: {
      wait: { update(E, dt) {
        const rk = G.events.by.rock, mf = G.events.by.mossfish, c = w.cubs[0];
        if (!rk || rk.state !== 'wait' || L.rock) { E.done = true; E.go('after'); return; }          // she found it by herself
        if (G.intro || b.lock || !elkQuiet() || dist(b, show) > 240) return;
        E.near += dt;
        const fishing = mf && (mf.state === 'watch' || mf.state === 'strike' || mf.state === 'carry' || mf.state === 'give' || mf.bt >= 0);
        if (fishing || c.called > 0 || (c.lead && c.leadBy !== 'rockrun') || G.events.list.some(q => q.talking && !q.def.quiet && q.state !== 'greet')) return;
        if ((mf && mf.done && mf.t > 9 && E.near > 6) || E.near > 45) E.go('run');   // a breath after the fish; or, if nobody stood still for that, after a while at the shore
      } },
      run: {
        enter(E) { const c = w.cubs[0]; G.sfx('squeak', { x: c.x, y: c.y, vol: 0.9 }); if (G.fx) G.fx.burst(c.x, c.y - 8, 'star', 3, 8); if (G.gossip) G.gossip(c, ['There goes the loud one. Along the shore.', 'He has seen the rock.'], { delay: 0.8 }); },
        update(E, dt) {
          const c = w.cubs[0], rk = G.events.by.rock, S = E.spot;
          if (E.ping > 0) E.ping -= dt * 0.8;
          if (c.called > 0 && E.t > 1) { E.def.end(E); return; }                                         // she called him back: he comes, and that is that
          if ((rk && rk.state !== 'wait') || !elkQuiet()) { E.def.end(E); return; }                       // she came: the rock's own story takes over
          if (E.t > 45 || (E.t > 6 && dist(b, c) > 330)) { E.def.end(E); return; }                        // she went the other way: he gives it up and gallops after her
          c.lead = { x: S.x, y: S.y }; c.leadBy = 'rockrun'; c.stray = null;
          if (dist(c, S) < 6) { c.pose = 'sit'; c.poseBy = 'rockrun'; c.yaw = Math.atan2((rock.y - c.y) / ysc, rock.x - c.x); } else if (c.poseBy === 'rockrun') { c.pose = null; c.poseBy = null; }
          E.sq -= dt; if (E.sq < 0 && dist(b, c) > 50) { E.sq = 2.6; E.ping = 1; G.sfx('squeak', { x: b.x + clamp((c.x - b.x) * 0.5, -120, 120), y: b.y + clamp((c.y - b.y) * 0.5, -60, 60), vol: clamp(1.1 - dist(b, c) / 420, 0.35, 1) }); }
        },
      },
      after: {},
    },
    overlay(E, ctx, v) { // a squeak you can see, at the edge of the view on his side (as at the crossing in the dark)
      if (E.state !== 'run' || !(E.ping > 0)) return;
      const c = w.cubs[0], a = Math.atan2((c.y - b.y) / ysc, c.x - b.x), [bx, by] = v.fine(b.x, b.y - 8), r0 = Math.min(v.W * 0.42, 60); ctx.fillStyle = '#fff6c0';
      for (let k = 0; k < 3; k++) { const rr = r0 + k * 5 + (1 - E.ping) * 8; for (let i = -4; i <= 4; i++) { const aa = a + i * 0.06; ctx.globalAlpha = E.ping * (0.9 - k * 0.25); ctx.fillRect(Math.round(bx + Math.cos(aa) * rr), Math.round(by + Math.sin(aa) * rr * 0.7), 1, 1); } }
      ctx.globalAlpha = 1;
    },
  });

  // a muskrat who has heard of them from her cousin down the mountain
  G.events.add({
    id: 'cousin', first: 'wait',
    setup(E) { E.m = E.actor('muskrat', shal.x + 58, shal.y + 12, { pose: 'beg', sh: 5, bh: 14 }); },
    states: {
      wait: { update(E, dt) { E.face(E.m, b.x, b.y, dt); if (!G.intro && E.near(E.m, 60) && E.onScreen(E.m) && !G.events.list.some(q => q !== E && q.talking)) E.go('hi'); } },
      hi: { live: true, enter(E) { E.say(E.m, ["You're the big one.", 'My cousin sent word up the water. From the low pond.', 'Three kits, she said. On your back. All at once.', 'Eat. You have earned the shallows.'], { delay: 0.3 }); }, update(E, dt) { E.m.pose = E.talking ? 'talk' : 'beg'; E.face(E.m, b.x, b.y, dt); if (!E.talking) { E.done = true; E.go('after'); } } },
      after: {},
    },
  });

  // the otters got here first, and say so
  G.events.add({
    id: 'ottersTop', first: 'wait',
    setup(E) { const o = sp.otters; E.os = [0, 1, 2].map(i => E.actor(i === 2 ? 'otterpup' : 'otter', o[0] + i * 12, o[1] + 6, { pose: 'swim', sh: 0, i })); },
    idle(E, dt) { const o = sp.otters; for (const a of E.os) { const an = w.t * 0.8 + a.i * 2.1; E.walk(a, o[0] + Math.cos(an) * 26, o[1] - 6 + Math.sin(an) * 9, 30, dt); a.pose = 'swim'; } },
    states: {
      wait: { update(E) { if (!G.intro && dist(b, P(sp.otters)) < 100 && E.onScreen(E.os[0]) && !G.events.list.some(q => q !== E && q.talking)) E.go('hi'); } },
      hi: { live: true, enter(E) { E.say(E.os[0], ['Bears! The late bears!'], { delay: 0.3 }); E.say(E.os[1], ['You came all the way up.'], { delay: 2.4 }); E.say(E.os[2], ['My bear! That one is my bear.'], { delay: 4.8 }); E.say(E.os[0], ['Go and see the rock. Nobody has had the heart.'], { delay: 7.6 }); }, update(E) { if (!E.talking) { E.done = true; E.go('after'); } } },
      after: {},
    },
  });
}
