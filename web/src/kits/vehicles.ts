// Everything that drives, sails or flies with an engine. Vehicles look right.
import type { Vec3 } from '../shape.ts';
import { ball, box, cone, panel, ring, shade, spin, tube, type Model, type Piece, type Point } from './pen.ts';

const flat = (points: readonly (readonly [number, number])[], z = 0, dy = 0): Point[] => points.map(([x, y]) => [x, y + dy, z]);

/** A wheel that rolls to the right: a tire, spokes and a hub. */
export function wheel(at: Point, radius: number, tire = 'silver', rim = 'white', spokes = 5): Piece[] {
  const [x, y, z = 0.3] = at;
  const turn = spin([x, y, z], -1);
  const thick = Math.max(0.1, radius * 0.3);
  return [
    ring('tire', tire, [x, y, z], radius - thick / 2, thick, { weight: 1.2 }),
    tube('spokes', rim, [[x, y, z], [x + radius - thick, y, z]], 0, 0, { copies: { count: spokes, center: [x, y, z], angle: 360 }, move: turn, weight: 1.6 }),
    ball('hub', rim, [x, y, z + 0.03], [radius * 0.36, radius * 0.36, 0.1], 0, { weight: 1.4 }),
  ];
}

export const carDefaults = {
  style: 'sedan', // sports, race, convertible, hatch, suv, van, bus, pickup, truck, limo, vintage, buggy
  wheels: [0.46, 2], // radius and number
  extra: 'none', // siren, sign, ladder, stripe, luggage, cross, mixer, cone, dump, tank, crane, logs, bed, wing, doubledecker, tree, surfboard
  color: 'red',
  second: '', // stripe, extra, box
  accent: 'cyan', // windows
};
export type Car = typeof carDefaults;

