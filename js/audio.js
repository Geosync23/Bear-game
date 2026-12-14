// Sound. The music and the small noises are synthesized. The forest itself is recorded: a real
// stream that gets louder as you near it, birdsong by day, crickets by night, wind (audio/CREDITS.md).
// Music is rare on purpose; the forest is the soundtrack.
let AC = null, master = null, wet = null, noiseBuf = null, muted = false;
try { muted = localStorage.getItem('bear-mute') === '1'; } catch (e) { /* no storage: sound stays on */ }

function setup() { // the graph every sound goes through: master, a compressor, and a little room
  master = AC.createGain(); master.gain.value = muted ? 0 : 0.9;
  const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
  wet = AC.createGain(); wet.gain.value = 0.26;
  for (const [t, fb] of [[0.19, 0.42], [0.31, 0.36]]) {
    const d = AC.createDelay(1), g = AC.createGain(), lp = AC.createBiquadFilter();
    d.delayTime.value = t; g.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 2200;
    wet.connect(d); d.connect(lp); lp.connect(g); g.connect(d); lp.connect(master);
  }
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
}
export function pause(p) { try { if (AC) { if (p) AC.suspend(); else AC.resume(); } } catch (e) { /* fine */ } }
export function unlock() { // call from a tap: browsers only let sound start inside one
  try {
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); setup(); }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { AC = null; }
  return AC;
}
// render one track to a buffer without playing it (for making recordings of the score)
export async function renderTrack(id, seconds) {
  const live = [AC, master, wet, noiseBuf, mus, muted];
  try {
    AC = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100); muted = false; mus = null; setup();
    if (id.startsWith('cue:')) CUES[id.slice(4)](0.1); else playSong(SONGS[id]);
    return await AC.startRendering();
  } finally { [AC, master, wet, noiseBuf, mus, muted] = live; }
}
export function setMuted(m) { muted = m; try { localStorage.setItem('bear-mute', m ? '1' : '0'); } catch (e) { /* fine */ } if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, AC.currentTime, 0.05); }
export const isMuted = () => muted;

const hz = n => 440 * 2 ** ((n - 69) / 12);
// music has its own bus, so a scene can fall silent in the middle of a phrase
let mus = null;
const bus = () => { if (!mus) { mus = AC.createGain(); mus.gain.value = 1; mus.connect(master); const s2 = AC.createGain(); s2.gain.value = 0.75; mus.connect(s2); s2.connect(wet); } return mus; };
export function hushMusic(fade = 1.6) { if (!AC || !mus) return; const old = mus, t = AC.currentTime; old.gain.setValueAtTime(old.gain.value, t); old.gain.linearRampToValueAtTime(0, t + fade); mus = null; }
const outM = node => node.connect(bus());
const out = (node, send = 0.5) => { node.connect(master); if (send) { const s = AC.createGain(); s.gain.value = send; node.connect(s); s.connect(wet); } };

