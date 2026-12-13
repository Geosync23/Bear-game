// The top of the climb: the last walk up, seen from the side, and the lake itself.
import { ALL } from './styles.js';
import { AREAS as LOWER } from './areas2.js';

const base = id => JSON.parse(JSON.stringify(ALL.find(s => s.id === id)));

// ----- Day 4, first part: the way up to the lake, side-on. No tasks. The peak, the water, and company.
export const APPROACH = Object.assign(base('approach'), {
  id: 'play4', name: 'The Way to the Lake', title: 'The Way to the Lake', area: 'approach', day: 4, mock: false,
  spots: { wake: [250, 52], perches: [] },
  critters: { deer: 5, rabbit: 6, fox: 0, butterfly: 30, bird: 12 },
  cubs: { indep: [0.2, 0.3] },
});
APPROACH.world.start = [250, 52];
APPROACH.world.exits = [{ x: 2236, y: 52, r: 44 }];

// ----- Day 4: The Lake. A ring of shore round the water; the far shore can be seen and not reached.
const CX = 950, CY = 760, RX = 520, RY = 230;
const at = (deg, out = 0) => { const a = deg * Math.PI / 180; return [Math.round(CX + Math.cos(a) * (RX + out)), Math.round(CY + Math.sin(a) * (RY + out * 0.55))]; };
const ring = []; for (let d = -16; d <= 196; d += 15) { const [x, y] = at(d, 150); ring.push([x, y, 200, 118]); }
const outflow = [[CX, CY + RY - 8], [958, 1120], [935, 1290], [948, 1470], [925, 1640], [932, 1790]];
export const LAKE = Object.assign(base('lake'), {
  id: 'play5', name: 'The Lake', title: 'The Lake', area: 'lake', seed: 211, day: 4, mock: false,
  world: {
    w: 1900, h: 1800, start: [890, 1650], pathW: 8, streamW: 9, dapple: 0.24, trees: 0.34, tuft: 0.62, flowers: 1.15,
    mix: { oak: 1, pine: 8, birch: 2, giant: 0 },
    shape: ring.concat([[950, 1130, 250, 130], [940, 1300, 240, 130], [935, 1480, 230, 130], [928, 1650, 220, 120],
      [1420, 1270, 260, 150], [1230, 1180, 180, 100],   // the open meadow, south-east
      [520, 1230, 230, 130], [700, 1180, 170, 90],      // the quiet side, south-west
      [1740, 800, 150, 90]]),                           // the gap where the far stream leaves, east
    streams: [outflow], ponds: [[CX, CY, RX, RY], [470, 1000, 70, 26]],
    paths: [[[906, 1790], [900, 1640], [922, 1470], [910, 1290], [930, 1120], at(96, 40)], [at(96, 40), at(70, 46), at(45, 50), at(20, 54), at(2, 60), [1700, 800]], [at(96, 40), at(120, 46), at(145, 50), at(170, 54), at(190, 58)], [[930, 1200], [1100, 1210], [1400, 1260]], [[910, 1290], [720, 1200], [520, 1230]]],
    clear: [[890, 1750, 150], at(6, 40).concat([100]), [846, 1392, 48], at(88, 60).concat([90]), at(150, 70).concat([70]), at(185, 70).concat([70]), at(30, 70).concat([70]), at(55, 60).concat([60]), [1420, 1270, 150], [1740, 800, 60], [520, 1230, 60]],
    exits: [{ x: 1806, y: 800, r: 44 }],
    props: [
      { id: 'flatRock', type: 'rock', x: 768, y: 962, r: 28, solid: false }, { id: 'heronStone', type: 'rock', x: at(55, -26)[0], y: at(55, -26)[1], r: 12, solid: false },
      { id: 'rock1', type: 'rock', x: 1180, y: 1100, r: 18 }, { id: 'rock2', type: 'rock', x: 560, y: 1080, r: 22 }, { id: 'rock3', type: 'rock', x: 1560, y: 1010, r: 20 }, { id: 'rock4', type: 'rock', x: 330, y: 860, r: 18 },
      { id: 'log1', type: 'log', x: 620, y: 1250, len: 40 }, { id: 'log2', type: 'log', x: 1350, y: 1320, len: 38 },
      { id: 'berry1', type: 'bush', x: 1010, y: 1560, r: 15, dots: '#c8386a' }, { id: 'berry2', type: 'bush', x: 1500, y: 1200, r: 15, dots: '#c8386a' }, { id: 'berry3', type: 'bush', x: 450, y: 1270, r: 15, dots: '#c8386a' },
    ],
  },
  spots: {
    wake: [890, 1650], logs: ['log1', 'log2'], digs: [[1240, 1210], [640, 1140], [1560, 1260]],
    riffle: at(84, -10), rubTree: [560, 1260],
    camps: [{ id: 'pines', x: 600, y: 1190, kind: 'overhang' }, { id: 'meadow', x: 1400, y: 1290, kind: 'open' }, { id: 'shore', x: 900, y: 1130, kind: 'moss' }],
    perches: [[900, 1500], [930, 1300], at(96, 60), at(60, 70), at(30, 80), at(130, 70), at(165, 80), [1400, 1250], [540, 1220]],
    // the named places round the shore
    club: [846, 1392],  // Square Bear and the Bear Club, just west of the trail on the way up to the shore
    arrive: [900, 1500], shallows: at(84, -6), showing: at(98, 24), flatRock: [768, 962], rockShore: at(118, 22), bog: at(150, 40), elkShallow: at(6, 14),
    otters: at(30, 34), heron: at(55, 30), meadow: [1420, 1270], farShore: [CX, CY - RY - 26], way: [1740, 800], lake: [CX, CY],
  },
  fx: { rays: 4, rayA: 0.5, motes: 44, leaves: 34, fireflies: 0, fog: 0.14, vig: 0.28, grade: ['soft-light', '#fff0b0', 0.13] },
  critters: { deer: 6, rabbit: 8, fox: 0, butterfly: 50, bird: 18 },
  cubs: { indep: [0.45, 0.85] },
});
LAKE.world.open = [at(84, -6).concat([50]), at(98, 24).concat([60]), [768, 962, 60], at(186, 14).concat([60])];

APPROACH.dayLen = 900; LAKE.dayLen = 1500;

export const AREAS = LOWER.concat([APPROACH, LAKE]);
