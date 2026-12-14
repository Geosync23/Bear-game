import { STYLES } from './styles.js';
import { World } from './world.js';
import { AREAS } from './areas4.js';
import { attach } from './game.js';
import * as audio from './audio.js';
import * as saves from './save.js';
import { Creature, setBear } from './creatures.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), cv2 = $('view'), cv3 = $('view3d'), ctx = cv2.getContext('2d');
const menu = $('menu'), hud = $('hud'), load = $('load'), hint = $('hint');
let lowQ = false, slow = 0, zoom = 1.5;
try { const z = +localStorage.getItem('bear-zoom2'); if (z >= 0.7 && z <= 2.6) zoom = z; } catch (e) { /* default zoom */ }
let scene = null, cur = -1, W = 0, H = 0, scale = 1, q = 1, last = 0, token = 0;

function measure() {
  const w = innerWidth, h = innerHeight;
  // one art pixel is a whole number of output pixels; on sharp screens the output grid is twice
  // as fine as CSS pixels, so zoom moves in half steps and scrolling can land between art pixels
  const want = Math.max(2, Math.round(Math.sqrt(w * h) / 330)) * zoom, hi = !lowQ && (window.devicePixelRatio || 1) >= 2;
  q = hi ? Math.max(2, Math.round(want * 2)) : Math.max(1, Math.round(want)); scale = hi ? q / 2 : q;
  W = Math.ceil(w / scale); H = Math.ceil(h / scale);
  if (hi && W * H * q * q >= 3.2e6) { q = Math.max(1, Math.round(want)); scale = q; W = Math.ceil(w / scale); H = Math.ceil(h / scale); }
  for (const c of [cv2, cv3]) { c.style.width = W * scale + 'px'; c.style.height = H * scale + 'px'; }
  cv2.width = W * q; cv2.height = H * q;
  ctx.imageSmoothingEnabled = false;
}

// the music, to listen to on its own
{ const box = document.createElement('div'); box.style.cssText = 'grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:4px 0 10px';
  box.innerHTML = '<b style="width:100%;color:#f3ea78;font-size:15px">Music</b>';
  for (const [name, id] of audio.TRACKS) { const b = document.createElement('button'); b.textContent = '\u25B6 ' + name; b.style.cssText = 'font:inherit;font-size:13px;color:#e8f0d0;background:rgba(8,18,14,.8);border:2px solid rgba(232,240,208,.35);padding:6px 9px;cursor:pointer'; b.onclick = () => audio.playTrack(id); box.appendChild(b); }
  const e = document.createElement('button'); e.textContent = '\u25B6 Watch the ending'; e.style.cssText = 'font:inherit;font-size:13px;color:#1a1408;background:#f3ea78;border:2px solid #fff8c0;padding:6px 9px;cursor:pointer;width:100%;margin-top:4px'; e.onclick = () => { audio.unlock(); watchEnding(); }; box.appendChild(e);
  const o = document.createElement('button'); o.textContent = '\u25B6 Watch the opening (test: asleep in their beds)'; o.style.cssText = e.style.cssText; o.onclick = () => { audio.unlock(); watchOpening(); }; box.appendChild(o);
  $('grid').appendChild(box); }
// the opening with the test beds shot, on its own: it plays and returns to this menu without starting or saving a game
function watchOpening() { previewOpening = true; areaIdx = 0; fromSplash = true; pendingLoad = null; show('play'); }
// just the ending, on its own: the last area is loaded behind it and the cutscene starts at once
function watchEnding() { areaIdx = AREAS.length - 1; fromSplash = false; show('play'); const sc0 = scene; const iv = setInterval(() => { if (scene && scene !== sc0 && scene.game && scene.game.ending) { clearInterval(iv); scene.game.arrived = true; scene.game.ending(); } }, 60); setTimeout(() => clearInterval(iv), 60000); }
AREAS.forEach((a, i) => { // straight to a day, for a look
  const b = document.createElement('button'); b.className = 'card';
  b.innerHTML = `<div class="sw">${a.swatch.map(c => `<i style="background:${c}"></i>`).join('')}</div><b>${i + 1}. ${a.title || a.name}</b><span>Play from here</span><small>the game</small>`;
  b.onclick = () => { audio.unlock(); areaIdx = i; fromSplash = false; show('play'); };
  $('grid').appendChild(b);
});
STYLES.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'card';
  b.innerHTML = `<div class="sw">${s.swatch.map(c => `<i style="background:${c}"></i>`).join('')}</div><b>${i + 1}. ${s.name}</b><span>${s.blurb}</span><small>${s.mode === '3d' ? 'true 3D + pixel filter' : s.mode === 'side' ? '2D side-on parallax' : '2D isometric-style'}</small>`;
  b.onclick = () => show(i);
  $('grid').appendChild(b);
});

