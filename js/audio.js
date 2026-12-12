// Sound. The music and the small noises are synthesized. The forest itself is recorded: a real
// stream that gets louder as you near it, birdsong by day, crickets by night, wind (audio/CREDITS.md).
// Music is rare on purpose; the forest is the soundtrack.
let AC = null, master = null, wet = null, noiseBuf = null, muted = false;
try { muted = localStorage.getItem('bear-mute') === '1'; } catch (e) { /* no storage: sound stays on */ }

export function unlock() { // call from a tap: browsers only let sound start inside one
  try {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      AC = new C();
      master = AC.createGain(); master.gain.value = muted ? 0 : 0.9;
      const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
      // a little room: two feedback delays
      wet = AC.createGain(); wet.gain.value = 0.26;
      for (const [t, fb] of [[0.19, 0.42], [0.31, 0.36]]) {
        const d = AC.createDelay(1), g = AC.createGain(), lp = AC.createBiquadFilter();
        d.delayTime.value = t; g.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 2200;
        wet.connect(d); d.connect(lp); lp.connect(g); g.connect(d); lp.connect(master);
      }
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { AC = null; }
  return AC;
}
export function setMuted(m) { muted = m; try { localStorage.setItem('bear-mute', m ? '1' : '0'); } catch (e) { /* fine */ } if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, AC.currentTime, 0.05); }
export const isMuted = () => muted;

const hz = n => 440 * 2 ** ((n - 69) / 12);
const out = (node, send = 0.5) => { node.connect(master); if (send) { const s = AC.createGain(); s.gain.value = send; node.connect(s); s.connect(wet); } };

function piano(n, when, vol = 0.2, len = 2.6) {
  const g = AC.createGain(), lp = AC.createBiquadFilter(), f = hz(n);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(5200, f * 6), when); lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 1.6), when + len * 0.7);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.35, when + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  for (const [m, a, type] of [[1, 1, 'triangle'], [2, 0.32, 'sine'], [3, 0.12, 'sine'], [1.003, 0.5, 'sine']]) {
    const o = AC.createOscillator(), og = AC.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(when); o.stop(when + len + 0.1);
  }
  lp.connect(g); out(g, 0.7);
}
function pad(notes, when, len, vol = 0.05) {
  const g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4;
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + len * 0.35); g.gain.setValueAtTime(vol, when + len * 0.6); g.gain.linearRampToValueAtTime(0.0001, when + len);
  for (const n of notes) for (const det of [-5, 4]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; o.connect(lp); o.start(when); o.stop(when + len + 0.1); }
  lp.connect(g); out(g, 0.8);
}
function bell(n, when, vol = 0.08, len = 5) { // a soft glassy note for the night
  const g = AC.createGain(), f = hz(n);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  for (const [m, a] of [[1, 1], [2.76, 0.18], [5.4, 0.05]]) { const o = AC.createOscillator(), og = AC.createGain(); o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(when); o.stop(when + len + 0.1); }
  out(g, 0.9);
}
function noise(when, len, type, f0, f1, vol, q = 1, send = 0.3) {
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, when); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + len);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + Math.min(0.02, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  s.connect(fl); fl.connect(g); out(g, send); s.start(when, Math.random() * 1.5); s.stop(when + len + 0.05);
}
function tone(when, len, f0, f1, vol, type = 'sine', send = 0.3) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + len);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + Math.min(0.015, len * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  o.connect(g); out(g, send); o.start(when); o.stop(when + len + 0.05);
}