type Outline = readonly (readonly [number, number])[];
interface Body {
  body: Outline;
  windows: readonly Outline[];
  axles: readonly [number, number];
}
const CARS: Record<string, Body> = {
  sedan: { body: [[-2.1, 0], [-2.16, 0.55], [-1.55, 0.72], [-1.05, 1.28], [0.4, 1.3], [1, 0.76], [1.95, 0.6], [2.16, 0.3], [2.16, 0]], windows: [[[-1.2, 0.76], [-0.88, 1.16], [-0.32, 1.18], [-0.32, 0.76]], [[-0.2, 0.76], [-0.2, 1.18], [0.32, 1.18], [0.78, 0.76]]], axles: [-1.25, 1.3] },
  sports: { body: [[-2.15, 0.05], [-2.2, 0.5], [-1.7, 0.66], [-0.75, 1.04], [0.1, 1.06], [0.85, 0.66], [1.75, 0.48], [2.2, 0.22], [2.15, 0]], windows: [[[-0.82, 0.66], [-0.5, 0.94], [0.06, 0.95], [0.6, 0.64]]], axles: [-1.3, 1.32] },
  race: { body: [[-2.1, 0.1], [-2.1, 0.62], [-1.5, 0.62], [-0.9, 0.86], [-0.45, 0.88], [-0.3, 0.5], [0.4, 0.5], [2.1, 0.14], [2.1, 0]], windows: [], axles: [-1.35, 1.25] },
  convertible: { body: [[-2.1, 0], [-2.16, 0.62], [-1.2, 0.72], [-1.05, 0.52], [0.3, 0.52], [0.42, 0.72], [1.9, 0.6], [2.16, 0.3], [2.16, 0]], windows: [[[0.36, 0.72], [0.02, 1.2], [0.12, 1.22], [0.5, 0.72]]], axles: [-1.25, 1.3] },
  hatch: { body: [[-1.55, 0], [-1.66, 0.6], [-1.42, 1.36], [0.36, 1.42], [0.95, 0.82], [1.6, 0.64], [1.72, 0.3], [1.7, 0]], windows: [[[-1.3, 0.8], [-1.14, 1.26], [-0.42, 1.28], [-0.42, 0.8]], [[-0.3, 0.8], [-0.3, 1.28], [0.3, 1.28], [0.74, 0.8]]], axles: [-0.95, 1.0] },
  suv: { body: [[-2, 0.05], [-2.05, 0.8], [-1.85, 1.6], [0.45, 1.62], [0.98, 0.96], [1.95, 0.86], [2.1, 0.4], [2.05, 0.05]], windows: [[[-1.68, 0.96], [-1.55, 1.44], [-0.75, 1.46], [-0.75, 0.96]], [[-0.62, 0.96], [-0.62, 1.46], [0.36, 1.46], [0.76, 0.96]]], axles: [-1.2, 1.24] },
  van: { body: [[-2.1, 0], [-2.1, 1.75], [-1.95, 1.9], [0.85, 1.9], [1.55, 1], [2.1, 0.75], [2.2, 0.5], [2.2, 0]], windows: [[[0.2, 1], [0.2, 1.62], [0.75, 1.62], [1.25, 1]]], axles: [-1.3, 1.3] },
  bus: { body: [[-2.7, 0], [-2.7, 1.8], [-2.55, 1.98], [2.5, 1.98], [2.72, 1.6], [2.76, 0.5], [2.72, 0]], windows: [-2.4, -1.6, -0.8, 0, 0.8].map((x): Outline => [[x, 1.0], [x, 1.66], [x + 0.62, 1.66], [x + 0.62, 1.0]]).concat([[[1.62, 0.3], [1.62, 1.66], [2.36, 1.66], [2.5, 1], [2.5, 0.3]]]), axles: [-1.7, 1.65] },
  pickup: { body: [[-2.3, 0.1], [-2.3, 0.82], [-0.65, 0.82], [-0.55, 1.5], [0.45, 1.52], [0.95, 0.9], [2.05, 0.8], [2.2, 0.4], [2.15, 0.1]], windows: [[[-0.4, 0.9], [-0.36, 1.36], [0.38, 1.38], [0.74, 0.9]]], axles: [-1.45, 1.35] },
  truck: { body: [[1.0, 0.05], [1.0, 1.75], [1.85, 1.78], [2.3, 1.1], [2.45, 0.95], [2.5, 0.05]], windows: [[[1.4, 1.0], [1.4, 1.56], [1.8, 1.56], [2.14, 1.0]]], axles: [-1.6, 1.75] },
  limo: { body: [[-3.1, 0], [-3.16, 0.55], [-2.6, 0.72], [-2.1, 1.2], [1.5, 1.22], [2.1, 0.76], [3, 0.6], [3.2, 0.3], [3.2, 0]], windows: [-2.05, -1.15, -0.25, 0.65].map((x): Outline => [[x, 0.74], [x + 0.1, 1.1], [x + 0.78, 1.1], [x + 0.78, 0.74]]), axles: [-2.2, 2.3] },
  vintage: { body: [[-1.9, 0.1], [-1.95, 0.6], [-1.6, 0.8], [-1.55, 1.75], [0.25, 1.75], [0.32, 0.95], [1.65, 0.9], [1.75, 0.1]], windows: [[[-1.36, 0.98], [-1.36, 1.56], [-0.74, 1.56], [-0.74, 0.98]], [[-0.58, 0.98], [-0.58, 1.56], [0.08, 1.56], [0.08, 0.98]]], axles: [-1.15, 1.2] },
  buggy: { body: [[-1.7, 0.3], [-1.6, 0.75], [-0.9, 0.7], [-0.7, 0.45], [0.3, 0.45], [0.55, 0.72], [1.6, 0.6], [1.75, 0.3]], windows: [], axles: [-1.2, 1.2] },
};

