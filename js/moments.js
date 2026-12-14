// Small wordless moments at the ends of side paths that had nothing alive on them. None is a story
// (no gold bubble, nothing to do): each is something to come upon, in the way of the duck and her eleven.
//   Den Meadow, the nook:        three young rabbits chasing in a ring; Bramble joins in
//   The Lake, the west shore:    frogs that sing the family's four notes while she keeps still, and stop when she moves
//   The Lake, the quiet side:    a log covered in butterflies that lift all at once and settle on the bears
//   Home, the hollow:            the doe and her fawn in the snow, who no longer run
//   Home, the nook:              the white rabbits, huddled, breathing
const TAU = Math.PI * 2;

export function install(G) {
  if (!G.events) return;
  const w = G.world, b = w.bear, ysc = w.ysc, sp = G.spots || {};
  const dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const say = (e, t, delay = 0) => G.say(e, t, { delay, ring: false });
  const still = () => !b.moving && b.idle > 1.5;
  const free = (tag) => { for (const c of w.cubs) if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } };
  const lead = (c, x, y, tag) => { if (!c.lead || c.leadBy === tag) { c.lead = { x, y }; c.leadBy = tag; return true; } return false; };
  const nook = (sp.camps || []).find(c => c.id === 'nook'), hollow = (sp.camps || []).find(c => c.id === 'hollow');

  // ----- Old Forest, the end of the west path: the woodpecker. You hear him from the trail long before you see him.
  // He stops when anyone comes close, shuffles round to the far side of the trunk, and starts again.
  if (false && G.area === 'old-forest' && sp.honeyTree) { // retired: the woodpecker has a story of his own there now (honey.js)
    let tr = null, bd = 60; for (const t of w.trees) { const d = Math.hypot(t.x - sp.honeyTree[0], (t.y - sp.honeyTree[1]) / ysc); if (d < bd && t.s && t.s.rad > 5) { bd = d; tr = t; } }
    const T = tr ? { x: tr.x, y: tr.y } : { x: sp.honeyTree[0], y: sp.honeyTree[1] };
    G.events.add({
      id: 'drummer', quiet: true, first: 'drum', leave: 500, back: 400, home: () => T,
      setup(E) { E.wp = E.actor('woodpecker', T.x + 5, T.y + 1, { sh: 0, bh: 44, z: 30, yaw: Math.PI, voice: 'bird' }); E.side = 1; E.beat = 1; E.shy = 0; E.stillT = 0; E.down = 0; },
      idle(E, dt) {
        const wp = E.wp, d = dist(b, T), near = d < 58; E.beat -= dt; E.shy -= dt;
        if (E.down > 0) { // he has come down to try the bear
          E.down -= dt; const u = E.down > 2.6 ? (3.4 - E.down) / 0.8 : E.down < 0.8 ? E.down / 0.8 : 1; wp.x = T.x + 5 * E.side + (b.x - T.x - 5 * E.side) * u; wp.y = T.y + 1 + (b.y + 0.5 - T.y - 1) * u; wp.z = 30 + (17 - 30) * u;
          if (E.down < 2.2 && E.once('tk')) { G.sfx('tok', { x: b.x, y: b.y, vol: 0.7 }); say(wp, 'Hollow.', 0.5); if (G.fx) G.fx.heart(b.x, b.y, 30); G.note('drummer', 'The woodpecker'); }
          return;
        }
        wp.x = T.x + 5 * E.side; wp.y = T.y + 1; wp.z = 30 + (E.beat > 0 && E.beat < 0.4 && !near ? Math.sin(w.t * 60) * 0.6 : 0); wp.yaw = E.side > 0 ? Math.PI : 0;
        if (!near) { if (E.beat < 0 && d < 420) { E.beat = 1.8 + Math.random() * 2.2; G.sfx('tok', { x: T.x, y: T.y, vol: 1 }); if (G.fx && E.onScreen(wp)) G.fx.burst(wp.x - 3 * E.side, wp.y - 30, 'dust', 2, 30); } E.stillT = 0; free('drum'); return; }
        // someone is at the foot of his tree: silence, a look, and round to the other side
        if (E.shy < 0) { E.shy = 3.2; E.side = -E.side; if (E.once('q')) say(wp, '...', 0.3); }
        const br = w.cubs[0], ms = w.cubs[1], a = w.t * 0.9;
        if (br && lead(br, T.x + Math.cos(a) * 20, T.y + 6 + Math.sin(a) * 9, 'drum')) br.called = 0; // Bramble goes round and round the trunk after him
        if (ms && lead(ms, T.x - 22, T.y + 12, 'drum') && dist(ms, ms.lead) < 5) { ms.pose = 'sit'; ms.poseBy = 'drum'; }
        E.stillT = still() ? E.stillT + dt : 0;
        if (E.stillT > 5 && !E.flags.tk) E.down = 3.4;
      },
      away(E) { free('drum'); },
      states: { drum: {} },
    });
  }

  // ----- Den Meadow: the ring. Round and round a patch of flowers, since the thaw.
  if (G.area === 'den-meadow' && nook) {
    const C = { x: nook.x - 52, y: nook.y - 30 };
    G.events.add({
      id: 'ring', quiet: true, first: 'run', leave: 400, back: 300, home: () => C,
      setup(E) { E.k = [0, 1, 2].map(i => E.actor('rabbit', C.x, C.y, { sh: 3, bh: 13, a: i * TAU / 3, voice: 'rabbit' })); E.ma = E.actor('rabbit', C.x + 34, C.y - 10, { sh: 4, bh: 13, yaw: 2.6, voice: 'rabbit' }); E.sp = 1; E.join = 0; },
      idle(E, dt) {
        const near = dist(b, C) < 110, R = 17;
        E.sp += ((near ? 1.7 : 1) - E.sp) * Math.min(1, dt * 2); // faster when they have an audience
        for (const k of E.k) { k.a += dt * 2.4 * E.sp; k.x = C.x + Math.cos(k.a) * R; k.y = C.y + Math.sin(k.a) * R * ysc; k.yaw = k.a + Math.PI / 2; k.mv = true; k.ph = (k.ph + dt * 3) % 1; k.z = Math.abs(Math.sin(k.a * 3)) * 3; }
        E.face(E.ma, near ? b.x : C.x, near ? b.y : C.y, dt);
        const br = w.cubs[0], ms = w.cubs[1];
        if (near && dist(b, C) < 70) { // Bramble is in it before anyone can say anything; Moss sits with their mother and watches
          E.join += dt; const a = E.k[0].a + Math.PI / 3;
          if (br && lead(br, C.x + Math.cos(a) * (R + 9), C.y + Math.sin(a) * (R + 9) * ysc, 'ring')) br.called = 0;
          if (ms && lead(ms, E.ma.x - 12, E.ma.y + 4, 'ring') && dist(ms, ms.lead) < 5) { ms.pose = 'sit'; ms.poseBy = 'ring'; }
          if (E.join > 2.5 && E.once('l1')) { say(E.ma, 'Since the thaw. Round and round.', 0.2); say(E.ma, 'Yours too, now. Good.', 3.4); }
          if (E.join > 9 && E.once('note')) { G.note('ring', 'The ring'); if (G.fx) G.fx.heart(C.x, C.y, 16); }
        } else if (E.join > 0) { E.join = 0; free('ring'); }
      },
      away(E) { free('ring'); },
      states: { run: {} },
    });
  }

  // ----- The Lake, west shore: the frogs. Four of them, four notes; they only sing for someone who can keep still.
  if (G.area === 'lake') {
    const paths = w.S.world.paths || [], end = paths[2] && paths[2][paths[2].length - 1];
    if (end) {
      let fx0 = end[0] + 26, fy0 = end[1] + 8; // step toward the water until the reeds
      for (let i = 0; i < 40 && w.kindAt(fx0 + 10, fy0) !== 2; i++) fx0 += 3;
      const P = { x: fx0, y: fy0 };
      G.events.add({
        id: 'frogs', quiet: true, first: 'wait', leave: 400, back: 300, home: () => P,
        setup(E) { E.f = [0, 1, 2, 3].map(i => E.actor('frog', P.x - 4 + (i % 2) * 7, P.y - 22 + i * 13, { sh: 2, bh: 10, yaw: Math.PI, hop: 0, voice: 'frog' })); E.i = 0; E.beat = 0; E.quiet = 0; E.rounds = 0; },
        idle(E, dt) {
          const near = dist(b, P) < 78, sing = near && still();
          for (const f of E.f) { if (f.hop > 0) { f.hop -= dt * 2.2; f.z = Math.max(0, Math.sin(Math.max(0, f.hop) * Math.PI)) * 3; } E.face(f, near ? b.x : P.x - 60, near ? b.y : P.y, dt); }
          if (!near) { E.i = 0; free('frogs'); return; }
          w.cubs.forEach((c, i) => { if (lead(c, b.x + (i ? 13 : -13), b.y + 7, 'frogs') && dist(c, c.lead) < 6 && still()) { c.pose = 'sit'; c.poseBy = 'frogs'; } });
          if (!sing) { if (E.i > 0 && E.once('hush' + E.rounds)) say(E.f[1], E.rounds ? 'Shh.' : '...', 0.1); E.i = 0; E.beat = 0.9; return; } // she moved: they stop dead
          E.beat -= dt;
          if (E.beat <= 0) {
            const f = E.f[E.i % 4]; f.hop = 1; G.sfx('croak' + (E.i % 4), { x: f.x, y: f.y, vol: 0.9 }); if (G.fx && G.fx.note) G.fx.note(f.x, f.y, 8);
            E.i++; E.beat = E.i % 4 === 0 ? 2.2 : 0.95;
            if (E.i % 4 === 0) { E.rounds++; delete E.flags['hush' + E.rounds]; if (E.rounds === 2 && E.once('note')) { G.note('frogs', 'The frogs who sing'); say(E.f[3], 'Only for those who keep still.', 0.8); } }
          }
        },
        away(E) { free('frogs'); },
        states: { wait: {} },
      });
    }

    // ----- The Lake, where the trail meets the shore: the yellow songbird of the first morning. The stream has ended,
    // so she says which way is on, as she always has: right for the elk, and left first if you like.
    if (paths[0]) {
      const J = paths[0][paths[0].length - 1], P = { x: J[0] + 16, y: J[1] + 26 };
      G.events.add({
        id: 'waybird', quiet: true, first: 'perch', leave: 400, back: 300, home: () => P,
        setup(E) { E.bd = E.actor('songbird', P.x, P.y, { sh: 2, bh: 14, yaw: 2.4, voice: 'bird' }); E.cd = 0; E.n = 0; },
        idle(E, dt) {
          const bd = E.bd, L = G.lake || {}, near = dist(b, P) < 74 && E.onScreen(bd);
          bd.z = Math.abs(Math.sin(w.t * 5)) < 0.15 ? 1 : 0; E.cd -= dt;
          if (near) E.face(bd, b.x, b.y, dt * 3);
          if (!near || E.cd > 0 || G.events.busy || G.floorBusy() || L.morning) return;
          if (L.elk) { if (E.once('done')) { say(bd, 'You have seen her. Good.', 0.2); say(bd, 'In the morning: right again, past her, and down.', 2.8); } return; }
          E.n++; E.cd = 45; G.sfx('chirp', { x: bd.x, y: bd.y, vol: 0.5 });
          if (E.n === 1) { say(bd, 'You made it! The stream ends here.', 0.2); say(bd, 'The elk is waiting for you. To the right, round the shore.', 3.2); say(bd, 'But look about first. Left, there is a moose worth seeing.', 7.2); }
          else say(bd, E.n % 2 ? 'Left for a look. Right for the elk.' : 'Right, when you are ready. She is waiting.', 0.2);
        },
        states: { perch: {} },
      });
    }

    // ----- The Lake, the quiet side: the butterfly log.
    const lg = (w.S.world.props || []).find(p => p.id === 'log1');
    if (lg) {
      const N = 26, bf = [], COL = ['#ffd24a', '#ff9a3a', '#f4f0ff', '#8ad0ff', '#ff7ab0'];
      for (let i = 0; i < N; i++) bf.push({ hx: lg.x + (i / (N - 1) - 0.5) * (lg.len || 40) * 1.05, hy: lg.y - 1 + ((i * 7) % 5) * 0.6, hz: 4 + ((i * 3) % 3), x: 0, y: 0, z: 0, c: COL[i % COL.length], ph: i * 1.7, on: null, ox: 0, oz: 0 });
      for (const q of bf) { q.x = q.hx; q.y = q.hy; q.z = q.hz; }
      const cloud = { k: 3, x: lg.x, y: lg.y + 30, draw(ctx, sx, sy, world) { // drawn in front of the log and the bears
        for (const q of bf) { const px = Math.round(sx + (q.x - this.x)), py = Math.round(sy + (q.y - this.y) - q.z), open = q.fly ? Math.sin(world.t * 22 + q.ph) > 0 : Math.sin(world.t * 2.2 + q.ph) > 0.2; ctx.fillStyle = q.c; if (open) { ctx.fillRect(px - 1, py, 1, 1); ctx.fillRect(px + 1, py, 1, 1); ctx.fillRect(px - 1, py - 1, 1, 1); ctx.fillRect(px + 1, py - 1, 1, 1); } else ctx.fillRect(px, py - 1, 1, 2); ctx.fillStyle = '#2a2018'; ctx.fillRect(px, py, 1, 1); } } };
      const M = { state: 0, t: 0 };
      G.events.add({
        id: 'butterflies', quiet: true, first: 'rest', leave: 400, back: 300, home: () => lg,
        setup() {},
        idle(E, dt) {
          const d = dist(b, lg), cubNear = w.cubs.some(c => dist(c, lg) < 26);
          cloud.y = Math.max(lg.y + 30, b.y + 14);
          if (M.state === 0 && (d < 34 || (cubNear && d < 90))) { // all at once
            M.state = 1; M.t = 0; G.sfx('rustle', { x: lg.x, y: lg.y, vol: 0.5 }); const who = [b, ...w.cubs];
            bf.forEach((q, i) => { q.fly = true; q.on = who[i % 3]; q.ox = ((i * 5) % 13) - 6; q.oz = (q.on === b ? 15 : 9) + (i % 3); q.vx = Math.cos(i * 2.4) * 30; q.vz = 26 + (i % 5) * 5; });
            for (const c of w.cubs) { if (lead(c, c.x, c.y, 'bfly')) { c.pose = 'sit'; c.poseBy = 'bfly'; } }
          }
          if (M.state === 1) { // up in a cloud, then down onto whoever is there
            M.t += dt;
            for (const q of bf) { if (M.t < 1.6) { q.x += q.vx * dt; q.z += q.vz * dt; q.vx *= 0.97; q.y += Math.sin(M.t * 5 + q.ph) * 6 * dt; } else { const tx = q.on.x + q.ox, ty = q.on.y + 0.5, k = Math.min(1, dt * 2.2); q.x += (tx - q.x) * k; q.y += (ty - q.y) * k; q.z += (q.oz - q.z) * k; if (M.t > 4.2 && Math.abs(q.x - tx) < 2) q.fly = false; } }
            if (M.t > 4.6 && E.once('h')) { if (G.fx) { G.fx.heart(b.x, b.y, 30); } G.note('butterflies', 'The butterfly log'); }
            if (M.t > 5 && (b.moving || M.t > 16)) { M.state = 2; M.t = 0; free('bfly'); for (const q of bf) { q.fly = true; q.vx = Math.cos(q.ph) * 14; } }
            else if (M.t > 5) for (const q of bf) { q.x = q.on.x + q.ox; q.y = q.on.y + 0.5; }
          }
          if (M.state === 2) { // and home to the log again, in their own time
            M.t += dt; let home = 0;
            for (const q of bf) { const k = Math.min(1, dt * (0.9 + (q.ph % 1))); q.x += (q.hx - q.x) * k + Math.sin(M.t * 4 + q.ph) * 8 * dt; q.y += (q.hy - q.y) * k; q.z += (q.hz + Math.max(0, 10 - M.t * 3) - q.z) * k; if (Math.abs(q.x - q.hx) < 1.5 && M.t > 3) { q.fly = false; home++; } }
            if (home === bf.length && d > 80) { M.state = 0; }
          }
        },
        away() { free('bfly'); },
        things(E, out) { out.push(cloud); },
        states: { rest: {} },
      });
    }
  }

  // ----- Home, under the first snow: two places that were loud in spring and are quiet now.
  if (G.area === 'home') {
    if (hollow) { // the doe and her fawn. They watched her come the first time; they do not move away now
      const H = { x: hollow.x - 40, y: hollow.y + 30 };
      G.events.add({
        id: 'deersnow', quiet: true, first: 'stand', leave: 400, back: 300, home: () => H,
        setup(E) { E.doe = E.actor('doe', H.x, H.y, { sh: 9, bh: 41, yaw: 0.6, voice: 'doe' }); E.fawn = E.actor('doe', H.x - 22, H.y + 8, { sh: 8, bh: 38, yaw: 0.9, voice: 'fawn' }); E.br = 0; E.step = 0; },
        idle(E, dt) {
          const near = dist(b, H) < 100; E.br -= dt;
          if (E.br < 0 && E.onScreen(E.doe)) { E.br = 2.6; if (G.fx && G.fx.puff) { G.fx.puff(E.doe.x + 8, E.doe.y, 30); G.fx.puff(E.fawn.x + 7, E.fawn.y, 27); } }
          if (near) { E.face(E.doe, b.x, b.y, dt * 0.6); E.face(E.fawn, b.x, b.y, dt); }
          if (near && dist(b, H) < 62 && still()) { // the fawn, grown, comes two steps toward the bear who pulled the thorns off her
            if (E.step < 1 && E.walk(E.fawn, H.x - 22 + (b.x - H.x) * 0.3, H.y + 8 + (b.y - H.y) * 0.3, 10, dt)) { E.step = 1; if (G.fx) G.fx.heart(E.fawn.x, E.fawn.y, 34); if (E.once('n')) { G.note('deersnow', 'The doe and her fawn'); say(E.doe, 'She remembers.', 0.6); } }
          }
        },
        states: { stand: {} },
      });
    }
    if (nook) { // the ring, stopped: white now, pressed together, breathing
      const C = { x: nook.x - 52, y: nook.y - 30 };
      G.events.add({
        id: 'huddle', quiet: true, first: 'sit', leave: 400, back: 300, home: () => C,
        setup(E) { E.r = [[-6, 0, 0.4], [5, -1, 2.6], [0, 4, 1.4], [11, 4, 2.9]].map(([dx, dy, yaw]) => E.actor('snowhare', C.x + dx, C.y + dy, { sh: 3, bh: 13, yaw, voice: 'rabbit' })); E.br = 0; },
        idle(E, dt) {
          E.br -= dt; if (E.br < 0 && E.onScreen(E.r[0])) { E.br = 1.9; const r = E.r[(w.t | 0) % 4]; if (G.fx && G.fx.puff) G.fx.puff(r.x + 3, r.y, 8); }
          if (dist(b, C) < 60 && still() && E.once('s')) { say(E.r[1], 'Too cold to run.', 0.5); say(E.r[2], 'In the spring. We will run in the spring.', 3.2); G.note('huddle', 'The white rabbits'); }
        },
        states: { sit: {} },
      });
    }
  }
}
