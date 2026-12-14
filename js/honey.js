// The bees' bargain. A hive in an old stump, hard by the trail in the Old Forest. She rears up to crack it; the hive
// comes out and talks her down; a favor (a toad who eats them at their own door will move for a bear, not for bees);
// three combs; and the three of them sit in the grass and eat honey. Hard to miss, nothing to fail.
const TAU = Math.PI * 2;
const WHERE = { 'old-forest': 640 }; // how far along the trail (world y) the hive stands, by area

export function install(G) {
  const AT = WHERE[G.area];
  if (!AT || !G.events) return;
  const w = G.world, b = w.bear, ysc = w.ysc, N = G.needs, WHO = ['mother', 'bramble', 'moss'];
  const dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const cubs = (on, spots, poses, tag) => w.cubs.forEach((c, i) => {
    if (on && spots[i]) { if (c.called > 0 && tag !== 'elk') return; if (!c.lead || c.leadBy === tag) { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = tag; if (dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = tag; } else if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } }
    else if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; }
  });
  const ring = (ctx, view, x, y, r, col = '#ffe070', a = 0.95) => { const [sx, sy] = view.fine(x, y); ctx.fillStyle = col; const n = 26, rr = r + Math.sin(view.t * 5) * 1.5; for (let i = 0; i < n; i++) { const an = i / n * TAU + view.t * 0.8; ctx.globalAlpha = a; ctx.fillRect(Math.round(sx + Math.cos(an) * rr), Math.round(sy + Math.sin(an) * rr * 0.6), 2, 1); } ctx.globalAlpha = 1; return [sx, sy]; };
  const arrow = (ctx, view, x, y) => { const [sx, sy0] = view.fine(x, y), sy = Math.round(sy0 - 4 + Math.sin(view.t * 6) * 2); ctx.globalAlpha = 1; for (let j = 0; j < 5; j++) { ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - (4 - j) - 1, sy - 6 + j, (4 - j) * 2 + 3, 1); ctx.fillStyle = '#ffe070'; if (j < 4) ctx.fillRect(Math.round(sx) - (3 - j), sy - 6 + j, (3 - j) * 2 + 1, 1); } };
  const feedAll = amt => { if (N) for (const n of WHO) N.feed(n, amt); };
  const soothe = (k = 1) => { if (N) for (const n of WHO) for (const q of ['fear', 'cold', 'tired']) N.add(n, q, -k); };
  const free = (c, tag) => { if (c.leadBy === tag) { c.lead = null; c.leadBy = null; } if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; c.z = 0; };
  const openUp = (x, y, rx = 60, n = 110) => { w.trees = w.trees.filter(tr => !(Math.abs(tr.x - x) < rx && tr.y > y - 6 && tr.y < y + n)); };
  const ground = (x, y) => { for (let r = 0; r < 90; r += 8) for (let a = 0; a < TAU; a += 0.7) { const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * ysc; if (w.kindAt(px, py) !== 2 && w.inside(px, py) > 10) return { x: Math.round(px), y: Math.round(py) }; } return { x, y }; };
  let want = null;
  const goDo = (x, y, r, fn) => { want = { x, y, r, fn, t: 0 }; b.tx = x; b.ty = y; b.go = true; };
  const stumpDraw = (ctx, sx, sy, s = 1) => {
    const hw = Math.round(7 * s), hh = Math.round(9 * s);
    ctx.fillStyle = '#2a1810'; ctx.fillRect(sx - hw - 1, sy - hh - 1, hw * 2 + 2, hh + 2);
    ctx.fillStyle = '#6a4428'; ctx.fillRect(sx - hw, sy - hh, hw * 2, hh);
    ctx.fillStyle = '#4a2e1a'; for (let i = 1; i < hw * 2; i += 3) ctx.fillRect(sx - hw + i, sy - hh + 3, 1, hh - 3);
    ctx.fillStyle = '#d8b078'; ctx.fillRect(sx - hw, sy - hh - 1, hw * 2, 3); ctx.fillStyle = '#a87c48'; ctx.fillRect(sx - hw + 3, sy - hh, hw * 2 - 6, 1);
  };
  w.ext.push({ update(dt) { if (!want) return; want.t += dt; const d = dist(b, want);
    if (Math.hypot(b.tx - want.x, b.ty - want.y) > 3) want = null;
    else if (d < want.r || (!b.moving && want.t > 0.5 && d < want.r + 18)) { const fn = want.fn; want = null; b.go = false; fn(); }
    else if (!b.moving && want.t > 0.8) want = null; } });
  // The bees' bargain. A hive in an old stump, hard by the trail. She rears up to crack it; the hive comes out and
  // talks her down; a favor (a toad who eats them at their own door will move for a bear, not for bees); three combs;
  // and the three of them sit in the grass and eat honey. Hard to miss, nothing to fail.
  {
    const tr0 = (w.S.world.paths || [])[0] || []; let tp = null;
    for (let i = 1; i < tr0.length; i++) { const a = tr0[i - 1], c = tr0[i]; if ((a[1] - AT) * (c[1] - AT) <= 0 && a[1] !== c[1]) { const u = (AT - a[1]) / (c[1] - a[1]); tp = { x: a[0] + (c[0] - a[0]) * u, y: AT }; } }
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
        id: 'bees', first: 'wait', leave: 230, back: 120, home: () => hv,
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
        away(E) { for (const c of w.cubs) free(c, 'bees'); if (E.mine) { E.mine = false; b.lock = false; b.pose = null; } },
        back2(E) { if (E.state === 'toad') E.say(E.hiveV, ['The toad, bear. He is still at our door.']); else if (E.state === 'take') E.say(E.hiveV, ['Your comb. It is on the grass. We are not carrying it.']); },
        states: {
          wait: { update(E) { // Bramble has his nose at it before she gets there
            if (G.intro) return; const d = dist(b, hv);
            if (d < 120) { const c = w.cubs[0]; if (!c.lead || c.leadBy === 'bees') { c.lead = { x: hv.x - side * 10, y: hv.y + 7 }; c.leadBy = 'bees'; } }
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
              G.sfx('buzz', { x: hv.x, y: hv.y, vol: 0.9 }); for (const c of w.cubs) free(c, 'bees');
              E.say(E.hiveV, ['STOP.', 'Paws. Down.'], { delay: 0.1 });
            },
            update(E) { b.go = false; if (E.t > 2.6 && b.pose === 'stand') { b.pose = null; } if (!E.talking) { b.lock = false; E.mine = false; E.go('ask'); } },
          },
          ask: {
            live: true,
            enter(E) {
              E.say(E.hiveV, ['Thank you.', 'We are the hive. We speak as one.'], { delay: 0.2 });
              E.say(E.small, ['Hello!']);
              E.say(E.hiveV, ['Mostly.', 'Every year, a bear. A whole summer of work, gone in one paw.', 'A bargain, this year. There is a toad at our door. He eats us as we come out.', 'Three weeks we have asked. He does not move for bees.']);
              E.say(E.toad, ['Mm.']);
              E.say(E.hiveV, ['Move him, and there is honey in it.']);
            },
            update(E, dt) { cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'bees'); E.face(E.toad, hv.x, hv.y, dt); if (!E.talking) E.go('toad'); },
          },
          toad: { // one thing to do: go and stand over the toad
            live: true,
            enter(E) { E.nag = 9; E.n = 0; },
            update(E, dt) {
              cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'bees'); E.nag -= dt;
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
              cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'bees');
              if (!E.talking && E.once('drop')) { [[-6, 13], [3, 16], [-14, 18]].forEach(([dx, dy], i) => E.after(i * 0.35, () => { const c = comb(hv.x + dx * -side, hv.y + dy); c.z = 10; E.combs.push(c); G.sfx('plop', { x: c.x, y: c.y, vol: 0.5 }); })); E.after(1.4, () => { E.say(E.hiveV, ['Take it to the grass and sit down with it.', 'Not here. You are large, and we are nervous.']); E.go('take'); }); }
              for (const c of E.combs) c.z = Math.max(0, c.z - 0.6);
            },
          },
          take: { live: true, update(E) { for (const c of E.combs) c.z = Math.max(0, c.z - 0.6); cubs(true, [[hv.x - side * 22, hv.y + 16], [hv.x - side * 30, hv.y + 24]], ['sit', 'sit'], 'bees'); } },
          feast: { // the three of them in the grass with a comb each
            live: true,
            enter(E) { E.mine = true; b.lock = true; b.go = false; b.pose = 'sit'; b.yawT = Math.PI / 2; E.combs.forEach((c, i) => { c.x = fld.x + [0, 13, -13][i] + 3; c.y = fld.y + [7, 9, 9][i]; c.z = 0; }); G.sfx('munch', { x: b.x, y: b.y }); if (G.music) G.music('nod'); },
            update(E, dt) {
              b.go = false; cubs(true, [[fld.x + 13, fld.y + 5], [fld.x - 13, fld.y + 5]], [E.t > 9 ? 'lie' : 'eat', E.t > 9 ? 'lie' : 'eat'], 'bees'); E.eat += dt;
              if (E.t > 1.5 && E.t < 9) b.pose = (E.t % 2.4) < 1.5 ? 'eat' : 'sit'; else b.pose = 'sit';
              if (E.eat > 1.6 && E.t < 9) { E.eat = 0; feedAll(0.16); G.sfx('munch', { x: b.x, y: b.y, vol: 0.6 }); if (G.fx) G.fx.burst(b.x + (Math.random() - 0.5) * 20, b.y - 6, 'petal', 2, 8); }
              if (E.t > 5 && E.combs.length > 2) E.combs.pop(); if (E.t > 7 && E.combs.length > 1) E.combs.pop(); if (E.t > 9 && E.combs.length) E.combs.pop();
              if (E.t > 9.5 && E.once('h')) { if (G.fx) { G.fx.heart(b.x, b.y, 30); for (const c of w.cubs) G.fx.heart(c.x, c.y, 14); } soothe(0.5); G.note('bees', "The bees' bargain"); E.say(E.hiveV, ['Same time next year, bear.']); E.say(E.small, ['Bring the big one for the toad!']); E.say(E.hiveV, ['...Yes. Do.']); }
              if (E.t > 12 && (w.ptr.raw || E.t > 30)) { b.lock = false; b.pose = null; E.mine = false; for (const c of w.cubs) free(c, 'bees'); E.done = true; E.go('after'); } // they sit for as long as she likes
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
}