let fromSplash = false, areaIdx = 0, pendingLoad = null, previewOpening = false;
// through the brush at the top of one area, or a night's sleep, and the next one begins
// after the ending: the save is spent, and the title is waiting
function theEnd() {
  token++; if (scene && scene.ext) for (const e of scene.ext) if (e.dispose) e.dispose();
  scene = null; areaIdx = 0; saves.clear(); try { localStorage.removeItem('bear-fat'); } catch (e) { /* nothing stored */ }
  cv2.style.display = 'none'; hud.style.display = 'none'; load.style.display = 'none'; splash.style.display = 'flex'; titleState();
}
function nextArea() {
  if (areaIdx + 1 >= AREAS.length) { // as far as the path is built
    token++; if (scene && scene.ext) for (const e of scene.ext) if (e.dispose) e.dispose();
    scene = null; areaIdx = 0; try { localStorage.setItem('bear-area', '0'); } catch (e) { /* not saved */ }
    cv2.style.display = 'none'; hud.style.display = 'none'; load.style.display = 'flex';
    load.innerHTML = '<span style="max-width:300px;line-height:1.5">Home. The den is as they left it.<br><br>The ending is still to come.<br><br><small style="color:#9cc08a">tap to return to the title</small></span>';
    saves.clear();
    load.onclick = () => { load.onclick = null; load.style.display = 'none'; load.textContent = ''; splash.style.display = 'flex'; titleState(); };
    return;
  }
  areaIdx = (areaIdx + 1) % AREAS.length; fromSplash = false; try { localStorage.setItem('bear-area', String(areaIdx)); } catch (e) { /* not saved */ } show('play'); }
async function show(i) {
  $('reload').style.display = 'none'; $('newgame').style.display = 'none';
  const my = ++token;
  const play = i === 'play';
  if (!play) i = (i + STYLES.length) % STYLES.length;
  const S = play ? AREAS[areaIdx] : STYLES[i];
  if (scene && scene.ext) for (const e of scene.ext) if (e.dispose) e.dispose();
  if (scene && scene.dispose) scene.dispose();
  scene = null; cur = play ? -2 : i;
  menu.style.display = 'none'; hud.style.display = 'flex'; load.style.display = 'flex';
  load.textContent = 'Growing a forest…';
  $('name').textContent = S.name;
  $('back').textContent = play ? '\u2630' : '\u2630 Styles';
  $('prev').style.display = $('next').style.display = play ? 'none' : '';
  hint.textContent = play ? 'Tap to walk · tap her to call the cubs · hold on her to stand' : 'Tap to walk · hold to keep walking';
  try { history.replaceState(null, '', '#' + S.id); } catch (e) { /* hash is a convenience only */ }
  await new Promise(r => setTimeout(r, 40));
  if (my !== token) return;
  measure();
  try {
    let sc;
    if (S.mode === '3d') { const m = await import('./scene3d.js'); sc = new m.Scene3D(cv3, W, H); }
    else { sc = new World(S, W, H, q); if (play) attach(sc, { intro: fromSplash && areaIdx === 0, index: areaIdx, onLeave: nextArea, onEnd: theEnd, load: pendingLoad, altBeds: previewOpening, preview: previewOpening ? () => { previewOpening = false; setTimeout(home, 0); } : null }); pendingLoad = null; }
    if (my !== token) { if (sc.dispose) sc.dispose(); return; }
    scene = sc;
  } catch (e) {
    console.error(e);
    load.textContent = 'This scene could not start on this device (' + (e && e.message || e) + ').';
    return;
  }
  cv2.style.display = S.mode === '3d' ? 'none' : 'block';
  cv3.style.display = S.mode === '3d' ? 'block' : 'none';
  load.style.display = 'none';
  hint.style.opacity = 1; setTimeout(() => { hint.style.opacity = 0; }, 4500);
}

function home() {
  token++;
  if (scene && scene.ext) for (const e of scene.ext) if (e.dispose) e.dispose();
  if (scene && scene.dispose) scene.dispose();
  scene = null; cur = -1;
  menu.style.display = 'block'; hud.style.display = 'none'; load.style.display = 'none';
  cv2.style.display = cv3.style.display = 'none';
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
}
$('back').onclick = home;
$('prev').onclick = () => show(cur < 0 ? 0 : cur - 1);
$('next').onclick = () => show(cur < 0 ? 0 : cur + 1);