function piano(n, when, vol = 0.2, len = 2.6) {
  const g = AC.createGain(), lp = AC.createBiquadFilter(), f = hz(n);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(5200, f * 6), when); lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 1.6), when + len * 0.7);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.35, when + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  for (const [m, a, type] of [[1, 1, 'triangle'], [2, 0.32, 'sine'], [3, 0.12, 'sine'], [1.003, 0.5, 'sine']]) {
    const o = AC.createOscillator(), og = AC.createGain(); o.type = type; o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(lp); o.start(when); o.stop(when + len + 0.1);
  }
  lp.connect(g); outM(g);
}
function pad(notes, when, len, vol = 0.05) {
  const g = AC.createGain(), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4;
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + len * 0.35); g.gain.setValueAtTime(vol, when + len * 0.6); g.gain.linearRampToValueAtTime(0.0001, when + len);
  for (const n of notes) for (const det of [-5, 4]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; o.connect(lp); o.start(when); o.stop(when + len + 0.1); }
  lp.connect(g); outM(g);
}
function bell(n, when, vol = 0.08, len = 5) { // a soft glassy note for the night
  const g = AC.createGain(), f = hz(n);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  for (const [m, a] of [[1, 1], [2.76, 0.18], [5.4, 0.05]]) { const o = AC.createOscillator(), og = AC.createGain(); o.frequency.value = f * m; og.gain.value = a; o.connect(og); og.connect(g); o.start(when); o.stop(when + len + 0.1); }
  outM(g);
}
function noise(when, len, type, f0, f1, vol, q = 1, send = 0.3) {
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, when); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), when + len);
  g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + Math.min(0.02, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  s.connect(fl); fl.connect(g); out(g, send); s.start(when, Math.random() * 1.5); s.stop(when + len + 0.05);
}
function croak(t, v, n) { const f = 440 * Math.pow(2, (n - 69 - 12) / 12); tone(t, 0.07, f * 0.96, f, 0.2 * v, 'triangle'); tone(t + 0.08, 0.5, f, f * 0.99, 0.2 * v, 'triangle', 0.5); tone(t + 0.08, 0.4, f * 2, f * 2, 0.04 * v, 'sine', 0.5); }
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
  croak0: (t, v) => croak(t, v, 66), croak1: (t, v) => croak(t, v, 69), croak2: (t, v) => croak(t, v, 64), croak3: (t, v) => croak(t, v, 62), // the frogs at the lake: the family's four notes
  tok: (t, v) => { for (let i = 0; i < 7; i++) tone(t + i * 0.055, 0.035, 1250 - i * 20, 620, 0.13 * v, 'square', 0.45); }, // a woodpecker at work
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
  // the mother's call: a low two-part moan that rises and falls, with breath in it
  call: (t, v) => {
    for (const [f0, f1, f2, d, type, g] of [[118, 168, 104, 0.85, 'sawtooth', 0.2], [121, 172, 106, 0.85, 'sawtooth', 0.14], [236, 330, 208, 0.7, 'triangle', 0.07]]) {
      const o = AC.createOscillator(), gn = AC.createGain(), lp = AC.createBiquadFilter(); o.type = type; lp.type = 'lowpass'; lp.frequency.value = 720; lp.Q.value = 2.2;
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + d * 0.35); o.frequency.exponentialRampToValueAtTime(f2, t + d);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(g * v, t + 0.09); gn.gain.setValueAtTime(g * v, t + d * 0.6); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(lp); lp.connect(gn); out(gn, 0.5); o.start(t); o.stop(t + d + 0.05);
    }
    noise(t, 0.8, 'bandpass', 520, 380, 0.16 * v, 1.6);
  },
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
  // the elk: one low string, and the family's four notes so far apart they are almost not a tune
  elk(t) { pad([35, 47], t, 12, 0.05); pad([31, 43, 50], t + 10, 9, 0.05); pad([38, 45, 54, 57], t + 18, 16, 0.055); piano(66, t + 1, 0.1, 6); piano(69, t + 5.5, 0.1, 6); piano(64, t + 11, 0.1, 8); piano(62, t + 19, 0.11, 10); piano(50, t + 19, 0.08, 10); piano(74, t + 26, 0.06, 8); },
  ending(t) { const len = playSong(SONGS.ending); const t2 = AC.currentTime + len + 1.5; [[66, 0], [69, 2.4], [64, 5], [62, 8.4]].forEach(([n, o]) => piano(n, t2 + o, 0.1, 7)); piano(50, t2 + 8.4, 0.07, 9); },
  nod(t) { piano(74, t, 0.06, 2); piano(78, t + 0.16, 0.05, 2.4); },
};

