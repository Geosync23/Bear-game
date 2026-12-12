import { STYLES } from './styles.js';
import { World } from './world.js';
import { BODIES, WALKS, setBear, Creature } from './creatures.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), cv2 = $('view'), cv3 = $('view3d'), ctx = cv2.getContext('2d');
const menu = $('menu'), hud = $('hud'), load = $('load'), hint = $('hint');
let scene = null, cur = -1, W = 0, H = 0, scale = 1, last = 0, token = 0;

function measure() {
  const w = innerWidth, h = innerHeight;
  scale = Math.max(2, Math.round(Math.sqrt(w * h) / 330));
  W = Math.ceil(w / scale); H = Math.ceil(h / scale);
  for (const c of [cv2, cv3]) { c.style.width = W * scale + 'px'; c.style.height = H * scale + 'px'; }
  cv2.width = W; cv2.height = H;
  ctx.imageSmoothingEnabled = false;
}

// ----- bear picker: body builds (rows) x walk cycles (columns)
let bodyId = BODIES[0].id, walkId = WALKS[0].id;
try { bodyId = localStorage.getItem('bear-body') || bodyId; walkId = localStorage.getItem('bear-walk') || walkId; } catch (e) { /* storage is optional */ }
const bearBtn = $('bearbtn'), walkBtn = $('walkbtn'), cells = [], previews = [];
function pickBear(body, walk) {
  const B = setBear(body, walk); [bodyId, walkId] = B.id.split('/');
  try { localStorage.setItem('bear-body', bodyId); localStorage.setItem('bear-walk', walkId); } catch (e) { /* storage is optional */ }
  cells.forEach(c => c.setAttribute('aria-pressed', c.dataset.id === B.id));
  bearBtn.textContent = 'Body ' + BODIES.find(b => b.id === bodyId).name + ' ▸';
  walkBtn.textContent = 'Walk ' + WALKS.find(w => w.id === walkId).name + ' ▸';
  if (scene) scene.setBear();
}
const mx = $('bears');
mx.insertAdjacentHTML('beforeend', WALKS.map(w => `<div class="col"><b>${w.name}</b><span>${w.blurb}</span></div>`).join(''));
BODIES.forEach(bo => {
  mx.insertAdjacentHTML('beforeend', `<div class="row"><b>${bo.name}</b> <span>${bo.blurb}</span></div>`);
  WALKS.forEach(wa => {
    const b = document.createElement('button');
    b.className = 'bear'; b.dataset.id = bo.id + '/' + wa.id; b.setAttribute('aria-label', bo.name + ', ' + wa.name);
    const c = document.createElement('canvas'); c.width = 56; c.height = 40;
    setBear(bo.id, wa.id);
    previews.push({ C: new Creature('bear', STYLES[0]), x: c.getContext('2d'), ph: 0 });
    b.appendChild(c);
    b.onclick = () => pickBear(bo.id, wa.id);
    mx.appendChild(b); cells.push(b);
  });
});
// every cell walks with its own gait: mostly side-on so the back line shows, then a turn
const TURN = [0, 0, 0, 2, 4, 6, 8, 8, 8, 10, 12, 14];
function drawPreviews(dt, now) {
  const dir = TURN[Math.floor(now / 1000) % TURN.length];
  for (const p of previews) {
    const g = p.C.gait;
    p.ph = (p.ph + dt * 36 * g.speed / g.stride) % 1;
    p.x.clearRect(0, 0, 56, 40);
    p.x.drawImage(p.C.sprite(dir, 'walk', (p.ph * p.C.frames) | 0), -2, -8);
  }
}
pickBear(bodyId, walkId);
const next = (list, id) => list[(list.findIndex(v => v.id === id) + 1) % list.length].id;
bearBtn.onclick = () => pickBear(next(BODIES, bodyId), walkId);
walkBtn.onclick = () => pickBear(bodyId, next(WALKS, walkId));

STYLES.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'card';
  b.innerHTML = `<div class="sw">${s.swatch.map(c => `<i style="background:${c}"></i>`).join('')}</div><b>${i + 1}. ${s.name}</b><span>${s.blurb}</span><small>${s.mode === '3d' ? 'true 3D + pixel filter' : s.mode === 'side' ? '2D side-on parallax' : '2D isometric-style'}</small>`;
  b.onclick = () => show(i);
  $('grid').appendChild(b);
});

async function show(i) {
  const my = ++token;
  i = (i + STYLES.length) % STYLES.length;
  const S = STYLES[i];
  if (scene && scene.dispose) scene.dispose();
  scene = null; cur = i;
  menu.style.display = 'none'; hud.style.display = 'flex'; load.style.display = 'flex'; bearBtn.style.display = walkBtn.style.display = 'block';
  load.textContent = 'Growing a forest…';
  $('name').textContent = S.name;
  try { history.replaceState(null, '', '#' + S.id); } catch (e) { /* hash is a convenience only */ }
  await new Promise(r => setTimeout(r, 40));
  if (my !== token) return;
  measure();
  try {
    let sc;
    if (S.mode === '3d') { const m = await import('./scene3d.js'); sc = new m.Scene3D(cv3, W, H); }
    else sc = new World(S, W, H);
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
  if (scene && scene.dispose) scene.dispose();
  scene = null; cur = -1;
  menu.style.display = 'block'; hud.style.display = 'none'; load.style.display = 'none'; bearBtn.style.display = walkBtn.style.display = 'none';
  cv2.style.display = cv3.style.display = 'none';
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
}
$('back').onclick = home;
$('prev').onclick = () => show(cur - 1);
$('next').onclick = () => show(cur + 1);

const pt = e => [e.clientX / scale, e.clientY / scale];
stage.addEventListener('pointerdown', e => { if (!scene) return; stage.setPointerCapture(e.pointerId); const [x, y] = pt(e); scene.pointer(x, y, true); hint.style.opacity = 0; });
stage.addEventListener('pointermove', e => { if (!scene) return; const [x, y] = pt(e); scene.pointer(x, y); });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (!scene) return; const [x, y] = pt(e); scene.pointer(x, y, false); });
stage.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (cur < 0) return; if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'Escape') home(); });

let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!scene) return; measure(); scene.resize(W, H); }, 120); });

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (!scene) { if (cur < 0) drawPreviews(dt, now); return; }
  scene.update(dt);
  scene.draw(ctx);
}
requestAnimationFrame(frame);

const h0 = STYLES.findIndex(s => '#' + s.id === location.hash);
if (h0 >= 0) show(h0);
window.__bear = { get scene() { return scene; } };