const pt = e => [e.clientX / scale, e.clientY / scale];
// two fingers (or the wheel) zoom; one finger walks
const touches = new Map(); let pinch = null, walk0 = null;
function setZoom(z) {
  z = Math.max(0.7, Math.min(2.6, z)); if (z === zoom) return;
  const q0 = q, s0 = scale; zoom = z;
  if (!scene || !scene.resize) return;
  measure(); if (q !== q0 || scale !== s0) scene.resize(W, H, q);
  try { localStorage.setItem('bear-zoom2', String(zoom)); } catch (e) { /* not saved */ }
}
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
stage.addEventListener('pointerdown', e => {
  audio.unlock(); if (!scene) return; stage.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  const [x, y] = pt(e);
  if (touches.size === 2) { // a second finger: this is a pinch, and the walk the first finger began is called off
    pinch = { d: spread(), z: zoom }; scene.pointer(x, y, false);
    const b = scene.bear; if (b && walk0) { b.go = walk0.go; b.tx = walk0.tx; b.ty = walk0.ty; }
    return;
  }
  if (pinch) return;
  { const b = scene.bear; walk0 = b ? { go: b.go, tx: b.tx, ty: b.ty } : null; }
  scene.pointer(x, y, true); hint.style.opacity = 0;
});
stage.addEventListener('pointermove', e => {
  if (!scene) return; if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch) { if (touches.size === 2) setZoom(pinch.z * spread() / pinch.d); return; }
  const [x, y] = pt(e); scene.pointer(x, y);
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => {
  touches.delete(e.pointerId); if (!scene) return;
  if (pinch) { if (touches.size === 0) pinch = null; return; }
  const [x, y] = pt(e); scene.pointer(x, y, false);
});
stage.addEventListener('wheel', e => { if (!scene) return; e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
stage.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (cur < 0) return; if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'Escape') home(); });

let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!scene) return; measure(); scene.resize(W, H, q); }, 120); });

let last0 = 0, paused = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (!scene) { if (splash.style.display !== 'none') drawSplash(now); return; }
  if (paused) return;
  const sc0 = scene; sc0.update(dt);
  if (scene !== sc0) return; // the update walked us out of this area
  scene.draw(ctx);
  // a device that cannot keep up at the fine output grid falls back to plain art pixels
  if (!lowQ && q > scale) { slow = (now - last0 > 30) ? slow + 1 : Math.max(0, slow - 2); if (slow > 90) { lowQ = true; measure(); scene.resize(W, H, q); } }
  last0 = now;
}
requestAnimationFrame(frame);

