// Day-1 food: turning logs, digging by nose, a first try at fishing, berries, the rub tree and
// nursing. Everything happens in the world while the player keeps control; nothing is announced.
import { clamp, makeCanvas, hash2 } from './util.js';

const TAU = Math.PI * 2;

export function install(G) {
  const world = G.world, b = world.bear, cubs = world.cubs, spots = G.spots, ysc = world.ysc, R = world.R, N = G.needs, props = world.props;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) / ysc);
  const HL = [255, 168, 196], DK = [124, 26, 62]; // highlight and shade of a berry
  const near = (o, r) => dist(b.x, b.y, o.x, o.y) < r;

  // ---------- shared bits: one current action, one walk-up, our own lock / pose / cub leads
  let act = null, pending = null, myLock = false, myPose = null, vcx = 0, vcy = 0, vW = 0, vH = 0;
  const leads = [{ x: 0, y: 0 }, { x: 0, y: 0 }], cubPose = [null, null];
  const lead = (i, x, y) => { const l = leads[i]; l.x = x; l.y = y; cubs[i].lead = l; };
  const unlead = i => { if (cubs[i].lead === leads[i]) cubs[i].lead = null; if (cubPose[i]) { if (cubs[i].pose === cubPose[i]) cubs[i].pose = null; cubPose[i] = null; } };
  const cpose = (i, p) => { cubPose[i] = p; cubs[i].pose = p; };
  const pose = p => { if (p) { b.pose = p; myPose = p; } else if (myPose) { if (b.pose === myPose) b.pose = null; myPose = null; } };
  const goTo = (x, y) => { b.tx = x; b.ty = y; b.go = true; };
  const face = (x, y) => { b.yawT = Math.atan2((y - b.y) / ysc, x - b.x); }; // she turns to it; anim.js eases the turn
  const sfx = (n, x, y, vol) => G.sfx(n, { x, y, vol });
  const cancel = () => { act = null; pending = null; pose(null); unlead(0); unlead(1); };

  // ---------- particles (dirt, splashes, berry bits, hearts, leaves)
  const parts = [];
  const puff = (x, y, z, vx, vy, vz, life, c, k = 0, g = 90) => { if (parts.length < 160) parts.push({ x, y, z, vx, vy, vz, t: 0, life, c, k, g }); };
  const heart = (x, y, z) => puff(x, y, z, 0, 0, 9, 1.5, '#ff5a80', 1, 0);
  const splash = (x, y, n = 9) => {
    if (G.fx) return G.fx.splash(x, y, n >= 11 ? 0.85 : n >= 7 ? 0.6 : 0.4);
    for (let i = 0; i < n; i++) { const a = R() * TAU, s = 8 + R() * 16; puff(x, y, 1, Math.cos(a) * s, Math.sin(a) * s * ysc, 30 + R() * 34, 0.55 + R() * 0.3, R() < 0.5 ? '#ffffff' : '#a0d8f4', i & 1 ? 2 : 0); }
    world.ripples.push({ x, y: y + 1, t: 0 });
  };

  // ---------- logs
  const logs = (spots.logs || []).map((id, i) => { const p = props[id]; return p && { p, it: p.item, x: p.x, y: p.y, x0: p.x, len: p.len || 34, prog: 0, flipped: false, tw: 2 + R() * 5, twT: 0, sal: i === 1 }; }).filter(Boolean);
  const grubs = [], patches = [];
  let sal = null, heaving = null, claimed = null;
  function flipLog(L) {
    L.flipped = true; L.prog = 0; heaving = null;
    const s = L.it.s, src = s.f[0], c = makeCanvas(src.width, src.height), x = c.getContext('2d');
    x.translate(0, s.ay + 3); x.scale(1, -1); x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(40,22,14,.42)'; x.fillRect(0, 0, c.width, c.height);
    const dir = b.y > L.y ? -1 : 1;
    patches.push({ x: L.x, y: L.y - 5, w: (L.len >> 1) - 1 });
    L.it.s = Object.assign({}, s, { f: [c] }); L.it.x = L.x0; L.it.y = L.y + dir * 6;
    for (const so of world.solids) if (so[0] === L.x && Math.abs(so[1] - L.y) < 1) so[1] = L.it.y;
    const n = L.sal ? 4 : 6 + ((R() * 5) | 0);
    for (let i = 0; i < n; i++) grubs.push({ x: L.x + (R() - 0.5) * L.len * 0.8, y: L.y - 2 + (R() - 0.5) * 5, a: R() * TAU, t: 0, life: 6 + R() * 4, ph: R() * 9 });
    if (L.sal) { const a = Math.atan2((L.y - b.y) / ysc, L.x - b.x) + (R() - 0.5); sal = { x: L.x, y: L.y - 2, a, t: 0 }; G.note('salamander', 'Moss met a salamander'); }
    for (let i = 0; i < 8; i++) puff(L.x + (R() - 0.5) * L.len, L.y, 2, (R() - 0.5) * 20, (R() - 0.5) * 8, 20 + R() * 20, 0.5, '#5e3a22');
    G.note('logs', 'Turned a log'); sfx('thump', L.x, L.y); if (G.fx) G.fx.burst(L.x, L.y, 'dirt', 8, 3);
  }

  // ---------- digging by nose
  const digs = (spots.digs || []).map(d => ({ x: d[0], y: d[1], dug: false }));
  const wisps = Array.from({ length: 12 }, (_, i) => ({ u: i / 12, ph: i * 2.4 }));
  let scentA = 0, scentT = null, scentD = 0;

  // ---------- fish at the riffle: shadows working upstream, toward the spring
  const rif = spots.riffle ? { x: spots.riffle[0], y: spots.riffle[1] } : null;
  const st0 = (world.S.world.streams || [])[0] || [];
  let ri = 0; if (rif) { let m = 1e9; st0.forEach((q, i) => { const d = Math.hypot(q[0] - rif.x, q[1] - rif.y); if (d < m) { m = d; ri = i; } }); }
  const fpath = st0.slice(Math.max(0, ri - 2), ri + 3).reverse(), flen = [0]; // the stream is listed in the direction it flows
  for (let i = 1; i < fpath.length; i++) flen.push(flen[i - 1] + Math.hypot(fpath[i][0] - fpath[i - 1][0], fpath[i][1] - fpath[i - 1][1]));
  const ftot = flen[flen.length - 1] || 1;
  const fish = rif && fpath.length > 1 ? Array.from({ length: 4 }, (_, i) => ({ s: i * ftot / 4, ph: i * 1.7, wait: 0, burst: 0, x: 0, y: 0, dx: 1, dy: 0 })) : [];
  let tries = 0, spook = 0, slapT = 1;
  const bank = [0, 0];
  if (rif) for (const o of [[0, 16], [0, -16], [0, 22], [0, -22], [14, 14], [-14, -14]]) if (world.kindAt(rif.x + o[0], rif.y + o[1]) !== 2) { bank[0] = rif.x + o[0]; bank[1] = rif.y + o[1]; break; }
  const fishing = () => rif && b.wet && near(rif, 30);
  function fishPos(f) {
    let i = 1; while (i < flen.length - 1 && flen[i] < f.s) i++;
    const a = fpath[i - 1], c = fpath[i], u = clamp((f.s - flen[i - 1]) / (flen[i] - flen[i - 1] || 1)), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    f.dx = (c[0] - a[0]) / l; f.dy = (c[1] - a[1]) / l;
    const w = Math.sin(f.s * 0.12 + f.ph) * 2.2;
    f.x = a[0] + (c[0] - a[0]) * u - f.dy * w; f.y = a[1] + (c[1] - a[1]) * u + f.dx * w * 0.5;
  }
  function swipe() {
    let best = null, bd = 26;
    for (const f of fish) { if (f.wait > 0) continue; const d = dist(f.x, f.y, b.x, b.y); if (d < bd) { bd = d; best = f; } }
    act = { type: 'swipe', t: 0, lock: true, best, hit: false }; pose('swipe'); b.poseT = 0;
    if (best) face(best.x, best.y);
    G.note('fish', 'Tried to catch a fish');
  }
  function swipeLands(a) { // the paw comes down a beat after the tap
    const best = a.best, an = b.yawT != null ? b.yawT : b.yaw;
    splash(b.x + Math.cos(an) * 11, b.y + Math.sin(an) * 11 * ysc, best ? 12 : 7);
    if (!best) return;
    best.burst = 1.3;
    puff(best.x, best.y, 2, best.dx * 40, best.dy * 20, 34, 0.45, '#e8f4ff', 2); // the one that got away
    if (++tries >= 3) { tries = 0; spook = 22; for (const f of fish) f.burst = 2.2; N.add('mother', 'hunger', 0.02); }
  }

  // ---------- berries
  const berries = ['berry1', 'berry2', 'berry0'].map(id => props[id]).filter(Boolean).map(p => ({ p, it: p.item, x: p.x, y: p.y, bites: 0, r: p.r || 12, col: p.dots }));
  for (const B of berries) { fatten(B); B.birds = []; B.fl = 2 + R() * 4; B.gl = R() * 3; }
  for (const B of berries) for (let i = 0; i < 3; i++) world.birds.push(B.birds[i] = { x: B.x + (i - 1) * 7, y: B.y + 2, z: 8 + (i & 1) * 5, vx: 0, vy: 0, t: R() * 3, fly: false, ph: R() * 9, col: ['#e05a3a', '#5a9ae0', '#f0c040'][i] });
  function fatten(B) { // each single berry dot becomes a small lit cluster, so a full bush reads from across the meadow
    const s = B.it.s, col = parseInt(B.col.slice(1), 16), cr = col >> 16, cg = (col >> 8) & 255, cb = col & 255;
    const f = s.f.map(src => {
      const c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
      const im = x.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height, dots = [];
      for (let i = 0; i < d.length; i += 4) if (d[i] === cr && d[i + 1] === cg && d[i + 2] === cb) dots.push(i >> 2);
      const put = (px, py, r, g, bl) => { if (px < 0 || py < 0 || px >= w || py >= h) return; const j = (px + py * w) * 4; if (d[j + 3] < 200) return; d[j] = r; d[j + 1] = g; d[j + 2] = bl; };
      for (const p of dots) {
        const px = p % w, py = (p / w) | 0;
        put(px + 1, py, cr, cg, cb); put(px, py + 1, cr, cg, cb); put(px + 1, py + 1, DK[0], DK[1], DK[2]); put(px, py, HL[0], HL[1], HL[2]);
        if (hash2(px, py, 6) < 0.4) { put(px - 1, py + 1, cr, cg, cb); put(px - 1, py + 2, DK[0], DK[1], DK[2]); put(px, py + 2, cr, cg, cb); }
      }
      x.putImageData(im, 0, 0); return c;
    });
    B.it.s = Object.assign({}, s, { f });
  }
  const isBerry = (d, i, cr, cg, cb) => (d[i] === cr && d[i + 1] === cg && d[i + 2] === cb) || (d[i] === HL[0] && d[i + 1] === HL[1] && d[i + 2] === HL[2]) || (d[i] === DK[0] && d[i + 1] === DK[1] && d[i + 2] === DK[2]);
  function pickBerries(B) { // repaint some of the berry dots as leaf
    const s = B.it.s, col = parseInt(B.col.slice(1), 16), cr = col >> 16, cg = (col >> 8) & 255, cb = col & 255, all = B.bites >= 4;
    const f = s.f.map(src => {
      const c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
      const im = x.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width;
      for (let i = 0; i < d.length; i += 4) if (isBerry(d, i, cr, cg, cb) && (all || hash2((i >> 2) % w >> 2, (((i >> 2) / w) | 0) >> 1, B.bites) < 0.4)) { d[i] = 42 + ((i >> 2) & 1) * 14; d[i + 1] = 126; d[i + 2] = 66; }
      x.putImageData(im, 0, 0); return c;
    });
    B.it.s = Object.assign({}, s, { f });
  }
  function bite(B) {
    if (B.bites >= 4) return;
    act = { type: 'bite', t: 0, lock: true, B }; pose('eat'); face(B.x, B.y); sfx('munch', B.x, B.y); if (G.fx) G.fx.burst(B.x, B.y - 4, 'leaf', 4, 8);
    const first = B.p.id === 'berry0'; if (first) B.bites = 3; // the bush by the den: one go, and everybody eats
    B.bites++; pickBerries(B);
    for (let i = 0; i < 5; i++) puff(B.x + (R() - 0.5) * B.r, B.y - 2, 6 + R() * 8, (R() - 0.5) * 22, (R() - 0.5) * 6, 14 + R() * 18, 0.6, i & 1 ? B.col : '#4aa448');
    if (first) { N.feed('mother', 0.42); N.feed('bramble', 0.5); N.feed('moss', 0.5); } else { N.feed('mother', 0.13); N.feed('bramble', 0.16); N.feed('moss', 0.16); } // every bite shows on all three bars
    G.note('berries', 'Ate berries');
  }

  // ---------- the rub tree: the nearest real tree to the spot, and a sapling for the cubs
  let rubTree = null;
  if (spots.rubTree) { let m = 1e9; for (const tr of world.trees) { const d = dist(tr.x, tr.y, spots.rubTree[0], spots.rubTree[1]); if (d < m && world.inside(tr.x, tr.y + 10) > 8) { m = d; rubTree = tr; } } }
  const sap = rubTree && { k: 3, x: rubTree.x + (world.inside(rubTree.x + 26, rubTree.y + 12) > 6 ? 26 : -26), y: rubTree.y + 12, bend: 0, draw: drawSapling };
  function drawSapling(ctx, sx, sy) {
    const X = Math.round(sx), Y = Math.round(sy), bd = Math.round(sap.bend + Math.sin(world.t * 1.6) * 0.6);
    ctx.fillStyle = '#522c2e'; ctx.fillRect(X, Y - 4, 1, 4); ctx.fillRect(X + (bd >> 1), Y - 9, 1, 5); ctx.fillRect(X + bd, Y - 13, 1, 4);
    ctx.fillStyle = '#2a7e42'; ctx.fillRect(X + bd - 3, Y - 17, 7, 4); ctx.fillRect(X + bd - 2, Y - 19, 5, 7);
    ctx.fillStyle = '#82c850'; ctx.fillRect(X + bd - 2, Y - 18, 3, 2); ctx.fillRect(X + bd + 1, Y - 16, 2, 1);
    ctx.fillStyle = '#bfe868'; ctx.fillRect(X + bd - 1, Y - 18, 1, 1);
  }
  const BEAT = 0.6;
  function rubTap() {
    const ph = (act.t % BEAT) / BEAT;
    if (ph < 0.32 || ph > 0.68) { act.good++; heart(b.x, b.y, 22); }
    else puff(b.x, b.y, 20, 0, 0, 6, 0.5, '#e8f0d0');
  }

  // ---------- hints: a soft sparkle over the nearest source of some kind of food, for an animal to point at
  const hints = [];
  function hint(kind) {
    const list = kind === 'berries' ? berries.filter(B => B.bites < 4).map(B => ({ x: B.x, y: B.y - B.r * 0.7, r: B.r + 2 }))
      : kind === 'logs' ? logs.filter(L => !L.flipped).map(L => ({ x: L.x, y: L.y - 4, r: L.len * 0.5 }))
      : kind === 'digs' ? digs.filter(D => !D.dug).map(D => ({ x: D.x, y: D.y, r: 7 }))
      : kind === 'fish' && rif ? [{ x: rif.x, y: rif.y, r: 14 }] : [];
    let best = null, m = 1e9; for (const o of list) { const d = dist(b.x, b.y, o.x, o.y); if (d < m) { m = d; best = o; } }
    if (!best) return null;
    best.t = 0; best.kind = kind; hints.push(best); if (hints.length > 4) hints.shift();
    return best;
  }

  // ---------- nursing
  let nurse = null, nurseCool = 4;

  // ---------- input
  const ext = {
    tap(wx, wy) {
      if (act && act.type === 'rub') { if (dist(wx, wy, b.x, b.y) < 70) { rubTap(); return true; } cancel(); }
      else if (act && (act.type === 'bite' || act.type === 'swipe')) return true;
      else if (act) cancel();
      if (nurse) nurse.end = true;
      pending = null;
      // a hold that starts on a log within reach is ours, even when the log is under the mother's own outline
      for (const L of logs) if (!L.flipped && Math.abs(wx - L.x) < L.len * 0.5 + 8 && Math.abs(wy - L.y + 4) < 14 && near(L, L.len * 0.5 + 16)) { claimed = L; return true; }
      if (fishing() && dist(wx, wy, b.x, b.y) < 36) { swipe(); return true; }
      for (const B of berries) if (B.bites < 4 && Math.abs(wx - B.x) < B.r + 5 && wy > B.y - B.r * 1.8 && wy < B.y + 8) {
        if (near(B, B.r + 20)) bite(B); else { pending = { type: 'berry', o: B, r: B.r + 18 }; goTo(B.x - 4, B.y + 9); }
        return true;
      }
      for (const D of digs) if (!D.dug && dist(wx, wy, D.x, D.y) < 13) { pending = { type: 'dig', o: D, r: 14 }; goTo(D.x - 9, D.y + 2); return true; }
      if (rubTree && Math.abs(wx - rubTree.x) < rubTree.s.rad + 8 && wy < rubTree.y + 6 && wy > rubTree.y - 46) { pending = { type: 'rub', o: rubTree, r: rubTree.s.rad + 14 }; goTo(rubTree.x + 2, rubTree.y + 9); return true; }
      return false;
    },

    update(dt) {
      const t = world.t;
      // arriving at something we were sent to
      if (pending) {
        const o = pending.o, d = dist(b.x, b.y, o.x, o.y);
        if (d < pending.r || (!b.go && d < pending.r * 2)) {
          const p = pending; pending = null; b.go = false;
          if (p.type === 'berry') bite(o);
          else if (p.type === 'dig') { act = { type: 'dig', t: 0, lock: true, o, pt: 0 }; pose('dig'); face(o.x, o.y); sfx('dig', o.x, o.y); }
          else if (p.type === 'rub') { act = { type: 'rub', t: 0, lock: true, good: 0, bx: b.x, beat: -1, tr: o }; pose('rub'); b.yawT = Math.PI / 2; } // back to the bark
        } else if (!b.go) pending = null;
      }

      // ----- logs: hold on one to heave it over
      heaving = null;
      if (!world.ptr.raw) claimed = null;
      const pd = world.ptr.down || !!claimed, px = world.ptr.x + world.cam.x, py = world.ptr.y + world.cam.y;
      for (const L of logs) {
        if (L.flipped || !near(L, 260)) continue;
        if (!act && pd && Math.abs(px - L.x) < L.len * 0.5 + 8 && Math.abs(py - L.y + 4) < 14 && near(L, L.len * 0.5 + 16)) {
          heaving = L; L.prog += dt / 1.3; face(L.x, L.y);
          L.it.x = L.x0 + Math.round(Math.sin(t * (9 + L.prog * 12)) * (0.7 + L.prog * 1.8));
          if (R() < dt * 6) puff(L.x + (R() - 0.5) * L.len, L.y, 1, (R() - 0.5) * 10, 0, 12, 0.4, '#5e3a22');
          if (L.prog >= 1) flipLog(L);
        } else {
          if (L.prog > 0) L.prog = Math.max(0, L.prog - dt * 0.8);
          L.tw -= dt; if (L.tw < 0) { L.tw = 2.6 + R() * 3.6; L.twT = 0.75; if (near(L, 130)) { sfx('rustle', L.x, L.y, 0.35); puff(L.x + (R() - 0.5) * L.len * 0.7, L.y, 2, (R() - 0.5) * 12, 0, 16, 0.45, '#5e3a22'); } }
          if (L.twT > 0) { L.twT -= dt; const k = ((t * 14) | 0) & 3; L.it.x = L.x0 + (k === 1 ? 1 : k === 3 ? -1 : 0); L.it.y = L.y - (k & 1); if (L.twT <= 0) { L.it.x = L.x0; L.it.y = L.y; } }
          else if (L.it.x !== L.x0 && L.prog <= 0) L.it.x = L.x0;
        }
      }

      // ----- grubs: they scatter, the cubs pounce, the mother gets what is left
      for (let i = grubs.length - 1; i >= 0; i--) {
        const g = grubs[i]; g.t += dt; g.a += (hash2(i, (t * 3) | 0, 7) - 0.5) * dt * 9;
        g.x += Math.cos(g.a) * 5 * dt; g.y += Math.sin(g.a) * 5 * ysc * dt;
        let gone = g.t > g.life;
        for (let c = 0; c < 2 && !gone; c++) if (dist(cubs[c].x, cubs[c].y, g.x, g.y) < 6) { N.feed(c, 0.07); gone = true; cpose(c, 'eat'); }
        if (!gone && g.t > 2.5 && dist(b.x, b.y, g.x, g.y) < 9) { N.feed('mother', 0.05); gone = true; }
        if (gone) { grubs[i] = grubs[grubs.length - 1]; grubs.pop(); }
      }
      if (grubs.length) {
        for (let c = 0; c < 2; c++) {
          if (c === 1 && sal) continue;
          let best = null, m = 1e9;
          for (let i = 0; i < grubs.length; i++) { const g = grubs[i], d = dist(cubs[c].x, cubs[c].y, g.x, g.y) + (c && grubs.length > 1 && i === 0 ? 30 : 0); if (d < m) { m = d; best = g; } }
          if (best) lead(c, best.x, best.y);
        }
        ext.grubbing = true;
      } else if (ext.grubbing) { ext.grubbing = false; unlead(0); if (!sal) unlead(1); }
      if (sal) { // nobody eats the salamander; Moss follows it and watches
        sal.t += dt; sal.a += Math.sin(t * 2.2) * dt * 0.8;
        const nx = sal.x + Math.cos(sal.a) * 6 * dt, ny = sal.y + Math.sin(sal.a) * 6 * ysc * dt;
        if (world.kindAt(nx, ny) !== 2 && world.inside(nx, ny) > 4) { sal.x = nx; sal.y = ny; } else sal.a += 1.2;
        lead(1, sal.x - Math.cos(sal.a) * 13, sal.y - Math.sin(sal.a) * 13 * ysc);
        if (sal.t > 11) { sal = null; unlead(1); }
      }

      // ----- the current action
      if (act) {
        act.t += dt;
        if (act.type === 'dig') {
          const o = act.o; act.pt -= dt;
          if (act.pt < 0) { act.pt = 0.07; const a = b.yaw + Math.PI + (R() - 0.5) * 1.2, s = 14 + R() * 22; puff(o.x, o.y, 1, Math.cos(a) * s, Math.sin(a) * s * ysc, 30 + R() * 30, 0.6, R() < 0.5 ? '#5e3a22' : '#885630', R() < 0.3 ? 2 : 0); }
          lead(0, o.x + 8, o.y + 7); lead(1, o.x + 3, o.y - 7);
          if (act.t > 2.3) { o.dug = true; N.feed('family', 0.55); G.note('dig', 'Dug up roots'); for (let i = 0; i < 2; i++) cpose(i, 'eat'); act = { type: 'chew', t: 0 }; pose('eat'); sfx('munch', o.x, o.y); }
        } else if (act.type === 'chew') { if (act.t > 1.6 || b.moving) cancel(); }
        else if (act.type === 'bite') { const B = act.B; lead(0, B.x + B.r + 3, B.y + 6); lead(1, B.x - B.r - 6, B.y + 4); if (act.t > 0.55) { act = { type: 'chew', t: 0.6 }; pose(null); } }
        else if (act.type === 'swipe') { if (!act.hit && act.t > 0.21) { act.hit = true; swipeLands(act); } if (act.t > 0.5) { act = null; pose(null); } }
        else if (act.type === 'rub') {
          const beat = (act.t / BEAT) | 0, side = beat & 1 ? 1 : -1;
          if (beat !== act.beat) { act.beat = beat; act.tr.ph += 0.9 * side; sfx('rustle', act.tr.x, act.tr.y, 0.5); if (R() < 0.7) puff(act.tr.x + (R() - 0.5) * 24, act.tr.y, act.tr.s.cBot || 30, (R() - 0.5) * 6, 0, -14, 2.2, '#82c850', 2, 0); }
          lead(0, sap.x - 5, sap.y + 2); lead(1, sap.x + 9, sap.y + 5);
          const there = dist(cubs[0].x, cubs[0].y, sap.x - 5, sap.y + 2) < 7;
          if (there) { act.ct = (act.ct || 0) + dt; cpose(0, act.ct < 2.6 ? 'stand' : 'lie'); sap.bend = act.ct < 2.6 ? Math.round(Math.sin(act.t * 9) * 2 + act.ct) : 0; }
          if (act.good >= 5 || act.t > 12) {
            if (act.good >= 3) { N.add('mother', 'tired', -0.15); N.add(0, 'tired', -0.06); N.add(1, 'tired', -0.06); for (let i = 0; i < 3; i++) heart(b.x + (i - 1) * 6, b.y, 20 + i * 3); }
            G.note('rub', 'Scratched on a tree'); sap.bend = 0; cancel();
          }
        }
      }

      // ----- ripe bushes: the birds on them flutter and drop a berry; a berry catches the light
      for (const B of berries) {
        if (B.bites >= 4 || !near(B, 240)) continue;
        B.fl -= dt; B.gl -= dt; if (B.gl < -0.35) B.gl = 1.4 + R() * 2.2;
        if (B.fl < 0) { B.fl = 3 + R() * 5; const bd = B.birds[(R() * 3) | 0]; if (bd && !bd.fly && bd.z > 2 && Math.abs(bd.x - B.x) < 16) { bd.hop = 0.5; bd.z0 = bd.z0 === undefined ? bd.z : bd.z0; puff(bd.x, bd.y, bd.z0, (R() - 0.5) * 8, 0, 4, 0.9, B.col, 2, 60); sfx('chirp', B.x, B.y, 0.35); } }
        for (const bd of B.birds) if (bd && bd.hop > 0) { if (bd.fly) { bd.hop = 0; continue; } bd.hop -= dt; bd.z = bd.z0 + (bd.hop > 0 ? Math.abs(Math.sin(bd.hop * 19)) * 3 : 0); }
      }
      for (let i = hints.length - 1; i >= 0; i--) { hints[i].t += dt; if (hints[i].t > 6) hints.splice(i, 1); }

      // ----- fish
      if (spook > 0) spook -= dt;
      for (const f of fish) {
        if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0 && spook > 0) f.wait = 1; continue; }
        if (f.jump > 0) { f.jump -= dt; if (f.jump <= 0) { splash(f.x, f.y, 7); sfx('plop', f.x, f.y, 0.7); f.jcool = 5 + R() * 7; } }
        else if (spook <= 0 && f.burst <= 0 && (f.jcool = (f.jcool === undefined ? 2 + R() * 6 : f.jcool) - dt) < 0 && near(f, 190) && world.kindAt(f.x, f.y) === 2) { f.jump = 0.6; sfx('plop', f.x, f.y, 0.4); if (G.fx) G.fx.ripple(f.x, f.y, 0.5); }
        f.s += dt * (f.burst > 0 ? 75 : f.jump > 0 ? 26 : 13); if (f.burst > 0) f.burst -= dt;
        if (f.s > ftot) { f.s = 0; f.wait = 2 + R() * 7; f.burst = 0; }
        fishPos(f);
      }
      if (fishing() && !act) {
        lead(0, bank[0] - 9, bank[1]); lead(1, bank[0] + 8, bank[1] + 2); ext.banked = true;
        slapT -= dt;
        if (slapT < 0) { slapT = 1.1 + R() * 1.6; const c = (R() * 2) | 0, cu = cubs[c]; if (dist(cu.x, cu.y, leads[c].x, leads[c].y) < 9) { const k = 0.45; splash(cu.x + (rif.x - cu.x) * k, cu.y + (rif.y - cu.y) * k, 4); cu.poseT = 0; cpose(c, 'swipe'); cu.yaw = Math.atan2((rif.y - cu.y) / ysc, rif.x - cu.x); } }
      } else if (ext.banked && !fishing()) { ext.banked = false; if (!act) { unlead(0); unlead(1); } }

      // ----- scent: when she is still, wisps drift in from the nearest thing worth digging
      const scenting = !act && !b.moving && (b.idle > 1 || b.standing) && !b.wet;
      if (scenting) {
        scentT = null; scentD = b.standing ? 800 : 520;
        for (const D of digs) { if (D.dug) continue; const d = dist(b.x, b.y, D.x, D.y); if (d < scentD) { scentD = d; scentT = D; } }
      }
      scentA += ((scenting && scentT ? 1 : 0) - scentA) * Math.min(1, dt * 1.6);
      if (scentA > 0.02) for (const w of wisps) { w.u -= dt * 0.13; if (w.u < 0) w.u += 1; }

      // ----- nursing: sit still with a hungry cub and they come to feed
      nurseCool -= dt;
      if (!nurse) {
        if (!act && !pending && !heaving && nurseCool < 0 && !b.moving && b.idle > 3 && !b.wet && !(G.life && G.life.opening) && !(G.events && G.events.busy) && (N.state[1].hunger > 0.55 || N.state[2].hunger > 0.55)) nurse = { t: 0, fed: false, hT: 0, who: [N.state[1].hunger > 0.4, N.state[2].hunger > 0.4] };
      } else {
        nurse.t += dt; pose('sit');
        let hungry = false;
        for (let c = 0; c < 2; c++) {
          if (!nurse.who[c]) continue;
          const s = N.state[c + 1], tx = b.x + (c ? 7 : -8), ty = b.y + 4 + c;
          if (s.hunger > 0.18) hungry = true;
          lead(c, tx, ty);
          if (dist(cubs[c].x, cubs[c].y, tx, ty) < 8 && s.hunger > 0.1) {
            s.hunger = Math.max(0, s.hunger - dt * 0.05); N.state[0].hunger = Math.min(1, N.state[0].hunger + dt * 0.02); N.show(1);
            if (!nurse.fed) { nurse.fed = true; G.note('nurse', 'Nursed the cubs'); }
            nurse.hT -= dt; if (nurse.hT < 0) { nurse.hT = 2.6; world.emotes.push({ c: cubs[c], t: 0 }); }
          }
        }
        if (nurse.end || b.moving || !hungry || nurse.t > 28 || act) { nurse = null; nurseCool = 18; pose(null); unlead(0); unlead(1); }
      }

      // ----- our lock on the mother
      const want = !!(heaving || (act && act.lock));
      if (want && !myLock) { b.lock = true; myLock = true; } else if (!want && myLock) { b.lock = false; myLock = false; }
      if (heaving) pose('heave'); else if (!act && !nurse && myPose) pose(null);

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
        if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.5; p.vy *= 0.5; }
        if (p.t > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); }
      }
    },

    things(cx, cy, W, H) { vcx = cx; vcy = cy; vW = W; vH = H; return sap ? layersS : layers; },
  };

  // ---------- drawing: one flat layer under everything, one over everything, in ground-aligned pixels
  const on = (x, y, m = 12) => x > vcx - m && x < vcx + vW + m && y > vcy - m && y < vcy + vH + m;
  const under = {
    k: 3, x: 0, y: -1e6, draw(ctx) {
      const t = world.t;
      for (const p of patches) if (on(p.x, p.y, 30)) {
        const X = Math.round(p.x) - vcx, Y = Math.round(p.y) - vcy;
        ctx.fillStyle = '#5e3a22'; ctx.fillRect(X - p.w, Y, p.w * 2, 3); ctx.fillRect(X - p.w + 3, Y - 1, p.w * 2 - 6, 5);
        ctx.fillStyle = '#3a2418'; for (let i = -p.w + 2; i < p.w - 2; i += 3) ctx.fillRect(X + i, Y + ((i * 7) & 3), 2, 1);
        ctx.fillStyle = '#885630'; for (let i = -p.w + 4; i < p.w - 3; i += 7) ctx.fillRect(X + i, Y + ((i * 5) & 1) + 1, 1, 1);
      }
      for (const D of digs) if (on(D.x, D.y)) {
        const X = D.x - vcx, Y = D.y - vcy;
        if (!D.dug) { ctx.fillStyle = '#885630'; ctx.fillRect(X - 2, Y, 2, 1); ctx.fillRect(X + 1, Y + 1, 2, 1); ctx.fillStyle = '#5e3a22'; ctx.fillRect(X, Y - 1, 1, 1); ctx.fillRect(X - 3, Y + 2, 1, 1); }
        else {
          ctx.fillStyle = '#3a2418'; ctx.fillRect(X - 5, Y - 1, 10, 4); ctx.fillRect(X - 4, Y - 2, 8, 6);
          ctx.fillStyle = '#5e3a22'; ctx.fillRect(X - 8, Y + 2, 7, 2); ctx.fillRect(X - 7, Y + 1, 5, 1); ctx.fillRect(X + 3, Y - 3, 5, 2);
          ctx.fillStyle = '#885630'; ctx.fillRect(X - 6, Y + 1, 3, 1); ctx.fillRect(X + 4, Y - 3, 2, 1);
          ctx.fillStyle = '#f0e0b8'; ctx.fillRect(X - 1, Y, 2, 1); ctx.fillRect(X + 1, Y + 1, 1, 1);
        }
      }
      ctx.fillStyle = '#0c1c48';
      for (const f of fish) {
        if (f.wait > 0 || !on(f.x, f.y) || world.kindAt(f.x, f.y) !== 2) continue;
        const X = Math.round(f.x) - vcx, Y = Math.round(f.y) - vcy, s = f.dx < 0 ? -1 : 1, wg = Math.sin(t * 9 + f.ph) > 0 ? 1 : 0;
        if (f.jump > 0) continue;
        ctx.fillStyle = '#050c26'; ctx.globalAlpha = 0.9; ctx.fillRect(X - 4, Y, 9, 2); ctx.fillRect(X - 3, Y - 1, 7, 1); ctx.fillRect(X - 2, Y + 2, 5, 1);
        ctx.fillRect(X - s * 6, Y + wg - 1, 2, 2); ctx.fillRect(X - s * 7, Y + wg * 2 - 1, 1, 2);
        ctx.fillStyle = '#7fb8e8'; ctx.globalAlpha = 0.75; ctx.fillRect(X - 2, Y, 5, 1); // a paler back, so the shape reads against the water
        if (Math.sin(t * 2.3 + f.ph * 3) > 0.6) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.95; ctx.fillRect(X - 1 + s, Y - 1, 3, 1); ctx.fillRect(X + s * 2, Y, 1, 1); } // and now and then it catches the light
      }
      ctx.globalAlpha = 1;
      for (const g of grubs) if (on(g.x, g.y)) {
        const X = Math.round(g.x) - vcx, Y = Math.round(g.y) - vcy, w = Math.sin(g.t * 12 + g.ph) > 0;
        ctx.globalAlpha = clamp((g.life - g.t) * 2);
        ctx.fillStyle = '#fff6d0'; ctx.fillRect(X, Y, w ? 3 : 2, 2); if (!w) ctx.fillRect(X + 1, Y - 1, 1, 1);
        ctx.fillStyle = '#b07a40'; ctx.fillRect(X + (Math.cos(g.a) > 0 ? (w ? 2 : 1) : 0), Y, 1, 1);
      }
      ctx.globalAlpha = 1;
      if (sal && on(sal.x, sal.y)) {
        const X = Math.round(sal.x) - vcx, Y = Math.round(sal.y) - vcy, s = Math.cos(sal.a) < 0 ? -1 : 1, w = ((t * 6) | 0) & 1;
        ctx.globalAlpha = clamp((11 - sal.t) * 1.5);
        ctx.fillStyle = '#1c1820'; ctx.fillRect(X - 3, Y, 7, 1); ctx.fillRect(X + s * 3, Y - 1, 2, 2); ctx.fillRect(X - s * 5, Y + (w ? 1 : 0), 2, 1);
        ctx.fillStyle = '#ff9a2a'; ctx.fillRect(X - 2, Y, 2, 1); ctx.fillRect(X + 1, Y, 1, 1); ctx.fillRect(X + s * 4, Y - 1, 1, 1);
        ctx.fillStyle = '#1c1820'; ctx.fillRect(X - 2 + w, Y + 1, 1, 1); ctx.fillRect(X + 2 - w, Y + 1, 1, 1); ctx.fillRect(X - 1 - w, Y - 1, 1, 1); ctx.fillRect(X + 1 + w, Y - 1, 1, 1);
        ctx.globalAlpha = 1;
      }
    },
  };
  const over = {
    k: 3, x: 0, y: 1e6, draw(ctx) {
      const t = world.t;
      if (scentA > 0.02 && scentT) {
        const dx = scentT.x - b.x, dy = (scentT.y - b.y) / ysc, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        const reach = Math.min(d - 4, 150), str = scentA * (0.5 + 0.5 * clamp(1 - d / 520));
        ctx.fillStyle = '#fff6c0';
        if (reach > 14) for (const w of wisps) {
          const l = 14 + w.u * (reach - 14), wob = Math.sin(w.u * 8 + w.ph + t * 0.9) * 5;
          ctx.globalAlpha = str * Math.sin(w.u * Math.PI);
          for (let k = 0; k < 5; k++) {
            const ll = l + k * 2, wb = wob + Math.sin(ll * 0.3 + w.ph) * 1.5;
            ctx.fillRect(Math.round(b.x + ux * ll - uy * wb) - vcx, Math.round(b.y + (uy * ll + ux * wb) * ysc - 9) - vcy, k === 2 ? 2 : 1, 1);
          }
        }
        if (d < 90 && on(scentT.x, scentT.y)) for (let i = 0; i < 9; i++) { // it pools over the spot
          const a = i / 9 * TAU + t * 1.1, rr = 5 + 3 * Math.sin(t * 1.7 + i);
          ctx.globalAlpha = scentA * (0.35 + 0.3 * Math.sin(t * 2 + i * 2.1));
          ctx.fillRect(Math.round(scentT.x + Math.cos(a) * rr) - vcx, Math.round(scentT.y + Math.sin(a) * rr * ysc - 3 - (i % 3)) - vcy, 1, 1);
        }
        ctx.globalAlpha = 1;
      }
      for (const f of fish) if (f.jump > 0 && on(f.x, f.y, 20)) { // a fish clear of the water
        const u = 1 - f.jump / 0.6, z = Math.sin(u * Math.PI) * 11, X = Math.round(f.x) - vcx, Y = Math.round(f.y - z) - vcy, s = f.dx < 0 ? -1 : 1, up = u < 0.5 ? -1 : 1;
        ctx.fillStyle = '#16264e'; ctx.fillRect(X - 3, Y, 7, 3); ctx.fillRect(X - s * 5, Y - up, 2, 3);
        ctx.fillStyle = '#c8dcf0'; ctx.fillRect(X - 2, Y + 1, 5, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y, 3, 1); ctx.fillStyle = '#16264e'; ctx.fillRect(X + s * 2, Y + 1, 1, 1);
      }
      for (const B of berries) if (B.bites < 4 && B.gl < 0 && on(B.x, B.y, 20)) { // a glint on a ripe berry
        const X = Math.round(B.x + (hash2(B.x, (t / 3) | 0, 3) - 0.5) * B.r * 1.3) - vcx, Y = Math.round(B.y - B.r * (0.5 + hash2(B.y, (t / 3) | 0, 4) * 0.8)) - vcy;
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9; ctx.fillRect(X, Y - 1, 1, 3); ctx.fillRect(X - 1, Y, 3, 1); ctx.globalAlpha = 1;
      }
      for (const hn of hints) if (on(hn.x, hn.y, 30)) { // someone pointed this out
        const a = Math.min(1, hn.t * 2) * Math.min(1, (6 - hn.t) * 0.8); ctx.fillStyle = '#fff2a0';
        for (let i = 0; i < 10; i++) {
          const ph = t * 0.7 + i * 0.63, an = i * 2.4 + t * 0.4, rr = hn.r * (0.5 + (i % 3) * 0.3), X = Math.round(hn.x + Math.cos(an) * rr) - vcx, Y = Math.round(hn.y + Math.sin(an) * rr * ysc - ((ph * 6) % 10)) - vcy;
          ctx.globalAlpha = a * (0.3 + 0.6 * Math.max(0, Math.sin(ph * 3 + i)));
          ctx.fillRect(X, Y, 1, 1); if (i % 4 === 0) { ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); }
        }
        ctx.globalAlpha = 1;
      }
      for (const p of parts) {
        const X = Math.round(p.x) - vcx, Y = Math.round(p.y - p.z) - vcy;
        if (X < -6 || Y < -6 || X > vW + 6 || Y > vH + 6) continue;
        ctx.globalAlpha = clamp((p.life - p.t) * 4); ctx.fillStyle = p.c;
        if (p.k === 1) { ctx.fillRect(X - 2, Y, 2, 2); ctx.fillRect(X + 1, Y, 2, 2); ctx.fillRect(X - 2, Y + 1, 5, 2); ctx.fillRect(X - 1, Y + 3, 3, 1); ctx.fillRect(X, Y + 4, 1, 1); ctx.fillStyle = '#ffc0d0'; ctx.fillRect(X - 2, Y, 1, 1); }
        else ctx.fillRect(X, Y, p.k === 2 ? 2 : 1, 1);
      }
      ctx.globalAlpha = 1;
    },
  };
  const layers = [under, over], layersS = sap ? [under, over, sap] : layers;

  world.ext.push(ext);
  G.food = { pick: pickBerries, logs, digs, berries, fish, rubTree, get act() { return act; }, get nursing() { return !!nurse; }, get scent() { return scentT && { a: scentA, d: scentD, x: scentT.x, y: scentT.y }; }, cancel, hint };
}