// Each area has its own song, in the manner of the opening: felt piano over a soft string pad,
// built round the family's four notes. A song plays through once, then the forest has the air again.
const SONGS = {
  // ----- three candidates for the title screen: light, but not so bright that the opening's winter lands as a jolt
  // A. "Morning Paws": a lilting six-eight in D, the family's notes at a skip
  'title-a': { beat: 0.4, voice: 'piano', len: 58, twice: true,
    chords: [[0, 6, [38, 45, 54, 57]], [6, 6, [35, 47, 54, 59]], [12, 6, [43, 50, 55, 59]], [18, 6, [45, 52, 57, 61]], [24, 6, [38, 45, 54, 57]], [30, 6, [42, 49, 54, 57]], [36, 6, [43, 50, 55, 59]], [42, 6, [45, 52, 55, 62]], [48, 10, [38, 45, 54, 57]]],
    mel: [[0, 66], [2, 69], [3, 74], [5, 73], [6, 71], [8, 66], [9, 71], [11, 74], [12, 79], [14, 78], [15, 74], [17, 71], [18, 73], [20, 69], [21, 64], [23, 69], [24, 66], [26, 69], [27, 74], [29, 78], [30, 81], [32, 78], [33, 73], [35, 69], [36, 71], [38, 74], [39, 79], [41, 76], [42, 74], [44, 69], [45, 64], [47, 62], [48, 66], [50, 69], [51, 74]] },
  // B. "Small Steps": a music box in G, slower, with open ninths: the thoughtful one
  'title-b': { beat: 0.75, voice: 'bell', len: 66,
    chords: [[0, 8, [43, 50, 57, 59]], [8, 8, [40, 47, 55, 62]], [16, 8, [36, 48, 55, 59]], [24, 8, [38, 45, 54, 57]], [32, 8, [43, 50, 57, 59]], [40, 8, [40, 47, 55, 62]], [48, 8, [36, 48, 55, 59]], [56, 10, [43, 50, 55, 62]]],
    mel: [[0, 74], [2, 71], [4, 79], [6, 78], [8, 76], [10, 71], [12, 74], [14, 67], [16, 72], [18, 71], [20, 76], [22, 79], [24, 78], [26, 74], [28, 69], [32, 74], [34, 71], [36, 83], [38, 81], [40, 79], [42, 76], [44, 71], [46, 74], [48, 76], [50, 72], [52, 79], [54, 76], [56, 74], [58, 71], [60, 69], [62, 67]] },
  // C. "Up the Stream": a walking tune in D with a flattened seventh, so it smiles and looks back at once
  'title-c': { beat: 0.5, voice: 'piano', len: 70, twice: true,
    chords: [[0, 4, [38, 45, 54, 57]], [4, 4, [36, 48, 52, 55]], [8, 4, [43, 50, 55, 59]], [12, 4, [38, 45, 54, 57]], [16, 4, [38, 45, 54, 57]], [20, 4, [36, 48, 52, 55]], [24, 4, [43, 50, 55, 59]], [28, 4, [45, 52, 57, 61]], [32, 4, [35, 47, 54, 59]], [36, 4, [43, 50, 55, 59]], [40, 4, [42, 50, 57, 62]], [44, 4, [45, 52, 57, 61]], [48, 4, [38, 45, 54, 57]], [52, 4, [36, 48, 52, 55]], [56, 4, [43, 50, 55, 59]], [60, 10, [38, 45, 54, 57]]],
    mel: [[0, 62], [1, 66], [2, 69], [3, 66], [4, 67], [5, 64], [6, 72], [7, 67], [8, 71], [9, 67], [10, 74], [11, 71], [12, 69], [14, 66], [16, 74], [17, 69], [18, 78], [19, 74], [20, 76], [21, 72], [22, 79], [23, 76], [24, 74], [25, 71], [26, 79], [27, 74], [28, 73], [30, 69], [32, 71], [33, 74], [34, 78], [35, 74], [36, 79], [37, 74], [38, 71], [39, 67], [40, 69], [41, 74], [42, 78], [43, 81], [44, 76], [46, 73], [48, 74], [49, 69], [50, 66], [51, 69], [52, 67], [53, 64], [54, 60], [55, 64], [56, 67], [57, 71], [58, 74], [59, 71], [60, 66], [62, 69], [64, 74]] },
  // the meadow: a slow waltz in D, bright
  'den-meadow': { beat: 0.62, voice: 'piano', len: 58, twice: true,
    chords: [[0, 6, [38, 45, 54, 57]], [6, 6, [35, 47, 54, 59]], [12, 6, [43, 50, 55, 59]], [18, 6, [45, 52, 57, 61]], [24, 6, [38, 45, 54, 57]], [30, 6, [42, 49, 54, 57]], [36, 6, [43, 50, 55, 59]], [42, 6, [45, 52, 55, 61]], [48, 10, [38, 45, 54, 57]]],
    mel: [[0, 66], [2, 69], [4, 74], [6, 73], [8, 71], [10, 66], [12, 67], [14, 71], [16, 74], [18, 73], [20, 69], [22, 64], [24, 66], [26, 69], [28, 78], [30, 76], [32, 73], [34, 69], [36, 71], [38, 67], [40, 71], [42, 69], [44, 64], [46, 62], [48, 66], [51, 74]] },
  // the old forest: broader, in G, a walking tune
  'old-forest': { beat: 0.7, voice: 'piano', len: 74,
    chords: [[0, 8, [43, 50, 55, 59]], [8, 8, [40, 47, 55, 59]], [16, 8, [36, 48, 55, 60]], [24, 8, [38, 45, 54, 57]], [32, 8, [43, 50, 55, 59]], [40, 8, [35, 47, 54, 59]], [48, 8, [36, 48, 55, 60]], [56, 8, [38, 45, 54, 57]], [64, 10, [43, 50, 55, 59]]],
    mel: [[0, 67], [1.5, 71], [3, 74], [4, 76], [6, 74], [8, 71], [10, 67], [12, 64], [14, 66], [16, 64], [18, 67], [20, 72], [22, 71], [24, 69], [26, 66], [28, 62], [32, 67], [33.5, 71], [35, 74], [36, 79], [38, 78], [40, 74], [42, 71], [44, 66], [48, 72], [50, 71], [52, 67], [54, 64], [56, 66], [58, 69], [60, 64], [62, 62], [64, 67], [67, 74]] },
  // the night climb: the same notes turned minor, in B, slow, on bells
  'night-climb': { beat: 0.95, voice: 'bell', len: 70,
    chords: [[0, 8, [35, 47, 54, 59]], [8, 8, [31, 43, 50, 59]], [16, 8, [38, 45, 54, 57]], [24, 8, [33, 45, 52, 57]], [32, 8, [35, 47, 54, 59]], [40, 8, [28, 40, 47, 55]], [48, 8, [30, 42, 49, 57]], [56, 12, [35, 47, 54, 59]]],
    mel: [[0, 78], [3, 74], [6, 71], [8, 74], [11, 79], [14, 78], [16, 78], [19, 81], [22, 74], [24, 73], [27, 76], [30, 69], [32, 78], [35, 74], [38, 83], [40, 79], [43, 76], [46, 71], [48, 73], [51, 69], [54, 66], [56, 66], [58, 69], [60, 64], [61.5, 62], [64, 59]] },
};
// the last walk up: D, rising the whole way, ending on the theme an octave higher than it has ever been
SONGS.approach = { beat: 0.68, voice: 'piano', len: 108, cresc: 1,
  chords: [[0, 8, [38, 45, 54, 57]], [8, 8, [43, 50, 55, 59]], [16, 8, [35, 47, 54, 59]], [24, 8, [45, 52, 57, 61]],
    [32, 8, [38, 45, 54, 57]], [40, 8, [43, 50, 59, 62]], [48, 8, [40, 47, 55, 59]], [56, 8, [45, 52, 61, 64]],
    [64, 8, [42, 50, 57, 62]], [72, 8, [43, 50, 59, 62]], [80, 8, [45, 52, 61, 64]], [88, 4, [47, 54, 62, 66]], [92, 4, [45, 52, 61, 64]], [96, 12, [38, 50, 57, 62, 66]]],
  mel: [[0, 62], [4, 66], [6, 69], [8, 71], [12, 67], [16, 66], [20, 71], [22, 74], [24, 73], [28, 69],
    [32, 66], [34, 69], [36, 74], [38, 73], [40, 71], [42, 74], [44, 79], [46, 78], [48, 76], [50, 79], [52, 83], [54, 79], [56, 81], [58, 76], [60, 81], [62, 85],
    [64, 78], [65, 81], [66, 86], [68, 85], [70, 81], [72, 83], [73, 86], [74, 91], [76, 90], [78, 86], [80, 85], [82, 88], [84, 93], [86, 90], [88, 90], [90, 93], [92, 88], [94, 86],
    [96, 90], [97.5, 93], [99, 98], [102, 102]] };