// ----- small sounds. v = volume after distance, t = now
const SFX = {
  splash: (t, v) => { noise(t, 0.5, 'bandpass', 2600, 500, 0.5 * v, 0.7); noise(t + 0.04, 0.9, 'highpass', 3800, 1500, 0.14 * v, 0.5); tone(t, 0.16, 190, 70, 0.3 * v); },
  plop: (t, v) => { tone(t, 0.14, 520, 150, 0.3 * v); noise(t, 0.2, 'bandpass', 1900, 700, 0.2 * v, 1.2); },
  shake: (t, v) => { for (let i = 0; i < 6; i++) noise(t + i * 0.06, 0.09, 'highpass', 3000, 5200, 0.14 * v, 0.6); },
  huff: (t, v) => { noise(t, 0.4, 'lowpass', 520, 170, 0.6 * v, 0.8); tone(t, 0.38, 104, 72, 0.34 * v, 'triangle'); },
  yawn: (t, v) => { tone(t, 0.9, 150, 96, 0.16 * v, 'triangle'); noise(t, 0.9, 'bandpass', 620, 380, 0.14 * v, 2); },
  squeak: (t, v) => { tone(t, 0.11, 820, 1250, 0.2 * v); tone(t + 0.13, 0.15, 1050, 760, 0.16 * v); },
  sneeze: (t, v) => { noise(t, 0.14, 'highpass', 2200, 4200, 0.3 * v, 0.6); tone(t, 0.1, 880, 1300, 0.1 * v); },
  thump: (t, v) => { tone(t, 0.2, 120, 46, 0.5 * v); noise(t, 0.12, 'lowpass', 400, 120, 0.3 * v); },
  chirp: (t, v) => { const f = 2300 + Math.random() * 1700, n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) tone(t + i * 0.085, 0.06, f * (0.9 + Math.random() * 0.3), f * (1.15 + Math.random() * 0.4), 0.055 * v, 'sine', 0.6); },
  quack: (t, v) => { for (let i = 0; i < 2; i++) { const o = t + i * 0.17; tone(o, 0.12, 470, 320, 0.12 * v, 'sawtooth'); noise(o, 0.11, 'bandpass', 1300, 900, 0.14 * v, 4); } },
  peep: (t, v) => tone(t, 0.07, 2700, 3400, 0.08 * v),
  frog: (t, v) => { for (let i = 0; i < 3; i++) tone(t + i * 0.07, 0.06, 170, 135, 0.18 * v, 'square'); },
  dig: (t, v) => { noise(t, 0.22, 'lowpass', 900, 260, 0.42 * v, 0.7); noise(t + 0.12, 0.2, 'bandpass', 1500, 600, 0.14 * v, 0.8); },
  munch: (t, v) => { for (let i = 0; i < 2; i++) noise(t + i * 0.15, 0.08, 'bandpass', 1100, 650, 0.26 * v, 2.5); },
  rustle: (t, v) => noise(t, 0.34, 'highpass', 2600, 4600, 0.13 * v, 0.5),
  bubble: (t, v) => tone(t, 0.07, 620, 940, 0.08 * v),
  heart: (t, v) => { piano(81, t, 0.07 * v, 1.2); piano(85, t + 0.11, 0.06 * v, 1.4); },
  bleat: (t, v) => { tone(t, 0.3, 620, 470, 0.14 * v, 'sawtooth'); noise(t, 0.28, 'bandpass', 1500, 1100, 0.1 * v, 5); },
  grumble: (t, v) => { tone(t, 0.34, 92, 70, 0.26 * v, 'sawtooth'); noise(t, 0.3, 'lowpass', 300, 160, 0.2 * v); },
  chitter: (t, v) => { for (let i = 0; i < 4; i++) tone(t + i * 0.055, 0.04, 1500 + (i % 2) * 380, 1250, 0.07 * v, 'square'); },
  slap: (t, v) => { noise(t, 0.09, 'lowpass', 1400, 300, 0.5 * v, 0.8); tone(t, 0.1, 160, 70, 0.3 * v); },
  buzz: (t, v) => { tone(t, 0.5, 210, 190, 0.07 * v, 'sawtooth'); tone(t, 0.5, 224, 200, 0.06 * v, 'square'); },
  groan: (t, v) => { tone(t, 0.7, 70, 52, 0.3 * v, 'sawtooth'); noise(t, 0.6, 'lowpass', 260, 120, 0.25 * v); },
  hoot: (t, v) => { for (const [o, d] of [[0, 0.32], [0.42, 0.16], [0.62, 0.5]]) tone(t + o, d, 330, 300, 0.16 * v, 'sine', 0.8); },
  hiss: (t, v) => noise(t, 0.55, 'bandpass', 5200, 3600, 0.12 * v, 1.4, 0.5),
  nightjar: (t, v) => { for (let i = 0; i < 16; i++) tone(t + i * 0.045, 0.03, 1350 + (i % 2) * 90, 1300, 0.035 * v, 'triangle', 0.7); },
  chime: (t, v) => { for (const [o, f] of [[0, 1480], [0.09, 1976], [0.2, 2217]]) tone(t + o, 0.9, f, f, 0.05 * v, 'sine', 0.9); },
  step: (t, v) => noise(t, 0.06, 'lowpass', 520, 200, 0.1 * v),
};

