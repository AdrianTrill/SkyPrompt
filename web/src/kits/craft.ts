// Ships from the side, airplanes from above, and rockets.
import { ball, box, cone, panel, ring, spin, swing, tube, type Model, type Piece, type Point } from './pen.ts';

const flat = (points: readonly (readonly [number, number])[], z = 0): Point[] => points.map(([x, y]) => [x, y, z]);

export const shipDefaults = {
  hull: [4, 0.8], // length and height
  style: 'sail', // junk, viking, steam, cruise, cargo, tug, yacht, speed, sub, carrier, row, gondola
  masts: 2,
  extra: 'none', // flag, skull, cannons, oars, waves
  color: 'brown',
  second: 'white', // sails, decks
  accent: 'red', // stripes, funnels, flags
};
export type Ship = typeof shipDefaults;

export function ship(o: Ship): Model {
  const [w, h] = o.hull as [number, number];
  const [l, r] = [-w / 2, w / 2];
  const pieces: Piece[] = [];
  let top = h;
  const deck = (x: number, y: number, wide: number, high: number, color = o.second) => pieces.push(panel('deck', color, flat([[x - wide / 2, y], [x - wide / 2, y + high], [x + wide / 2, y + high], [x + wide / 2 + 0.06, y]])));
  const ports = (x: number, y: number, count: number, step: number) => pieces.push(ball('portholes', 'yellow', [x, y, 0.06], [0.15, 0.15, 0.06], 0, { copies: { count, step: [step, 0, 0] }, weight: 2 }));
  const funnel = (x: number, y: number, high = 0.7) => {
    pieces.push(panel('funnel', o.accent, flat([[x - 0.18, y], [x - 0.24, y + high], [x + 0.14, y + high], [x + 0.2, y]]), { weight: 1.3 }), panel('funnel band', o.second, flat([[x - 0.23, y + high * 0.62], [x - 0.24, y + high * 0.82], [x + 0.15, y + high * 0.82], [x + 0.16, y + high * 0.62]], 0.05), { weight: 1.4 }), ball('smoke', 'silver', [x - 0.3, y + high + 0.32], [0.6, 0.36, 0.3], 20, { weight: 0.8 }), ball('smoke', 'silver', [x - 0.85, y + high + 0.6], [0.85, 0.46, 0.35], 20, { weight: 0.7 }));
    top = Math.max(top, y + high);
  };
  if (o.style === 'sub') {
    pieces.push(ball('hull', o.color, [0, 0.3], [w, h * 1.3, h * 1.1]), panel('tower', o.color, flat([[-0.35, h * 0.8], [-0.25, h * 1.55], [0.4, h * 1.55], [0.5, h * 0.8]]), { weight: 1.2 }), tube('periscope', o.accent, [[0.1, h * 1.5], [0.1, h * 2.15], [0.42, h * 2.18]], 0.05, 0.05, { weight: 1.8 }), ...[-0.3, 0.05, 0.4].map((k) => ring('window', 'yellow', [k * w * 0.55 + 0.2, 0.34, h * 0.5], h * 0.16, 0.05, { weight: 1.8 })), panel('rudder', o.accent, flat([[l + 0.25, 0.3], [l - 0.25, 0.85], [l - 0.3, -0.25]]), { weight: 1.3 }), box('propeller', o.second, [l - 0.36, 0.3], [0.08, 0.8, 0.1], 0, { weight: 1.6 }));
    return { pieces, head: { at: [0.1, h * 1.45, 0], size: 0.9 }, back: [0, h * 1.5, 0], hand: [r, 0.4, 0], ground: -h * 0.4 };
  }
  const hulls: Record<string, readonly (readonly [number, number])[]> = {
    sail: [[l, h * 1.25], [l + 0.2, 0.25], [l + 0.55, 0], [r - 0.75, 0], [r - 0.25, 0.35], [r + 0.1, h * 1.1], [r - 0.6, h * 0.86], [l + 0.9, h * 0.82], [l + 0.8, h * 1.25]],
    viking: [[l - 0.1, h * 1.9], [l + 0.05, h * 0.9], [l + 0.6, 0.12], [0, 0], [r - 0.6, 0.12], [r - 0.05, h * 0.9], [r + 0.1, h * 1.9], [r - 0.2, h * 1.2], [r - 0.7, h * 0.76], [0, h * 0.62], [l + 0.7, h * 0.76], [l + 0.2, h * 1.2]],
    row: [[l, h * 0.9], [l + 0.45, 0], [r - 0.6, 0], [r, h], [0, h * 0.76]],
    gondola: [[l, h * 1.5], [l + 0.35, h * 0.55], [l + 0.9, 0.08], [r - 0.9, 0.05], [r - 0.3, h * 0.5], [r + 0.08, h * 2.1], [r - 0.14, h * 2.05], [r - 0.45, h * 0.8], [0, h * 0.45], [l + 0.5, h * 0.8]],
    speed: [[l, h * 0.72], [l + 0.05, 0.05], [r - 1.2, 0], [r - 0.3, h * 0.5], [r + 0.1, h * 0.95], [0.3, h * 0.86]],
    carrier: [[l, h * 0.9], [l + 0.25, 0], [r - 0.6, 0], [r + 0.2, h * 0.9]],
  };
  pieces.push(panel('hull', o.color, flat(hulls[o.style === 'junk' ? 'sail' : o.style] ?? [[l, h], [l + 0.18, 0], [r - 0.6, 0], [r + 0.15, h * 1.12], [r - 0.7, h * 0.94]])));
  if (['sail', 'junk', 'viking'].includes(o.style)) {
    const count = Math.max(1, Math.min(4, o.style === 'viking' ? 1 : Math.round(o.masts)));
    for (let k = 0; k < count; k++) {
      const x = count === 1 ? 0 : l * 0.62 + (k * (w * 0.62)) / (count - 1);
      const tall = w * (o.style === 'viking' ? 0.5 : count === 1 ? 0.95 : 0.72 - Math.abs(k - (count - 1) / 2) * 0.1);
      const wide = (w * 0.62) / count;
      pieces.push(tube('mast', 'tan', [[x, h * 0.7], [x, h + tall]], 0.05, 0.05, { weight: 1.3 }));
      if (o.style === 'viking') {
        pieces.push(panel('sail', o.second, flat([[x - w * 0.3, h + tall * 0.94], [x + w * 0.3, h + tall * 0.94], [x + w * 0.34, h + tall * 0.3], [x - w * 0.27, h + tall * 0.3]], 0.05)), panel('stripe', o.accent, flat([[x - w * 0.23, h + tall * 0.94], [x - w * 0.12, h + tall * 0.94], [x - w * 0.09, h + tall * 0.3], [x - w * 0.2, h + tall * 0.3]], 0.1), { copies: { count: 3, step: [w * 0.2, 0, 0] }, weight: 1.2 }));
      } else if (o.style === 'junk') pieces.push(panel('sail', o.second, flat([[x - wide * 0.45, h + 0.15], [x - wide * 0.7, h + tall * 0.55], [x - wide * 0.2, h + tall], [x + wide * 0.5, h + tall * 0.7], [x + wide * 0.6, h + 0.2]], 0.05)), tube('battens', o.accent, [[x - wide * 0.55, h + tall * 0.2, 0.1], [x + wide * 0.58, h + tall * 0.28, 0.1]], 0, 0, { copies: { count: 4, step: [0, tall * 0.17, 0] }, weight: 1.5 }));
      else if (count === 1) pieces.push(panel('main sail', o.second, flat([[x - 0.1, h + tall * 0.98], [x - 0.1, h + 0.16], [x - w * 0.44, h + 0.16]], 0.05)), panel('front sail', o.accent, flat([[x + 0.1, h + tall * 0.9], [x + 0.1, h + 0.2], [x + w * 0.42, h + 0.16]], 0.05)));
      else for (const [low, high] of [[0.08, 0.5], [0.56, 0.92]] as const) pieces.push(panel('sail', o.second, flat([[x - wide * (0.62 - high * 0.2), h + tall * high], [x + wide * (0.5 - high * 0.2), h + tall * high], [x + wide * (0.72 - low * 0.2), h + tall * (low + high) * 0.5], [x + wide * (0.56 - low * 0.2), h + tall * low], [x - wide * (0.62 - low * 0.2), h + tall * low]], 0.05)));
      if (o.extra === 'skull' && k === 0) pieces.push(ball('skull', 'black', [x, h + tall * 0.34, 0.12], [wide * 0.5, wide * 0.44, 0.06], 0, { weight: 2 }), tube('bones', 'black', [[x - wide * 0.34, h + tall * 0.12, 0.12], [x + wide * 0.34, h + tall * 0.2, 0.12]], 0.05, 0.05, { weight: 2 }));
      pieces.push(panel('flag', o.accent, flat([[x, h + tall], [x, h + tall + 0.3], [x - 0.5, h + tall + 0.15]]), { weight: 1.7, move: swing([x, h + tall + 0.15], 7) }));
      top = Math.max(top, h + tall);
    }
    if (o.style === 'sail' && count > 1) pieces.push(tube('bowsprit', 'tan', [[r - 0.1, h], [r + 0.9, h * 1.6]], 0.05, 0.05, { weight: 1.4 }));
  }
  if (o.style === 'viking') {
    pieces.push(ball('shields', o.accent, [l * 0.58, h * 0.5, 0.1], [0.36, 0.36, 0.08], 0, { copies: { count: 6, step: [(w * 0.58) / 5, 0, 0] }, weight: 1.4 }), tube('dragon head', o.color, [[r - 0.02, h * 1.8], [r + 0.16, h * 2.3], [r + 0.5, h * 2.24]], 0.12, 0.08, { weight: 1.4 }));
    pieces.push(tube('oars', 'tan', [[l * 0.5, h * 0.4, 0.15], [l * 0.5 - 0.5, -0.4, 0.3]], 0, 0, { copies: { count: 6, step: [(w * 0.5) / 5, 0, 0] }, weight: 1.4 }));
  }
  if (o.style === 'steam') deck(-0.1, h * 0.96, w * 0.62, 0.42), deck(-0.2, h * 0.96 + 0.42, w * 0.44, 0.36), ports(-w * 0.3, h * 0.96 + 0.2, 7, w * 0.085), funnel(-0.55, h * 0.96 + 0.78), funnel(0.25, h * 0.96 + 0.78), ports(-w * 0.34, h * 0.5, 8, w * 0.095);
  if (o.style === 'cruise') deck(-0.15, h * 0.96, w * 0.82, 0.38), deck(-0.2, h * 0.96 + 0.38, w * 0.72, 0.36), deck(-0.3, h * 0.96 + 0.74, w * 0.58, 0.34), ports(-w * 0.42, h * 0.96 + 0.18, 11, w * 0.074), ports(-w * 0.38, h * 0.96 + 0.56, 9, w * 0.077), ports(-w * 0.33, h * 0.96 + 0.92, 7, w * 0.08), funnel(-0.7, h * 0.96 + 1.08, 0.62);
  if (o.style === 'cargo') {
    const colors = ['red', 'blue', 'amber', 'green', 'orange', 'cyan'];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3 - (i % 2 === 1 ? 1 : 0); j++) pieces.push(panel('container', colors[(i * 2 + j) % 6]!, flat([[l + 1.05 + i * 0.6, h + 0.02 + j * 0.36], [l + 1.05 + i * 0.6, h + 0.34 + j * 0.36], [l + 1.61 + i * 0.6, h + 0.34 + j * 0.36], [l + 1.61 + i * 0.6, h + 0.02 + j * 0.36]])));
    deck(l + 0.55, h, 0.7, 1.35), ports(l + 0.35, h + 1.1, 3, 0.2);
  }
  if (o.style === 'tug') deck(-0.05, h * 0.9, w * 0.42, 0.75), ports(-w * 0.13, h * 0.9 + 0.5, 3, w * 0.13), funnel(-w * 0.32, h * 0.9, 1.0), pieces.push(ball('tires', o.second, [l * 0.6, h * 0.45, 0.1], [0.34, 0.34, 0.1], 0, { copies: { count: 4, step: [w * 0.18, 0, 0] }, weight: 1.3 }));
  if (o.style === 'yacht' || o.style === 'speed') pieces.push(panel('cabin', o.second, flat([[l * 0.62, h * 0.84], [l * 0.52, h + 0.62], [w * 0.08, h + 0.6], [w * 0.24, h * 0.88]])), panel('windows', 'cyan', flat([[l * 0.42, h + 0.2], [l * 0.4, h + 0.46], [w * 0.06, h + 0.44], [w * 0.14, h + 0.2]], 0.05), { weight: 1.3 }), panel('stripe', o.accent, flat([[l + 0.05, h * 0.44], [l + 0.04, h * 0.6], [r - 0.25, h * 0.7], [r - 0.35, h * 0.54]], 0.05), { weight: 1.3 }));
  if (o.style === 'carrier') pieces.push(panel('runway', o.second, flat([[l - 0.1, h * 0.9], [l - 0.1, h * 1.08], [r + 0.3, h * 1.08], [r + 0.2, h * 0.9]])), panel('tower', o.second, flat([[0.1, h], [0.15, h + 0.9], [0.8, h + 0.9], [0.95, h]])), tube('mast', o.accent, [[0.5, h + 0.9], [0.5, h + 1.5]], 0.04, 0.04, { weight: 1.6 }), ...[-1.4, -0.6, 1.4].map((x) => panel('jet', 'cyan', flat([[x - 0.3, h + 0.12], [x - 0.34, h + 0.42], [x - 0.12, h + 0.24], [x + 0.36, h + 0.16]]), { weight: 1.7 })));
  if (o.style === 'row') pieces.push(tube('oar', 'tan', [[-0.3, h * 1.2, 0.2], [-1.3, -0.3, 0.3]], 0.05, 0.05, { weight: 1.6 }), ball('blade', 'tan', [-1.42, -0.46, 0.3], [0.22, 0.5, 0.06], -32, { weight: 1.6 }), panel('bench', o.second, flat([[-0.7, h * 0.72], [-0.7, h * 0.86], [0.6, h * 0.86], [0.6, h * 0.72]], 0.05), { weight: 1.3 }));
  if (o.style === 'gondola') pieces.push(tube('oar', 'tan', [[l * 0.55, h * 2.6, 0.1], [l * 0.75, -0.35, 0.2]], 0.04, 0.04, { weight: 1.6 }), ball('seat', o.accent, [0.1, h * 0.7, 0.05], [0.9, 0.36, 0.2], 0, { weight: 1.3 }));
  if (o.extra === 'cannons') pieces.push(tube('cannons', 'silver', [[l * 0.5, h * 0.5, 0.06], [l * 0.5 + 0.22, h * 0.5, 0.06]], 0.09, 0.09, { copies: { count: 5, step: [w * 0.13, 0, 0] }, weight: 1.8 }));
  for (const k of [0, 1]) pieces.push(tube('waves', k ? 'blue' : 'cyan', [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66].map((x, i): Point => [(x + k * 0.05) * w, -0.12 - k * 0.24 + (i % 2 ? 0.08 : -0.06), 0.2]), 0, 0, { weight: 1.5, move: { type: 'slide', axis: [1, 0, 0], distance: 0.14 } }));
  return { pieces, head: { at: [0, top, 0], size: 0.8 }, back: [0, h * 0.8, 0], hand: [r, h, 0], ground: -0.4 };
}