// the lake: the theme said plainly at last, slow and full, twice through
SONGS.lake = { beat: 0.8, voice: 'piano', len: 72, twice: true, cresc: 0.45,
  chords: [[0, 8, [38, 45, 54, 57, 62]], [8, 8, [37, 45, 52, 57]], [16, 8, [35, 47, 54, 59]], [24, 8, [43, 50, 55, 59]], [32, 8, [38, 45, 54, 57, 62]], [40, 8, [40, 47, 52, 55]], [48, 8, [45, 52, 57, 61]], [56, 8, [43, 50, 55, 59]], [64, 8, [38, 45, 54, 57, 62]]],
  mel: [[0, 66], [2, 69], [4, 64], [6, 62], [8, 69], [10, 73], [12, 76], [16, 74], [18, 78], [20, 71], [22, 74], [24, 71], [26, 74], [28, 79], [32, 78], [34, 81], [36, 76], [38, 74], [40, 79], [42, 76], [44, 71], [48, 73], [50, 76], [52, 81], [54, 79], [56, 78], [58, 74], [60, 69], [61.5, 66], [64, 62], [67, 74]] };
// the far stream: autumn. The theme falling where it used to rise, in F sharp minor, a little restless
SONGS['far-stream'] = { beat: 0.6, voice: 'piano', len: 78,
  chords: [[0, 6, [42, 49, 54, 57]], [6, 6, [38, 45, 54, 57]], [12, 6, [45, 52, 57, 61]], [18, 6, [40, 47, 52, 56]], [24, 6, [42, 49, 54, 57]], [30, 6, [35, 47, 54, 59]], [36, 6, [38, 45, 54, 57]], [42, 6, [37, 44, 53, 56]],
    [48, 6, [42, 49, 54, 57]], [54, 6, [38, 45, 54, 57]], [60, 6, [35, 47, 50, 54]], [66, 12, [42, 49, 54, 61]]],
  mel: [[0, 73], [1.5, 69], [3, 66], [6, 74], [7.5, 69], [9, 66], [12, 76], [14, 73], [16, 69], [18, 71], [20, 68], [22, 64], [24, 73], [25.5, 69], [27, 66], [30, 71], [32, 66], [34, 62], [36, 69], [38, 66], [40, 62], [42, 65], [44, 61], [46, 56],
    [48, 78], [49.5, 73], [51, 69], [54, 74], [56, 69], [58, 66], [60, 66], [62, 69], [64, 64], [65.5, 62], [66, 61], [70, 66], [74, 54]] };