// ----- the family's theme: four notes, in D
const THEME = [66, 69, 64, 62]; // F#  A  E  D
const CUES = {
  // title of the tale: the theme, once, alone
  winter(t) { pad([38, 45], t, 16, 0.045); piano(66, t + 2.5, 0.14, 4); piano(69, t + 5.2, 0.12, 4); pad([36, 43, 52], t + 13, 14, 0.04); piano(64, t + 14, 0.13, 4); piano(57, t + 17.5, 0.1, 5); },
  thaw(t) { pad([38, 45, 54], t, 9, 0.05); THEME.forEach((n, i) => piano(n, t + 0.6 + i * 1.15, 0.16, 3.4)); piano(50, t + 0.6, 0.1, 5); },
  emerge(t) { pad([43, 50, 59], t, 9, 0.055); pad([45, 52, 61], t + 8, 9, 0.055); pad([38, 45, 54, 57], t + 16, 12, 0.06);
    [[74, 0.5], [78, 1.3], [81, 2.1], [76, 3.4], [74, 4.6], [73, 8.4], [76, 9.2], [81, 10], [78, 11.4], [76, 12.6], [66, 16.4], [69, 17.4], [64, 18.5], [62, 19.9], [74, 21.6]].forEach(([n, o]) => piano(n, t + o, 0.15, 3.2));
    [[43, 0], [45, 8], [38, 16]].forEach(([n, o]) => piano(n, t + o, 0.13, 6)); },
  beds(t) { tone(t, 9, 73.4, 73.4, 0.07, 'sine', 0.8); piano(81, t + 2.2, 0.07, 6); piano(78, t + 5.4, 0.05, 6); },
  begin(t) { pad([38, 45, 54], t, 8, 0.04); THEME.forEach((n, i) => piano(n + 12, t + 0.3 + i * 0.9, 0.11, 3)); piano(50, t + 4.2, 0.12, 5); },
  night(t) { pad([38, 45, 50], t, 18, 0.04); [[66, 1], [69, 3.2], [64, 5.4], [62, 8], [57, 11], [62, 14]].forEach(([n, o]) => piano(n, t + o, 0.1, 5)); },
  // arriving in the old forest: the theme opened out, warm
  arrive(t) { pad([38, 45, 54, 57], t, 10, 0.055); pad([43, 50, 59, 62], t + 9, 10, 0.055); pad([45, 52, 57, 61], t + 18, 9, 0.05); pad([38, 45, 54, 62], t + 26, 12, 0.055);
    [[66, 0.6], [69, 1.7], [74, 2.8], [73, 4.4], [71, 5.5], [69, 6.6], [71, 9.4], [74, 10.5], [78, 11.6], [76, 13.4], [74, 14.6], [73, 18.4], [76, 19.5], [81, 20.6], [78, 22.4], [66, 26.4], [69, 27.5], [64, 28.7], [62, 30.2]].forEach(([n, o]) => piano(n, t + o, 0.14, 3.4));
    [[38, 0], [43, 9], [45, 18], [38, 26]].forEach(([n, o]) => piano(n, t + o, 0.12, 7)); },
  // the night climb: the same four notes, turned minor, far apart
  moonrise(t) { pad([35, 47, 54, 59], t, 14, 0.05); pad([31, 43, 50, 59], t + 13, 14, 0.05); pad([28, 40, 47, 55], t + 26, 14, 0.045);
    [[78, 1.5], [81, 4.5], [76, 7.6], [74, 10.8], [83, 14.5], [81, 17.8], [78, 21.4], [86, 27], [83, 30.5], [78, 34]].forEach(([n, o]) => bell(n, t + o, 0.07, 6));
    [[35, 0], [31, 13], [28, 26]].forEach(([n, o]) => piano(n, t + o, 0.1, 9)); },
  nod(t) { piano(74, t, 0.06, 2); piano(78, t + 0.16, 0.05, 2.4); },
};

// A little music now and then while you walk: never a loop, a phrase and then the forest again.
const SCORES = {
  'old-forest': { chords: [[38, 45, 54, 57], [43, 50, 59, 62], [35, 47, 54, 59], [45, 52, 57, 61], [40, 47, 55, 59]], scale: [62, 64, 66, 69, 71, 74, 76, 78, 81], voice: 'piano', step: 1.15, gap: [45, 80] },
  'night-climb': { chords: [[35, 47, 54, 59], [31, 43, 50, 59], [28, 40, 47, 55], [30, 42, 49, 57]], scale: [66, 69, 71, 74, 76, 78, 81, 83, 86], voice: 'bell', step: 2.3, gap: [40, 70] },
};
function phrase(sc) {
  const t = AC.currentTime + 0.1, n = 2 + ((Math.random() * 2) | 0); let at = 0, i = (Math.random() * sc.scale.length) | 0;
  for (let c = 0; c < n; c++) {
    const ch = sc.chords[(Math.random() * sc.chords.length) | 0], len = sc.step * (5 + ((Math.random() * 3) | 0));
    pad(ch, t + at, len + 3, 0.045); piano(ch[0], t + at, 0.09, len);
    for (let k = 0, u = 0.5; u < len - 1; k++) {
      i = Math.max(0, Math.min(sc.scale.length - 1, i + ((Math.random() * 5) | 0) - 2));
      if (Math.random() < 0.82) (sc.voice === 'bell' ? bell : piano)(sc.scale[i], t + at + u, sc.voice === 'bell' ? 0.06 : 0.11, sc.voice === 'bell' ? 6 : 3.2);
      u += sc.step * (Math.random() < 0.3 ? 2 : 1);
    }
    at += len;
  }
  if (Math.random() < 0.4) THEME.forEach((nn, k) => (sc.voice === 'bell' ? bell : piano)(nn + (sc.voice === 'bell' ? 12 : 0), t + at + k * sc.step, 0.09, 4)); // the family's four notes, sometimes
  return at + 6;
}