export const planeDefaults = {
  body: [4, 0.5], // length and width
  wings: [2.1, 0.9, 25], // span of one, depth, sweep in degrees
  tail: 0.8, // span of one side
  engines: [2, 0.24], // number and radius
  style: 'jet', // prop, fighter, glider, biplane, shuttle
  color: 'white',
  second: 'sky', // wings
  accent: 'orange',
};
export type Plane = typeof planeDefaults;

/** From above, flying up and a little to the right. */
export function plane(o: Plane): Model {
  const [long, wide] = o.body as [number, number];
  const [span, deep, sweep] = o.wings as [number, number, number];
  const [count, girth] = o.engines as [number, number];
  const back = Math.tan((sweep * Math.PI) / 180);
  const pieces: Piece[] = [];
  const wing = (name: string, root: number, y: number, reach: number, depth: number, color: string, tip = 0.45): Piece => panel(name, color, flat([[root, y + depth * 0.5], [root + reach, y + depth * 0.5 - reach * back - depth * (1 - tip) * 0.4], [root + reach, y + depth * 0.5 - reach * back - depth * (1 - tip) * 0.4 - depth * tip], [root, y - depth * 0.5]]), { mirror: 'x', weight: 1.1 });
  const middle = o.style === 'fighter' ? -long * 0.12 : long * 0.06;
  pieces.push(wing('wings', wide * 0.36, middle, span, o.style === 'fighter' ? deep * 1.7 : deep, o.second, o.style === 'fighter' ? 0.12 : 0.45));
  if (o.style === 'biplane') pieces.push(panel('upper wing', o.accent, flat([[-span, middle + deep * 0.34], [span, middle + deep * 0.34], [span, middle + deep * 0.1], [-span, middle + deep * 0.1]], 0.3), { weight: 1.2 }));
  pieces.push(wing('tail wings', wide * 0.2, -long * 0.43, o.tail, deep * 0.55, o.second));
  const x = wide * 0.5 + span * 0.36;
  const y = middle + deep * 0.3 - x * back * 0.8;
  if (o.style === 'jet' && count > 0) {
    pieces.push(tube('engines', o.accent, [[x, y - 0.2, 0.12], [x, y + 0.45, 0.12]], girth, girth * 0.9, { mirror: 'x', weight: 1.3 }));
    if (count > 2) pieces.push(tube('outer engines', o.accent, [[x + span * 0.32, y - 0.2 - span * 0.32 * back, 0.12], [x + span * 0.32, y + 0.4 - span * 0.32 * back, 0.12]], girth * 0.9, girth * 0.8, { mirror: 'x', weight: 1.3 }));
  }
  pieces.push(ball('body', o.color, [0, 0, 0.05], [wide, long, wide], 0, { weight: 1.1 }));
  if (o.style === 'fighter') pieces.push(panel('nose', o.color, flat([[-wide * 0.42, long * 0.2], [0, long * 0.66], [wide * 0.42, long * 0.2]], 0.1)), panel('fins', o.accent, flat([[wide * 0.35, -long * 0.3], [wide * 0.85, -long * 0.52], [wide * 0.35, -long * 0.46]], 0.12), { mirror: 'x', weight: 1.4 }), cone('fire', 'orange', [0, -long * 0.48], [0, -long * 0.72], wide * 0.4, { weight: 1.2, move: { type: 'pulse', growth: 0.15 } }));
  else pieces.push(panel('fin', o.accent, flat([[-0.05, -long * 0.34], [0.05, -long * 0.34], [0.09, -long * 0.52], [-0.09, -long * 0.52]], wide * 0.6), { weight: 1.7 }));
  pieces.push(ball('cockpit', 'cyan', [0, long * 0.33, wide * 0.36], [wide * 0.6, long * 0.12, 0.16], 0, { weight: 1.7 }));
  if (o.style === 'prop' || o.style === 'biplane') pieces.push(ball('spinner', o.accent, [0, long * 0.51], [wide * 0.5, wide * 0.5, wide * 0.4], 0, { weight: 1.4 }), panel('propeller', o.accent, flat([[-wide * 1.5, long * 0.53], [-wide * 1.5, long * 0.56], [wide * 1.5, long * 0.56], [wide * 1.5, long * 0.53]], 0.05), { weight: 1.8 }));
  if (o.style === 'glider') pieces.push(tube('stripe', o.accent, [[0, -long * 0.3, wide * 0.5], [0, long * 0.2, wide * 0.52]], 0, 0, { weight: 1.8 }));
  if (o.style === 'shuttle') pieces.push(cone('fire', 'orange', [0, -long * 0.46], [0, -long * 0.8], wide * 0.5, { weight: 1.2, move: { type: 'pulse', growth: 0.15 } }), ball('nose', 'black', [0, long * 0.44, 0.08], [wide * 0.8, long * 0.14, wide * 0.8], 0, { weight: 1.3 }));
  return { pieces, head: { at: [0, long * 0.4, 0], size: wide * 1.4 }, back: [0, 0, wide], hand: [0, -long * 0.5, 0], ground: -long * 0.5 };
}