// ----- splash: the family, ray-cast large so the pixels carry more detail
const splash = $('splash');
function bigBear(kind, k) {
  if (kind === 'bear') setBear('level', 'lumber');
  const C = new Creature(kind, Object.assign({}, STYLES[0], { ysc: 0.32, light: [-0.6, -0.8] }));
  C.look = Object.assign({}, C.look, { scale: (C.look.scale || 1) * k, ow: 2 });
  C.w = Math.ceil(60 * k); C.h = Math.ceil(52 * k); C.ax = Math.round(30 * k); C.ay = Math.round(41 * k);
  return C;
}
const fam = [[bigBear('bear', 3), 132, 118, 1, 0], [bigBear('cub0', 3), 62, 124, 15, 0.3], [bigBear('cub1', 3), 204, 125, 5, 0.6]];
const fctx = $('family').getContext('2d');
function drawSplash(now) {
  fctx.clearRect(0, 0, 250, 128);
  fctx.fillStyle = 'rgba(8,20,12,.45)';
  for (const [, x, y, , , ] of fam) for (let j = -4; j <= 4; j++) { const w = (x === 132 ? 56 : 26) * Math.sqrt(1 - (j / 4.5) ** 2); fctx.fillRect(Math.round(x - w), y + j, Math.round(w * 2), 1); }
  for (const [C, x, y, dir, off] of fam) fctx.drawImage(C.sprite(dir, 'idle', Math.floor((now / 1000 * 0.32 + off) * C.frames) % C.frames, (now / 1000 + off * 7) % 4.2 < 0.15), x - C.ax, y - C.ay);
}
// the title: carry on from the last save if there is one, or start again
const newGame = $('newgame');
function titleState() {
  const s = saves.read(), go = splash.querySelector('.go');
  go.textContent = s ? `Tap to continue · ${s.name}` : 'Tap to start';
  newGame.style.display = s ? 'block' : 'none';
  reloadBtn.style.display = 'block';
}
splash.onclick = () => {
  audio.unlock(); audio.titleMusic(false); splash.style.display = 'none'; newGame.style.display = 'none'; reloadBtn.style.display = 'none';
  const s = saves.read();
  if (s && s.area < AREAS.length) { areaIdx = s.area; pendingLoad = s; fromSplash = false; } else { areaIdx = 0; fromSplash = true; try { localStorage.removeItem('bear-fat'); } catch (e) { /* nothing stored */ } }
  show('play');
};
// before the title: one quiet screen with a tree on it. The tap is what lets the title's music start
const begin = $('begin');
{ const g = $('tree').getContext('2d'), n = 36, cx = 18, D = '#163a28', M = '#2c683c', L = '#60a048', H = '#b0d068', T = '#5c3a22', TD = '#3c2416'; let y = 7;
  for (const [h, w0, w1] of [[5, 1, 4], [5, 2, 6], [6, 3, 8], [6, 4, 10]]) { for (let j = 0; j < h; j++) { const hw = Math.round(w0 + (w1 - w0) * j / (h - 1)); for (let x = cx - hw; x <= cx + hw; x++) { let c = M; if (x < cx - hw + Math.max(1, (hw / 3) | 0)) c = L; if (x > cx + hw - Math.max(1, (hw / 2) | 0)) c = D; if (j === h - 1) c = x > cx - hw + 1 ? D : M; g.fillStyle = c; g.fillRect(x, y + j, 1, 1); } if (j === 0) { g.fillStyle = H; g.fillRect(cx - hw, y, 1, 1); } } y += h - 1; }
  g.fillStyle = H; g.fillRect(cx, 6, 1, 1); g.fillRect(cx - 1, 8, 1, 1);
  for (let yy = y; yy < y + 5; yy++) for (let x = cx - 1; x <= cx + 1; x++) { g.fillStyle = x < cx + 1 ? T : TD; g.fillRect(x, yy, 1, 1); } }
begin.onclick = e => { e.stopPropagation(); begin.style.display = 'none'; audio.unlock(); audio.titleMusic(true); };
const reloadBtn = $('reload');
// Fetch every file again past the cache, then reload: for when a new build will not show up.
reloadBtn.onclick = async e => {
  e.stopPropagation(); reloadBtn.textContent = 'Reloading...';
  const urls = new Set([location.href.split('#')[0]]);
  for (const r of performance.getEntriesByType('resource')) if (r.name.startsWith(location.origin)) urls.add(r.name);
  try { await Promise.race([Promise.all([...urls].map(u => fetch(u, { cache: 'reload' }).catch(() => 0))), new Promise(r => setTimeout(r, 6000))]); } catch (err) { /* fine */ }
  location.reload();
};
newGame.onclick = e => { e.stopPropagation(); saves.clear(); try { localStorage.removeItem('bear-tips'); localStorage.removeItem('bear-fat'); localStorage.removeItem('bear-story1'); localStorage.removeItem('bear-deeds'); } catch (err) { /* fine */ } titleState(); };
titleState();
const pauseBtn = $('pause'), pausedEl = $('paused');
function setPaused(p) { paused = p; pausedEl.style.display = p ? 'block' : 'none'; audio.pause(p); if (!p) last = performance.now(); }
pauseBtn.onclick = e => { e.stopPropagation(); if (scene) setPaused(true); };
pausedEl.onclick = e => { e.stopPropagation(); setPaused(false); };
addEventListener('keydown', e => { if (e.key === 'p' && scene) setPaused(!paused); });
const mute = $('mute');
const muteLabel = () => { mute.textContent = audio.isMuted() ? 'sound off' : 'sound on'; };
mute.onclick = () => { audio.unlock(); audio.setMuted(!audio.isMuted()); muteLabel(); };
muteLabel();

const h0 = STYLES.findIndex(s => '#' + s.id === location.hash);
if (h0 >= 0) { splash.style.display = 'none'; show(h0); }
else if (location.hash === '#ending') { splash.style.display = 'none'; $('begin').style.display = 'none'; watchEnding(); }
else if (/^#play[1-7]?$/.test(location.hash)) { splash.style.display = 'none'; $('begin').style.display = 'none'; areaIdx = Math.max(0, (+location.hash.slice(5) || 1) - 1); show('play'); }
window.__bear = { get scene() { return scene; } };