// home, in the first snow: slow, careful, mostly silence. D minor, turning to D major only in the last bar
SONGS.home = { beat: 1.1, voice: 'piano', len: 66,
  chords: [[0, 8, [38, 45, 53]], [8, 8, [34, 46, 53, 58]], [16, 8, [36, 43, 52, 55]], [24, 8, [33, 45, 52, 57]], [32, 8, [38, 45, 53]], [40, 8, [31, 43, 50, 58]], [48, 8, [33, 45, 49, 55]], [56, 10, [38, 45, 54, 57]]],
  mel: [[1, 65], [4, 69], [9, 62], [13, 65], [17, 64], [20, 67], [25, 61], [29, 64], [33, 65], [36, 69], [38, 74], [41, 70], [45, 67], [49, 64], [52, 61], [56, 66], [58, 69], [60, 64], [62, 62]] };
// the ending: the whole of the family's theme, the only time all of it is heard at once. It grows through the years
// and is at its fullest as the two walk away; what is left after that is one piano, alone.
SONGS.ending = { beat: 0.74, voice: 'piano', len: 116, cresc: 0.9,
  chords: [[0, 8, [38, 45, 54, 57]], [8, 8, [35, 47, 54, 59]], [16, 8, [43, 50, 55, 59]], [24, 8, [45, 52, 57, 61]],
    [32, 8, [38, 45, 54, 57]], [40, 8, [42, 49, 54, 57]], [48, 8, [43, 50, 59, 62]], [56, 8, [45, 52, 61, 64]],
    [64, 8, [35, 47, 54, 59]], [72, 8, [43, 50, 59, 62]], [80, 8, [42, 50, 57, 62]], [88, 8, [45, 52, 61, 64]],
    [96, 8, [43, 50, 59, 62]], [104, 12, [38, 50, 57, 62, 66]]],
  mel: [[0, 66], [2, 69], [4, 64], [6, 62], [8, 66], [10, 71], [12, 69], [14, 66], [16, 67], [18, 71], [20, 74], [22, 71], [24, 73], [26, 69], [28, 64], [30, 61],
    [32, 66], [34, 69], [36, 76], [38, 74], [40, 73], [42, 69], [44, 73], [46, 78], [48, 79], [50, 78], [52, 74], [54, 71], [56, 76], [58, 73], [60, 81], [62, 78],
    [64, 78], [66, 81], [68, 76], [70, 74], [72, 79], [74, 83], [76, 86], [78, 83], [80, 81], [82, 78], [84, 86], [86, 90], [88, 88], [90, 85], [92, 81], [94, 85],
    [96, 90], [98, 93], [100, 88], [102, 86], [104, 90], [108, 86]] };