export function car(o: Car): Model {
  const { body, windows, axles } = CARS[o.style] ?? CARS.sedan!;
  const [r, count] = o.wheels as [number, number];
  const second = o.second || 'white';
  const right = Math.max(...body.map(([x]) => x));
  const left = Math.min(...body.map(([x]) => x));
  const top = Math.max(...body.map(([, y]) => y));
  const roof = (body.find(([, y]) => y === top)![0] + body.findLast(([, y]) => y >= top - 0.06)![0]) / 2;
  const pieces: Piece[] = [];
  pieces.push(panel('far side', shade(o.color), flat(body, -0.4), { weight: 0.35 }));
  if (o.style === 'truck') cargo(o, second, pieces);
  pieces.push(panel('body', o.color, flat(body)));
  windows.forEach((w, i) => pieces.push(panel(i === 0 ? 'window' : `window ${i + 1}`, o.accent, flat(w, 0.05), { weight: 1.2 })));
  if (o.style === 'race') pieces.push(ball('helmet', second, [-0.12, 0.86, 0.06], [0.44, 0.44, 0.3], 0, { weight: 1.5 }), panel('rear wing', second, flat([[-2.25, 0.98], [-2.25, 1.16], [-1.5, 1.16], [-1.5, 0.98]]), { weight: 1.4 }), panel('front wing', second, flat([[1.7, -0.04], [1.7, 0.1], [2.4, 0.1], [2.4, -0.04]]), { weight: 1.4 }));
  if (o.style === 'buggy') pieces.push(tube('cage', second, [[-1.0, 0.72], [-0.75, 1.5], [0.2, 1.5], [0.6, 0.74]], 0.05, 0.05, { weight: 1.4 }));
  pieces.push(ball('headlight', 'yellow', [right - 0.12, 0.42, 0.06], [0.2, 0.24, 0.12], 0, { weight: 2 }), ball('tail light', 'red', [left + 0.1, 0.46, 0.06], [0.14, 0.22, 0.12], 0, { weight: 2 }));
  if (o.extra === 'siren') pieces.push(box('blue light', 'blue', [roof - 0.17, top + 0.13], [0.3, 0.22, 0.2], 0, { weight: 2 }), box('red light', 'red', [roof + 0.17, top + 0.13], [0.3, 0.22, 0.2], 0, { weight: 2 }));
  if (o.extra === 'siren' || o.extra === 'stripe') pieces.push(panel('stripe', second, flat([[left + 0.1, 0.44], [left + 0.1, 0.6], [right - 0.32, 0.56], [right - 0.32, 0.4]], 0.05), { weight: 1.3 }));
  if (o.extra === 'sign') pieces.push(box('sign', second, [roof, top + 0.16], [0.7, 0.26, 0.2], 0, { weight: 1.8 }), ...Array.from({ length: 9 }, (_, k) => box('check', second, [left + 0.4 + k * 0.42, 0.5 + (k % 2) * 0.11, 0.05], [0.2, 0.11, 0.06], 0, { weight: 1.4 })));
  if (o.extra === 'cross') pieces.push(box('cross', 'red', [-0.9, 1.25, 0.06], [0.2, 0.7, 0.06], 0, { weight: 1.7 }), box('cross bar', 'red', [-0.9, 1.25, 0.08], [0.7, 0.2, 0.06], 0, { weight: 1.7 }), box('siren', 'blue', [0.45, 2.02], [0.5, 0.22, 0.2], 0, { weight: 2 }));
  if (o.extra === 'luggage') pieces.push(box('luggage', second, [roof - 0.3, top + 0.2], [0.75, 0.32, 0.3], 0, { weight: 1.4 }), box('luggage', o.accent, [roof + 0.36, top + 0.16], [0.5, 0.24, 0.3], 0, { weight: 1.4 }));
  if (o.extra === 'tree') pieces.push(cone('fir tree', 'green', [roof - 0.75, top + 0.26], [roof + 1.1, top + 0.24], 0.36, { weight: 1.3 }), tube('trunk', 'brown', [[roof - 1.05, top + 0.26], [roof - 0.75, top + 0.26]], 0.08, 0.08, { weight: 1.4 }));
  if (o.extra === 'surfboard') pieces.push(ball('surfboard', second, [roof, top + 0.14], [2.3, 0.2, 0.34], 3, { weight: 1.5 }));
  if (o.extra === 'doubledecker') pieces.push(panel('upper deck', o.color, flat([[-2.7, 1.9], [-2.7, 3.2], [-2.5, 3.36], [2.4, 3.36], [2.66, 3.1], [2.7, 1.9]])), ...[-2.4, -1.6, -0.8, 0, 0.8, 1.6].map((x) => panel('upper window', o.accent, flat([[x, 2.36], [x, 3.0], [x + 0.62, 3.0], [x + 0.62, 2.36]], 0.05), { weight: 1.2 })));
  if (o.extra === 'wing') pieces.push(panel('spoiler', second, flat([[left - 0.05, 0.92], [left, 1.06], [left + 0.62, 1.06], [left + 0.62, 0.92]]), { weight: 1.5 }));
  if (o.extra === 'cone') pieces.push(cone('waffle cone', 'amber', [-0.8, 2.75], [-0.8, 1.9], 0.34, { weight: 1.3 }), ball('ice cream', 'pink', [-0.8, 2.92], [0.76, 0.62, 0.5], 0, { weight: 1.4 }), panel('awning', second, flat([[-1.75, 1.45], [-1.6, 1.68], [0.02, 1.68], [0.14, 1.45]], 0.06), { weight: 1.4 }));
  const near = [axles[0], axles[1], axles[0] + r * 2.15, axles[0] + r * 4.3].slice(0, Math.max(1, Math.min(4, count)));
  for (const x of near) pieces.push(...wheel([x, 0.02, 0.32], o.style === 'buggy' ? r * 1.35 : r));
  return { pieces, head: { at: [roof, top - 0.1, 0], size: 1.3 }, back: [o.style === 'convertible' || o.style === 'race' ? -0.4 : roof, o.style === 'convertible' ? 0.5 : top, 0], hand: [right, 0.6, 0], ground: -r };
}