export function install(G) {
  const w = G.world, b = w.bear, ysc = w.ysc, streams = w.S.world.streams || [];
  const st = { on: false, g: {}, src: [], tick: 0, night: false, stepPh: 0, mus: 38 };
  const score = SCORES[w.S.area], DARK = !!w.S.night;
  const ready = () => AC && AC.state === 'running';
  G.sfx = (name, o) => {
    if (!ready() || muted || !SFX[name]) return;
    let v = (o && o.vol) || 1;
    if (o && o.x !== undefined) { const d = Math.hypot(o.x - b.x, (o.y - b.y) / ysc); if (d > 260) return; v *= 1 - d / 280; }
    SFX[name](AC.currentTime + 0.005, v);
  };
  G.music = name => { if (ready() && CUES[name]) CUES[name](AC.currentTime + 0.05); };
  G.audio = { unlock, setMuted, isMuted, quiet: 0 }; // quiet > 0 hushes the forest (cutscenes)
  // recorded loops, fetched once sound is allowed; each sits behind its own gain
  const startLoops = () => {
    st.on = true;
    for (const name of ['stream', 'birds', 'wind', 'night']) {
      const g = st.g[name] = AC.createGain(); g.gain.value = 0; g.connect(master);
      fetch(`audio/${name}.mp3`).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).then(buf => {
        const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0.06; src.loopEnd = buf.duration - 0.06;
        src.connect(g); src.start(0, Math.random() * buf.duration * 0.5); st.src.push(src);
      }).catch(() => { /* a missing recording is just silence */ });
    }
  };
  const streamDist = () => {
    let m = 1e9;
    for (const l of streams) for (let i = 0; i < l.length - 1; i++) {
      const a = l[i], c = l[i + 1], px = b.x - a[0], py = (b.y - a[1]) / ysc, vx = c[0] - a[0], vy = (c[1] - a[1]) / ysc;
      const u = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy))), d = Math.hypot(px - vx * u, py - vy * u);
      if (d < m) m = d;
    }
    return m;
  };
  w.ext.push({
    dispose() { for (const src of st.src) { try { src.stop(); } catch (e) { /* already stopped */ } } st.src.length = 0; for (const k in st.g) st.g[k].disconnect(); },
    update(dt) {
      if (!ready()) return;
      if (!st.on) startLoops();
      st.tick -= dt;
      const hush = G.audio.quiet > 0 ? 0 : 1, night = G.day && G.day.phase === 'night', late = G.day ? G.day.t : 0;
      if (st.tick <= 0) {
        st.tick = 0.25;
        const d = streamDist(), near = Math.max(0, 1 - d / 300) ** 2, dusk = DARK ? 1 : Math.max(0, Math.min(1, (late - 0.8) / 0.14)), now = AC.currentTime;
        st.g.stream.gain.setTargetAtTime((0.015 + 0.3 * near) * hush, now, 0.4);
        st.g.birds.gain.setTargetAtTime(0.2 * (1 - dusk) * hush, now, 0.8);
        st.g.night.gain.setTargetAtTime(0.16 * dusk * hush, now, 0.8);
        st.g.wind.gain.setTargetAtTime((0.05 + 0.05 * w.gust(b.x, b.y, w.t)) * (hush ? 1 : 2.4), now, 0.6);
        G.audio.streamDist = d;
      }
      if (score && hush && !night && !G.intro) { st.mus -= dt; if (st.mus <= 0) st.mus = phrase(score) + score.gap[0] + Math.random() * (score.gap[1] - score.gap[0]); }
      if (night && !st.night) { st.night = true; setTimeout(() => G.music('night'), 3500); } else if (!night) st.night = false;
      if (b.moving && hush) { const p = b.ph % 0.5; if (p < st.stepPh) SFX[b.wet ? 'plop' : 'step'](AC.currentTime, b.wet ? 0.28 : 0.6); st.stepPh = p; }
    },
  });
}