export const rocketDefaults = {
  body: [0.9, 2.8], // width and height
  fins: 0.7,
  boosters: 0, // 2 for one on each side
  flame: 1.2, // length, 0 for a rocket that stands
  style: 'rocket', // capsule, saucer, satellite, station
  color: 'white',
  second: 'red', // nose, fins
  accent: 'cyan', // windows
};
export type Rocket = typeof rocketDefaults;

export function rocket(o: Rocket): Model {
  const [w, h] = o.body as [number, number];
  const pieces: Piece[] = [];
  const blink = { move: { type: 'pulse' as const, growth: 0.16 } };
  if (o.style === 'saucer') {
    pieces.push(ball('dome', o.accent, [0, h * 0.2], [w * 1.5, h * 0.42, w], 0, { weight: 1.1 }), ball('saucer', o.color, [0, 0], [w * 3.6, h * 0.26, w * 2.4], 0, { weight: 1.1 }), ball('lights', o.second, [-w * 1.45, -h * 0.02, w * 0.9], [0.24, 0.2, 0.12], 0, { copies: { count: 7, step: [w * 0.483, 0, 0] }, weight: 2 }), panel('beam', 'yellow', flat([[-w * 0.5, -h * 0.12], [-w * 1.2, -h * 0.85], [w * 1.2, -h * 0.85], [w * 0.5, -h * 0.12]], -0.2), { weight: 0.45 }), ball('alien', 'lime', [0, h * 0.2, w * 0.4], [w * 0.42, h * 0.18, 0.1], 0, { weight: 1.8 }));
    return { pieces, head: { at: [0, h * 0.36, 0], size: w }, back: [0, h * 0.42, 0], hand: [w * 1.8, 0, 0], ground: -h * 0.16 };
  }
  if (o.style === 'satellite' || o.style === 'station') {
    const far = o.style === 'station' ? 1 : 0;
    pieces.push(box('body', o.color, [0, 0], [w, h * 0.36, w], 0, { weight: 1.1 }), tube('beam', 'silver', [[-w * (1.4 + far * 1.4), 0], [w * (1.4 + far * 1.4), 0]], 0.05, 0.05, { weight: 1.4 }));
    for (let k = 0; k <= far; k++) for (const side of [-1, 1]) for (const up of far ? [-1, 1] : [0]) pieces.push(panel('solar panel', o.accent, flat([[-0.62, -0.42], [-0.62, 0.42], [0.62, 0.42], [0.62, -0.42]].map(([x, y]) => [side * w * (1.5 + k * 1.5) + x! * w, up * h * 0.2 + y! * h * 0.34 * (far ? 1 : 1.3)] as const))), tube('grid', o.second, [[side * w * (1.5 + k * 1.5), up * h * 0.2 - h * 0.14, 0.05], [side * w * (1.5 + k * 1.5), up * h * 0.2 + h * 0.14, 0.05]], 0, 0, { weight: 1.8 }));
    pieces.push(ball('dish', 'white', [0, h * 0.32], [w * 0.9, h * 0.16, w * 0.6], 0, { weight: 1.3 }), tube('antenna', 'white', [[0, h * 0.36], [0, h * 0.62]], 0, 0, { weight: 2 }), ball('light', 'red', [0, h * 0.64], [0.14, 0.14, 0.1], 0, { weight: 2.4, ...blink }));
    return { pieces, head: { at: [0, h * 0.3, 0], size: w }, back: [0, h * 0.2, 0], hand: [w * 2, 0, 0], ground: -h * 0.2 };
  }
  const low = -h * 0.42;
  if (o.flame > 0) for (const [x, s, color] of [[0, 1, 'orange'], [0, 0.6, 'yellow']] as const) pieces.push(ball('flame', color, [x, low - o.flame * 0.34 * s, s < 1 ? 0.2 : 0], [w * 0.8 * s, o.flame * s, w * 0.5 * s], 0, { weight: 1.2, ...blink }));
  if (o.style === 'capsule') pieces.push(panel('capsule', o.color, flat([[-w * 1.0, low], [-w * 0.36, h * 0.2], [w * 0.36, h * 0.2], [w * 1.0, low]])), ball('heat shield', o.second, [0, low], [w * 2.05, h * 0.16, w], 0, { weight: 1.2 }));
  else {
    pieces.push(panel('fins', o.second, flat([[w * 0.36, low + h * 0.36], [w * 0.5 + o.fins, low - h * 0.06], [w * 0.42 + o.fins * 0.5, low - h * 0.02], [w * 0.34, low + h * 0.05]]), { mirror: 'x', weight: 1.2 }));
    if (o.boosters > 0) pieces.push(tube('boosters', o.second, [[w * 0.78, low], [w * 0.78, h * 0.12]], w * 0.24, w * 0.24, { mirror: 'x', weight: 1.1 }), cone('booster tips', o.color, [w * 0.78, h * 0.12], [w * 0.78, h * 0.3], w * 0.24, { mirror: 'x', weight: 1.2 }), ball('booster flames', 'orange', [w * 0.78, low - 0.3], [w * 0.36, 0.7, w * 0.3], 0, { mirror: 'x', weight: 1.2, ...blink }));
    pieces.push(panel('body', o.color, flat([[-w * 0.36, low], [-w * 0.5, -h * 0.12], [-w * 0.47, h * 0.18], [-w * 0.3, h * 0.36], [w * 0.3, h * 0.36], [w * 0.47, h * 0.18], [w * 0.5, -h * 0.12], [w * 0.36, low]]), { weight: 1.1 }), panel('nose', o.second, flat([[-w * 0.32, h * 0.33], [-w * 0.2, h * 0.46], [0, h * 0.58], [w * 0.2, h * 0.46], [w * 0.32, h * 0.33]], 0.03), { weight: 1.3 }), panel('middle fin', o.second, flat([[-0.05, low + h * 0.24], [0.05, low + h * 0.24], [0.08, low - h * 0.05], [-0.08, low - h * 0.05]], 0.12), { weight: 1.6 }));
  }
  pieces.push(ring('window frame', 'gold', [0, h * (o.style === 'capsule' ? -0.08 : 0.14), 0.12], w * 0.24, 0.07, { weight: 1.7 }), ball('window', o.accent, [0, h * (o.style === 'capsule' ? -0.08 : 0.14), 0.14], [w * 0.36, w * 0.36, 0.08], 0, { weight: 1.8 }));
  if (o.style === 'capsule') pieces.push(ball('parachute', o.second, [0, h * 0.95], [w * 2.9, h * 0.42, w * 1.6]), tube('ropes', 'white', [[w * 1.3, h * 0.88], [w * 0.2, h * 0.2]], 0, 0, { mirror: 'x', weight: 1.5 }));
  return { pieces, head: { at: [0, h * 0.42, 0], size: w }, back: [0, h * 0.1, w * 0.5], hand: [w, 0, 0], ground: low };
}

/** Blades that turn, for windmills and turbines. */
export const rotor = (color: string, at: Point, radius: number, count: number, width = 0.16): Piece =>
  panel('blades', color, [[at[0] - width * 0.4, at[1] + radius * 0.1, at[2] ?? 0], [at[0] - width, at[1] + radius * 0.35, at[2] ?? 0], [at[0], at[1] + radius, at[2] ?? 0], [at[0] + width, at[1] + radius * 0.35, at[2] ?? 0], [at[0] + width * 0.4, at[1] + radius * 0.1, at[2] ?? 0]], { copies: { count, center: [at[0], at[1], at[2] ?? 0], angle: 360 }, move: spin(at, -1), weight: 1.3 });