function cargo(o: Car, color: string, pieces: Piece[]): void {
  pieces.push(box('frame', 'silver', [-0.7, 0.12], [3.6, 0.16, 0.5]));
  switch (o.extra) {
    case 'mixer': pieces.push(ball('drum', color, [-0.75, 1.25], [2.7, 1.55, 1.2], 14, { weight: 1.1 }), ...[-0.5, 0, 0.5].map((k) => tube('drum stripe', o.color, [[-0.75 + k - 0.18, 1.95 + k * 0.25, 0.3], [-0.72 + k, 1.25 + k * 0.25, 0.64], [-0.5 + k, 0.56 + k * 0.25, 0.3]], 0.05, 0.05, { weight: 1.5 }))); break;
    case 'dump': pieces.push(panel('dump bed', color, flat([[-2.6, 0.95], [-2.35, 0.3], [0.75, 0.3], [0.85, 1.5], [-0.2, 1.35]])), panel('load', 'tan', flat([[-2.4, 1.0], [-1.6, 1.55], [-0.6, 1.9], [0.2, 1.66], [0.7, 1.42], [-0.2, 1.36]], -0.05), { smooth: true })); break;
    case 'tank': pieces.push(tube('tank', color, [[-2.5, 1.05], [0.8, 1.05]], 0.72), ball('tank end', color, [-2.5, 1.05], [0.4, 1.44, 1.4]), ball('tank end', color, [0.8, 1.05], [0.36, 1.44, 1.4])); break;
    case 'crane': pieces.push(box('base', color, [-1.2, 0.5], [1.4, 0.6, 0.6]), tube('arm', 'yellow', [[-1.4, 0.7], [1.6, 3.1]], 0.13, 0.09, { weight: 1.4 }), tube('cable', 'white', [[1.6, 3.1], [1.6, 2.1]], 0, 0, { weight: 1.6 }), ring('hook', 'white', [1.6, 1.94], 0.15, 0.05, { arc: [-180, 90], weight: 2 })); break;
    case 'logs': for (const [x, y] of [[-0.8, 0.5], [-0.8, 0.95], [-0.8, 1.4]] as const) pieces.push(tube('log', y > 0.9 && y < 1 ? 'tan' : 'brown', [[x - 1.75, y], [x + 1.6, y]], 0.22)); break;
    case 'ladder': pieces.push(panel('box', color === 'white' ? o.color : color, flat([[-2.6, 0.25], [-2.6, 1.4], [0.85, 1.4], [0.85, 0.25]])), tube('ladder', 'white', [[-2.6, 1.62], [1.5, 2.12]], 0, 0, { copies: { count: 2, step: [0, 0.24, 0] }, weight: 1.8 }), tube('rungs', 'white', [[-2.4, 1.66], [-2.4, 1.88]], 0, 0, { copies: { count: 11, step: [0.38, 0.046, 0] }, weight: 1.6 }), box('siren', 'blue', [1.4, 1.92], [0.4, 0.22, 0.2], 0, { weight: 2 }), panel('shutters', 'white', flat([[-2.3, 0.5], [-2.3, 1.1], [-0.9, 1.1], [-0.9, 0.5]], 0.05))); break;
    case 'bed': pieces.push(panel('flatbed', color, flat([[-2.6, 0.2], [-2.6, 0.46], [0.9, 0.46], [0.9, 0.2]]))); break;
    default: pieces.push(panel('box', color, flat([[-2.7, 0.22], [-2.7, 2.15], [0.88, 2.15], [0.88, 0.22]])), panel('far box', shade(color), flat([[-2.7, 0.22], [-2.7, 2.15], [0.88, 2.15], [0.88, 0.22]], -0.6), { weight: 0.3 }));
  }
}

