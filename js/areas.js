// Authored areas. An area is a forest look plus a hand-laid world: the shape you can walk,
// the stream and its trail, landmarks, and named spots that the game systems hang things on.
import { ALL } from './styles.js';

const base = id => JSON.parse(JSON.stringify(ALL.find(s => s.id === id)));
// a trail that runs beside a stream: each point pushed off to one side
const beside = (pts, off) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [Math.round(p[0] - (b[1] - a[1]) / l * off), Math.round(p[1] + (b[0] - a[0]) / l * off * 0.5)];
});

// ----- Day 1: The Den Meadow. A sheltered bowl below the den; no way out.
const stream = [[610, 268], [660, 330], [720, 420], [690, 500], [640, 570], [700, 650], [820, 700], [960, 716], [1080, 730], [1180, 780]];
const outflow = [[1400, 860], [1500, 900], [1600, 990], [1660, 1070], [1750, 1150], [1830, 1200]];
export const DEN_MEADOW = Object.assign(base('meadow'), {
  id: 'play', name: 'The Den Meadow', area: 'den-meadow', seed: 71,
  world: {
    w: 1900, h: 1320, start: [548, 318], pathW: 8, streamW: 7, dapple: 0.3, trees: 0.34, tuft: 0.62, flowers: 0.95,
    mix: { oak: 5, pine: 1, birch: 3, giant: 1 },
    // [cx, cy, rx, ry] lobes: den hollow, upper meadow, main meadow, pond bowl, lower run,
    // west glade + its neck, hidden north-east nook + its neck, south hollow + its neck
    shape: [[545, 300, 190, 100], [700, 465, 290, 160], [900, 700, 410, 190], [1300, 830, 320, 170], [1590, 1030, 220, 140],
      [370, 770, 210, 130], [590, 730, 190, 70], [1310, 425, 170, 100], [1130, 545, 130, 80], [985, 1035, 220, 115], [950, 900, 110, 110]],
    streams: [stream, outflow],
    ponds: [[1290, 825, 150, 52], [985, 1050, 46, 17]],
    paths: [[[548, 312]].concat(beside(stream, 26)).concat([[1150, 850], [1290, 905], [1440, 910]]).concat(beside(outflow, 24).slice(1, 4)),
      [[640, 600], [560, 700], [450, 750], [360, 770]], [[1010, 740], [1090, 620], [1150, 540], [1270, 450]], [[900, 740], [930, 860], [960, 980]]],
    clear: [[545, 300, 70], [400, 705, 26], [1310, 425, 40], [985, 1035, 30]],
    props: [
      { id: 'den', type: 'den', x: 520, y: 268 },
      { id: 'log1', type: 'log', x: 775, y: 540, len: 36 }, { id: 'log2', type: 'log', x: 330, y: 815, len: 40 }, { id: 'log3', type: 'log', x: 1060, y: 990, len: 32 },
      { id: 'rock1', type: 'rock', x: 1370, y: 400, r: 20 }, { id: 'rock2', type: 'rock', x: 930, y: 706, r: 9, solid: false }, { id: 'rock3', type: 'rock', x: 1215, y: 770, r: 13 },
      { id: 'berry1', type: 'bush', x: 300, y: 730, r: 15, dots: '#c8386a' }, { id: 'berry2', type: 'bush', x: 1620, y: 1000, r: 14, dots: '#c8386a' },
    ],
  },
  // named places for the game systems (world pixels)
  spots: {
    den: [520, 268], wake: [548, 318],
    logs: ['log1', 'log2', 'log3'],
    digs: [[850, 440], [1345, 470], [410, 835], [1560, 1085]],
    riffle: [945, 716], rubTree: [400, 700],
    camps: [{ id: 'nook', x: 1335, y: 418, kind: 'overhang' }, { id: 'hollow', x: 1020, y: 1020, kind: 'moss' }, { id: 'den', x: 560, y: 300, kind: 'den' }, { id: 'pond', x: 1180, y: 880, kind: 'open' }],
    duckWalk: [[1120, 880], [1160, 830], [1200, 800]],
    perches: [[700, 380], [1000, 640], [1250, 700], [430, 690], [1500, 960]],
  },
  fx: { rays: 2, rayA: 0.3, motes: 30, leaves: 34, fireflies: 0, fog: 0.12, vig: 0.28, grade: ['soft-light', '#fff0b0', 0.12] },
  critters: { deer: 2, rabbit: 9, fox: 0, butterfly: 46, bird: 16 },
});