function playSong(sg) {
  const t0 = AC.currentTime + 0.15, B = sg.beat, v = sg.voice === 'bell' ? bell : piano, L = sg.len, C = sg.cresc || 0;
  // a song marked `cresc` grows as it goes: louder, then a bass an octave down, then the tune in octaves,
  // then broken chords running under it, so the last third is several times the size of the first
  const pass = (at, up) => {
    for (const [b0, len, ch] of sg.chords) {
      const u = b0 / L, when = t0 + at + b0 * B;
      pad(ch, when, len * B + 1.5, 0.045 * (C ? 0.45 + 1.5 * u * C : 1)); piano(ch[0], when, 0.085 * (C ? 0.7 + 0.6 * u : 1), len * B);
      if (C && u > 0.3) piano(ch[0] - 12, when, 0.06 + 0.07 * u, len * B + 1);
      if (C && u > 0.55) for (let k = 0; k < len; k++) piano(ch[1 + (k % (ch.length - 1))] + 12, when + k * B, 0.03 + 0.05 * u, 1.4);
      if (C && u > 0.8) pad(ch.map(n => n + 12), when, len * B + 2, 0.03 * C);
    }
    for (const [b0, n] of sg.mel) {
      const u = b0 / L, when = t0 + at + b0 * B, vol = (sg.voice === 'bell' ? 0.065 : 0.13) * (C ? 0.55 + 0.75 * u * C : 1);
      v(n, when, vol, sg.voice === 'bell' ? 6 : 3.4);
      if (up || (C && u > 0.45)) piano(n + 12, when + 0.02, vol * (C ? 0.3 + 0.4 * u : 0.35), 2.8);
      if (C && u > 0.75) piano(n - 12, when, vol * 0.45, 3.2);
    }
  };
  pass(0, false); if (sg.twice) pass(sg.len * B, true);
  return sg.len * B * (sg.twice ? 2 : 1) + 4;
}
// for listening outside the game: the menu's music list
export const TRACKS = [['The title: Up the Stream', 'title-c'], ['The opening', 'cue:winter'], ['The Den Meadow', 'den-meadow'], ['The Old Forest', 'old-forest'], ['The Night Climb', 'night-climb'], ['The Way to the Lake', 'approach'], ['The Lake', 'lake'], ['The elk', 'cue:elk'], ['The Far Stream', 'far-stream'], ['Home, first snow', 'home'], ['The ending', 'cue:ending'], ['Night camp', 'cue:night']];
// the title screen's song, round and round until the journey starts
let titleIv = 0;
export function titleMusic(on, id = 'title-c') {
  clearInterval(titleIv); titleIv = 0;
  if (!on) { if (AC) hushMusic(1.4); return; }
  if (!unlock()) return; const sg = SONGS[id], every = (sg.len * sg.beat * (sg.twice ? 2 : 1) + 5) * 1000;
  hushMusic(0.3); setTimeout(() => { if (titleIv) playSong(sg); }, 400); titleIv = setInterval(() => playSong(sg), every);
}
export function playTrack(id) {
  if (!unlock()) return; hushMusic(0.4);
  setTimeout(() => { if (id.startsWith('cue:')) CUES[id.slice(4)](AC.currentTime + 0.1); else playSong(SONGS[id]); }, 500);
}

export function install(G) {
  const w = G.world, b = w.bear, ysc = w.ysc, streams = w.S.world.streams || [];
  const st = { on: false, g: {}, src: [], tick: 0, night: false, stepPh: 0, mus: 9 };
  const song = SONGS[w.S.area], DARK = !!w.S.night;
  G.song = () => { if (ready() && song) st.mus = playSong(song) + 150 + Math.random() * 60; };
  const ready = () => AC && AC.state === 'running';
  G.sfx = (name, o) => {
    if (!ready() || muted || !SFX[name]) return;
    let v = (o && o.vol) || 1;
    if (o && o.x !== undefined) { const d = Math.hypot(o.x - b.x, (o.y - b.y) / ysc); if (d > 260) return; v *= 1 - d / 280; }
    SFX[name](AC.currentTime + 0.005, v);
  };
  G.music = name => { if (ready() && CUES[name]) CUES[name](AC.currentTime + 0.05); };
  G.audio = { unlock, setMuted, isMuted, quiet: 0, hushMusic: (fade, hold = 60) => { hushMusic(fade); st.mus = Math.max(st.mus, hold); } }; // hushMusic: stop the song now and keep the area's song away for `hold` seconds // quiet > 0 hushes the forest (cutscenes)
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
      if (song && hush && !night && !G.intro && !(G.life && G.life.opening)) { st.mus -= dt; if (st.mus <= 0) G.song(); }
      if (night && !st.night) { st.night = true; setTimeout(() => G.music('night'), 3500); } else if (!night) st.night = false;
      if (b.moving && hush) { const p = b.ph % 0.5; if (p < st.stepPh) SFX[b.wet ? 'plop' : 'step'](AC.currentTime, b.wet ? 0.28 : 0.6); st.stepPh = p; }
    },
  });
}