export const trainDefaults = {
  style: 'steam', // bullet, tram
  wagons: 1,
  color: 'crimson',
  second: 'gold',
  accent: 'cyan', // windows
};
export type Train = typeof trainDefaults;

export function train(o: Train): Model {
  const pieces: Piece[] = [];
  const wagons = Math.min(3, Math.max(0, Math.round(o.wagons)));
  const windows = (from: number, count: number, y: number, step = 0.62) => panel('windows', o.accent, flat([[from, y], [from, y + 0.46], [from + step * 0.68, y + 0.46], [from + step * 0.68, y]], 0.05), { copies: { count, step: [step, 0, 0] }, weight: 1.2 });
  if (o.style === 'steam') {
    pieces.push(tube('boiler', o.color, [[-0.5, 0.95], [1.75, 0.95]], 0.5), ball('front', o.second, [1.78, 0.95], [0.24, 0.96, 0.9], 0, { weight: 1.3 }), panel('cabin', o.color, flat([[-1.7, 0.3], [-1.7, 2.1], [-0.5, 2.1], [-0.5, 0.3]], 0.2)), panel('roof', o.second, flat([[-1.9, 2.08], [-1.8, 2.3], [-0.4, 2.3], [-0.3, 2.08]], 0.2), { weight: 1.2 }), panel('cabin window', o.accent, flat([[-1.4, 1.25], [-1.4, 1.85], [-0.8, 1.85], [-0.8, 1.25]], 0.26), { weight: 1.3 }));
    pieces.push(tube('chimney', o.second, [[1.3, 1.42], [1.3, 2.1]], 0.14, 0.26, { weight: 1.3 }), ball('dome', o.second, [0.45, 1.5], [0.5, 0.46, 0.4], 0, { weight: 1.3 }), panel('cowcatcher', o.second, flat([[1.7, 0.42], [2.4, -0.2], [1.7, -0.2]]), { weight: 1.3 }), ball('lamp', 'yellow', [1.98, 1.36], [0.24, 0.24, 0.2], 0, { weight: 2 }));
    for (const [x, y, s] of [[1.15, 2.5, 0.5], [0.72, 2.92, 0.68], [0.08, 3.2, 0.85]] as const) pieces.push(ball('smoke', 'white', [x, y], [s * 1.2, s * 0.85, s * 0.6], 0, { weight: 0.8, move: { type: 'pulse', growth: 0.12, start: s % 1 } }));
    for (const x of [-1.15, -0.2, 0.75]) pieces.push(...wheel([x, 0.1, 0.34], 0.42, 'silver', o.second, 6));
    pieces.push(...wheel([1.5, -0.08, 0.34], 0.24, 'silver', o.second, 4), tube('rod', 'white', [[-1.15, 0.0, 0.42], [0.75, 0.0, 0.42]], 0.04, 0.04, { weight: 1.5 }));
  } else if (o.style === 'bullet') {
    pieces.push(panel('train', o.color, flat([[-3, 0.1], [-3, 1.5], [1.2, 1.5], [2.2, 1.2], [3.1, 0.55], [3.2, 0.25], [3, 0.1]])), panel('stripe', o.second, flat([[-3, 0.5], [-3, 0.68], [2.9, 0.58], [3.1, 0.46]], 0.05), { weight: 1.3 }), windows(-2.7, 7, 0.86, 0.56), panel('front window', o.accent, flat([[1.5, 0.95], [1.5, 1.32], [2.1, 1.14], [2.4, 0.92]], 0.05), { weight: 1.3 }));
    for (const x of [-2.4, -1.7, 1.2, 1.9]) pieces.push(ring('wheel', 'silver', [x, 0.02, 0.2], 0.18, 0.08, { weight: 1.3 }));
  } else {
    pieces.push(panel('tram', o.color, flat([[-2.3, 0.1], [-2.4, 0.9], [-2.2, 1.8], [2.2, 1.8], [2.4, 0.9], [2.3, 0.1]])), panel('lower part', o.second, flat([[-2.32, 0.12], [-2.38, 0.78], [2.38, 0.78], [2.32, 0.12]], 0.04)), windows(-2.05, 6, 1.02, 0.7), tube('pole', 'white', [[-0.4, 1.8], [0.3, 2.4], [-0.3, 2.9]], 0, 0, { weight: 1.8 }), tube('wire', 'silver', [[-3, 2.92], [3, 2.92]], 0, 0, { weight: 1.2 }), ball('lamp', 'yellow', [2.34, 0.95, 0.1], [0.24, 0.24, 0.16], 0, { weight: 2 }));
    for (const x of [-1.4, 1.4]) pieces.push(...wheel([x, 0.04, 0.25], 0.3, 'silver', 'white', 4));
  }
  for (let k = 0; k < wagons; k++) {
    const x = (o.style === 'steam' ? -3.2 : -4.6) - k * 2.5;
    pieces.push(panel('wagon', k % 2 ? o.second : o.color, flat([[x - 1.1, 0.25], [x - 1.1, 1.6], [x + 1.1, 1.6], [x + 1.1, 0.25]])), windows(x - 0.85, 3, 0.85, 0.66), tube('coupling', 'white', [[x + 1.1, 0.4], [x + 1.4, 0.4]], 0.05), ...wheel([x - 0.65, 0.05, 0.3], 0.3, 'silver', 'white', 4), ...wheel([x + 0.65, 0.05, 0.3], 0.3, 'silver', 'white', 4));
  }
  pieces.push(tube('rail', 'grey', [[-2.6 - wagons * 2.4, -0.36], [2.9, -0.36]], 0, 0, { weight: 1.4 }));
  return { pieces, head: { at: [-1.1, 2.1, 0], size: 1.2 }, back: [-1.1, 2.3, 0], hand: [2.2, 1, 0], ground: -0.4 };
}

export const cycleDefaults = {
  style: 'bicycle', // motorcycle, moped, unicycle, trike
  wheels: 0.8,
  extra: 'none', // basket, rider
  color: 'red',
  second: 'white',
  accent: 'gold',
};
export type Cycle = typeof cycleDefaults;

export function cycle(o: Cycle): Model {
  const r = o.wheels;
  const pieces: Piece[] = [];
  const line = (name: string, points: Point[], thick = 0.05, color = o.color) => tube(name, color, points, thick, thick, { weight: 1.5 });
  const [back, front]: [Vec3, Vec3] = [[-1.25, 0, 0], [1.25, 0, 0]];
  let seat: Vec3 = [-0.5, 1.25, 0];
  if (o.style === 'unicycle') {
    pieces.push(...wheel([0, 0, 0], r, 'silver', o.second, 8), line('fork', [[0, 0, 0.15], [0, r + 0.75, 0.15]]), ball('seat', o.accent, [0, r + 0.82], [0.7, 0.22, 0.3], 0, { weight: 1.6 }), line('pedals', [[-0.3, -0.16, 0.2], [0.3, 0.16, 0.2]], 0.05, o.accent));
    seat = [0, r + 0.9, 0];
  } else if (o.style === 'bicycle' || o.style === 'trike') {
    pieces.push(...wheel(back, r, 'silver', o.second, 10), ...wheel(front, r, 'silver', o.second, 10));
    if (o.style === 'trike') pieces.push(...wheel([-0.75, -0.2, 0.5], r * 0.75, 'silver', o.second, 8));
    const crank: Point = [-0.15, -0.05, 0.05];
    pieces.push(line('frame', [back, [-0.52, 1.05], [0.85, 0.98]]), line('lower frame', [crank, [0.9, 0.86]]), line('seat tube', [crank, [-0.58, 1.2]]), line('chain stay', [back, crank]), line('fork', [front, [0.82, 1.3]]), line('handlebar', [[0.82, 1.3], [1.02, 1.42], [1.22, 1.3]], 0.05, o.accent), ball('saddle', o.accent, [-0.62, 1.28], [0.62, 0.17, 0.24], 0, { weight: 1.8 }), ring('chain wheel', o.accent, crank, 0.2, 0.06, { weight: 1.7 }), line('pedals', [[-0.4, -0.2, 0.12], [0.1, 0.1, 0.12]], 0.04, o.accent));
    if (o.extra === 'basket') pieces.push(panel('basket', 'tan', flat([[1.1, 1.0], [1.02, 1.5], [1.75, 1.5], [1.62, 1.0]], 0.1), { weight: 1.4 }), ball('flowers', 'pink', [1.38, 1.62, 0.1], [0.7, 0.36, 0.3], 0, { weight: 1.5 }));
    seat = [-0.6, 1.36, 0];
  } else if (o.style === 'moped') {
    pieces.push(...wheel([-1.1, 0, 0.1], r * 0.62, 'silver', o.second, 6), ...wheel([1.15, 0, 0.1], r * 0.62, 'silver', o.second, 6), panel('body', o.color, flat([[-1.75, 0.35], [-1.6, 0.95], [-0.35, 0.98], [-0.2, 0.22], [0.62, 0.22], [0.98, 1.4], [1.22, 1.42], [0.95, 0.1], [0.6, -0.08], [-0.5, -0.08], [-0.75, 0.3]], 0.05), { smooth: false }), ball('seat', o.accent, [-0.95, 1.08, 0.05], [1.2, 0.26, 0.4], 0, { weight: 1.5 }), line('handlebar', [[1.1, 1.4], [0.86, 1.7], [0.6, 1.66]], 0.06, o.second), ball('headlight', 'yellow', [1.28, 1.3, 0.06], [0.3, 0.32, 0.2], 0, { weight: 2 }), ball('fender', o.color, [1.2, 0.3, 0.12], [0.95, 0.36, 0.2], -14));
    seat = [-0.9, 1.2, 0];
  } else {
    pieces.push(...wheel([-1.35, 0, 0], r * 0.86, 'silver', o.second, 7), ...wheel([1.45, 0, 0], r * 0.86, 'silver', o.second, 7), ball('tank', o.color, [0.12, 1.0], [1.3, 0.56, 0.5], 6, { weight: 1.2 }), ball('seat', o.accent, [-0.85, 0.95], [1.2, 0.28, 0.4], -4, { weight: 1.3 }), ball('engine', o.second, [0, 0.28], [0.95, 0.72, 0.5], 0, { weight: 1.2 }), line('fork', [[1.45, 0, 0.1], [0.86, 1.3, 0.1]], 0.07, o.second), line('handlebar', [[0.86, 1.3], [0.62, 1.52], [0.3, 1.46]], 0.06, o.accent), ball('headlight', 'yellow', [1.05, 1.14], [0.36, 0.36, 0.3], 0, { weight: 2 }), line('exhaust', [[0, 0, 0.2], [-0.8, -0.12, 0.25], [-1.75, 0.1, 0.25]], 0.09, o.second), line('frame', [[-1.35, 0, 0.12], [-0.3, 0.6, 0.12]], 0.07), ball('rear fender', o.color, [-1.5, 0.72], [0.8, 0.22, 0.3], -24));
    seat = [-0.7, 1.08, 0];
  }
  return { pieces, head: { at: [0.9, 1.4, 0], size: 0.6 }, back: seat, hand: [0.9, 1.4, 0], ground: -r };
}
