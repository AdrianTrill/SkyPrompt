// Fish and whales, bugs seen from above, animals with tentacles, and animals that run on two legs.
import type { Vec3 } from '../shape.ts';
import { limb } from './beast.ts';
import { eye } from './birds.ts';
import { ball, blob, cone, panel, ring, shade, smooth, strip, swing, toward, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

export const fishDefaults = {
  body: [2.8, 1.1], // length and height
  tail: 'fork', // fan, whale, round
  fin: 'small', // shark, long, spiky, none
  nose: 'none', // sword, bottle, horn, hammer
  coat: 'plain', // stripes, spots, belly
  pose: 'swim', // jump
  extra: 'none', // spout, water, bubbles, lantern
  color: 'orange',
  second: '', // fins and markings
  accent: 'white', // belly, eye
};
export type Fish = typeof fishDefaults;

type Outline = readonly (readonly [number, number])[];
// Compared with the length and the height of the body.
const TAILS: Record<string, Outline> = {
  fork: [[-0.46, 0.08], [-0.72, 0.56], [-0.66, 0.02], [-0.72, -0.52], [-0.46, -0.08]],
  fan: [[-0.45, 0.1], [-0.68, 0.62], [-0.9, 0.52], [-0.78, 0.02], [-0.9, -0.5], [-0.68, -0.6], [-0.45, -0.1]],
  round: [[-0.45, 0.12], [-0.66, 0.36], [-0.78, 0], [-0.66, -0.36], [-0.45, -0.12]],
  whale: [[-0.44, 0.05], [-0.6, 0.3], [-0.76, 0.72], [-0.7, 0.24], [-0.86, -0.06], [-0.62, 0.04], [-0.46, -0.08]],
};
const BACK_FINS: Record<string, Outline> = {
  small: [[0.06, 0.44], [-0.06, 0.78], [-0.2, 0.66], [-0.2, 0.36]],
  shark: [[0.12, 0.42], [0, 0.78], [-0.12, 1.04], [-0.1, 0.7], [-0.13, 0.4]],
  long: [[0.24, 0.36], [0.1, 0.72], [-0.2, 0.72], [-0.36, 0.42], [-0.34, 0.2]],
  spiky: [[0.24, 0.36], [0.18, 0.7], [0.08, 0.52], [0, 0.78], [-0.1, 0.54], [-0.2, 0.68], [-0.26, 0.3]],
};

export function fish(o: Fish): Model {
  const [w, h] = o.body as [number, number];
  const fins = o.second || shade(o.color, 0.8);
  const curve = o.pose === 'jump' ? 1.35 / w : 0; // how much the body bends
  const at = (x: number, y: number, z = 0): Vec3 => {
    if (!curve) return [x, y, z];
    const r = 1 / curve;
    const a = (x + 0.15 * w) * curve;
    return toward([0, 0], 14 + (Math.atan2((r + y) * Math.cos(a) - r, (r + y) * Math.sin(a) - 0.15 * w) * 180) / Math.PI, Math.hypot((r + y) * Math.sin(a) - 0.15 * w, (r + y) * Math.cos(a) - r), z);
  };
  const bend = (points: readonly (readonly [number, number])[], z = 0) => points.map(([x, y]) => at(x * w, y * h, z));
  const pieces: Piece[] = [];
  const wag = { move: swing(at(-0.46 * w, 0), 8) };
  const tail = TAILS[o.tail] ?? TAILS.fork!;
  pieces.push(panel('tail', o.tail === 'whale' ? o.color : fins, bend(tail), { ...wag, smooth: o.tail !== 'fork', weight: 1.1 }));
  const top = BACK_FINS[o.fin];
  if (top) pieces.push(panel('back fin', fins, bend(top), { weight: 1.1, smooth: o.fin === 'small' || o.fin === 'long' }));
  if (o.fin !== 'none' && o.fin !== 'shark') pieces.push(smooth('lower fin', fins, bend([[-0.02, -0.4], [-0.14, -0.76], [-0.3, -0.66], [-0.24, -0.3]])));
  if (o.nose === 'sword') pieces.push(cone('sword', fins, at(0.46 * w, 0), at(0.88 * w, 0.06 * h), 0.09 * h, { weight: 2 }));
  if (o.nose === 'horn') pieces.push(cone('horn', 'gold', at(0.42 * w, 0.12 * h), at(0.95 * w, 0.42 * h), 0.09 * h, { weight: 2 }));
  if (o.nose === 'hammer') pieces.push(ball('hammer', o.color, at(0.5 * w, 0), [0.24, h * 0.95, h * 0.5], 0, { weight: 1.4 }));
  const outline = [[0.5, -0.04], [0.42, 0.22], [0.24, 0.42], [0, 0.5], [-0.24, 0.34], [-0.48, 0.1], [-0.48, -0.1], [-0.24, -0.32], [0, -0.48], [0.26, -0.42], [0.44, -0.22]] as const;
  const bottle = [[0.57, -0.02], [0.66, -0.06], [0.66, -0.17], [0.54, -0.22], [0.44, -0.27]] as const, forehead = [[0.46, 0.06], [0.4, 0.3]] as const;
  pieces.push(panel('body', o.color, bend(o.nose === 'bottle' ? [...bottle.slice().reverse(), ...forehead, ...outline.slice(2, -1)] : outline), { smooth: true, weight: 1.2 }));
  if (o.coat === 'belly') pieces.push(panel('belly', o.accent, bend([[0.44, -0.16], [0.2, -0.16], [-0.1, -0.2], [-0.4, -0.1], [-0.22, -0.31], [0, -0.45], [0.26, -0.39]]), { smooth: true, weight: 1.2 }));
  if (o.coat === 'stripes') for (const x of [0.2, -0.05, -0.3]) pieces.push(panel('stripe', o.accent, bend([[x + 0.04, 0.42 - Math.abs(x) * 0.6], [x - 0.04, 0.42 - Math.abs(x) * 0.6], [x - 0.07, -0.02], [x - 0.04, -0.42 + Math.abs(x) * 0.6], [x + 0.04, -0.42 + Math.abs(x) * 0.6], [x + 0.03, 0]]), { smooth: true, weight: 1.4 }));
  if (o.coat === 'spots') for (const [x, y, r] of [[0.1, 0.24, 1], [-0.12, 0.12, 1.2], [0.04, -0.12, 1], [-0.28, -0.04, 0.9], [-0.1, -0.3, 0.8]] as const) pieces.push(blob('spot', fins, at(x * w, y * h), [h * 0.2 * r, h * 0.19 * r], 0, { weight: 1.3 }));
  pieces.push(panel('side fin', fins, bend([[0.16, -0.12], [0.0, -0.08], [-0.14, -0.36], [0.02, -0.3]], 0.14), { smooth: true, weight: 1.4, move: swing(at(0.1 * w, -0.1 * h, 0.14), 10) }));
  const r = Math.min(0.24 * h, 0.11 * w);
  pieces.push(...eye(at(0.33 * w, 0.12 * h), r, o.color === 'white'));
  // The mouth, and the grooves in the throat of a big whale.
  pieces.push(tube('mouth', o.color === 'white' ? 'red' : 'black', o.nose === 'bottle' ? bend([[0.65, -0.12], [0.52, -0.14], [0.4, -0.1]]) : bend([[0.475, -0.12], [0.41, -0.17], [0.35, -0.13]]), 0, 0, { weight: 1.6 }));
  if (o.tail === 'whale' && o.coat === 'belly' && o.nose === 'none' && o.fin === 'none') for (const k of [0, 1, 2]) pieces.push(tube('groove', shade(o.accent, 0.5), bend([[0.38 - k * 0.05, -0.23 - k * 0.055], [0.16, -0.26 - k * 0.06], [-0.04, -0.27 - k * 0.055]]), 0, 0, { weight: 1.5 }));
  if (o.tail === 'fan' || o.tail === 'round') for (const k of [-0.6, 0, 0.6]) pieces.push(tube('tail ray', shade(fins, 0.5), bend([[-0.54, k * 0.2], [o.tail === 'fan' ? -0.76 : -0.68, k * 0.6]]), 0, 0, { ...wag, weight: 1.4 }));
  if (o.extra === 'spout') for (const a of [60, 78, 102, 120]) pieces.push(tube('spout', 'cyan', [at(0.2 * w, 0.52 * h), toward(at(0.2 * w, 0.52 * h), a, 0.5), toward(at(0.2 * w, 0.66 * h), a < 90 ? a - 26 : a + 26, 0.72)], 0, 0, { weight: 1.8 }));
  if (o.extra === 'bubbles') for (const [x, y, r] of [[0.64, 0.3, 0.1], [0.72, 0.62, 0.14], [0.62, 0.95, 0.18]] as const) pieces.push(ring('bubble', 'cyan', [x * w, y * h], r * h, 0, { weight: 1.6, move: { type: 'slide', axis: [0, 1, 0], distance: 0.08 } }));
  if (o.extra === 'lantern') pieces.push(tube('rod', o.color, [at(0.24 * w, 0.42 * h), at(0.38 * w, 0.84 * h), at(0.62 * w, 0.66 * h)], 0, 0, { weight: 1.6 }), ball('light', 'yellow', at(0.64 * w, 0.58 * h), [0.2, 0.2, 0.14], 0, { weight: 2.4 }));
  if (o.extra === 'water' || o.pose === 'jump') {
    const low = Math.min(-0.62 * h, at(-0.72 * w, 0)[1] - 0.1);
    pieces.push(...[0, 1].map((k) => tube('water', k ? 'blue' : 'cyan', [-0.95, -0.6, -0.25, 0.1, 0.45, 0.8].map((x, i): Point => [(x + k * 0.1) * w * 0.8, low - k * 0.2 + (i % 2 ? 0.07 : -0.07)]), 0, 0, { weight: 1.5, move: { type: 'slide', axis: [1, 0, 0], distance: 0.12 } })));
  }
  return { pieces, head: { at: at(0.3 * w, 0.24 * h), size: h * 0.6 }, back: at(-0.02 * w, 0.46 * h), hand: at(0.5 * w, 0), ground: -h * 0.52 };
}

export const bugDefaults = {
  body: [0.7, 0.6, 0.6, 0.5, 1.0, 1.2], // width and height of every segment, from the head to the tail
  legs: [3, 1.1], // on each side, and their length
  claws: 'none', // crab, small
  feelers: 0.6,
  tail: 'none', // sting, fan
  coat: 'plain', // spots, stripes, split
  color: 'red',
  second: '', // legs, head
  accent: 'black', // markings
};
export type Bug = typeof bugDefaults;

export function bug(o: Bug): Model {
  const limbs = o.second || shade(o.color, 0.8);
  const pieces: Piece[] = [];
  const segments: { y: number; w: number; h: number }[] = [];
  let y = 0;
  for (let i = 0; i + 1 < o.body.length; i += 2) {
    const [w, h] = [o.body[i]!, o.body[i + 1]!];
    if (w <= 0 || h <= 0) break;
    y -= h * 0.44;
    segments.push({ y, w, h });
    y -= h * 0.44;
  }
  const last = segments.at(-1)!;
  const chest = segments.length > 2 ? segments[1]! : last;
  const [count, long] = o.legs as [number, number];
  for (let k = 0; k < Math.min(count, 6); k++) {
    const t = count > 1 ? k / (count - 1) : 0.5;
    const from: Point = [chest.w * 0.34, chest.y + chest.h * (0.36 - 0.72 * t), -0.06];
    const angle = 48 - 96 * t;
    const knee = toward(from, angle, long * 0.52);
    pieces.push(tube('legs', limbs, [from, [knee[0], knee[1] + 0.12, 0.02], toward(knee, angle - 34 + 12 * t, long * 0.62, -0.06)], 0.06, 0.04, { mirror: 'x', weight: 1.4, move: swing(from, 5, (k % 2) / 2) }));
  }
  const head = segments[0]!;
  if (o.claws !== 'none') {
    const big = o.claws === 'crab' ? 1 : 0.6;
    const elbow = toward([chest.w * 0.4, chest.y + chest.h * 0.36], 34, 0.62 * big);
    pieces.push(tube('arms', limbs, [[chest.w * 0.36, chest.y + chest.h * 0.3], elbow, toward(elbow, 84, 0.42 * big)], 0.09 * big, 0.09 * big, { mirror: 'x', weight: 1.3 }));
    const c = toward(elbow, 84, 0.72 * big);
    pieces.push(ball('claws', o.color, c, [0.62 * big, 0.66 * big, 0.3], -14, { mirror: 'x', weight: 1.3 }), panel('pincers', o.color, [toward(c, 118, 0.2 * big), toward(c, 108, 0.76 * big), toward(c, 86, 0.42 * big), toward(c, 58, 0.78 * big), toward(c, 38, 0.2 * big)], { mirror: 'x', weight: 1.4 }));
  }
  if (o.feelers > 0) pieces.push(tube('feelers', limbs, [[head.w * 0.2, head.y + head.h * 0.42], [head.w * 0.42, head.y + head.h * 0.5 + o.feelers * 0.5], [head.w * 0.9, head.y + head.h * 0.5 + o.feelers]], 0, 0, { mirror: 'x', weight: 1.8 }));
  if (o.tail === 'sting') {
    const root: Point = [0, last.y - last.h * 0.42];
    pieces.push(tube('tail', o.color, [root, [0.5, root[1] - 0.5], [1.15, root[1] - 0.3], [1.35, root[1] + 0.55], [1.0, root[1] + 1.05]], 0.2, 0.13, { weight: 1.3 }), cone('sting', o.accent, [1.0, root[1] + 1.02], [0.58, root[1] + 1.02], 0.14, { weight: 2 }));
  }
  if (o.tail === 'fan') pieces.push(...[-34, 0, 34].map((a) => ball('tail fan', o.color, toward([0, last.y - last.h * 0.5], a - 90, 0.32), [0.62, 0.32, 0.12], a - 90, { weight: 1.3 })));
  segments.forEach((s, i) => pieces.push(ball(i === 0 ? 'head' : 'body', i === 0 && segments.length > 1 ? limbs : o.color, [0, s.y], [s.w, s.h, Math.min(s.w, s.h) * 0.6], 0, { weight: 1.15 })));
  if (o.coat === 'spots') for (const [x, dy, r] of [[-0.24, 0.2, 1], [0.24, 0.2, 1], [-0.28, -0.12, 1], [0.28, -0.12, 1], [-0.13, -0.33, 0.8], [0.13, -0.33, 0.8]] as const) pieces.push(ball('spot', o.accent, [x * last.w, last.y + dy * last.h, last.w * 0.27], [last.w * 0.19 * r, last.w * 0.19 * r, 0.06], 0, { weight: 1.7 }));
  if (o.coat === 'spots' || o.coat === 'split') pieces.push(tube('wing line', o.accent, [[0, last.y + last.h * 0.46, last.w * 0.29], [0, last.y - last.h * 0.46, last.w * 0.29]], 0, 0, { weight: 2 }));
  if (o.coat === 'stripes') for (const k of [0.26, 0, -0.26]) pieces.push(ball('stripe', o.accent, [0, last.y + k * last.h, 0.06], [last.w * 1.02 * Math.sqrt(1 - (k * 1.8) ** 2), last.h * 0.12, last.w * 0.64], 0, { weight: 1.4 }));
  pieces.push(...eye([head.w * 0.24, head.y + head.h * 0.22, Math.min(head.w, head.h) * 0.36], Math.max(0.16, head.w * 0.3), false, { mirror: 'x' }));
  return { pieces, head: { at: [0, head.y, 0], size: head.w }, back: [0, last.y, 0.4], hand: [0, head.y + head.h, 0], ground: y };
}

export const octopusDefaults = {
  head: [1.5, 1.7], // width and height
  arms: [8, 1.5, 0.15], // number, length, radius
  spread: 1.2, // how far the arms reach to the sides, compared with the head
  curl: 0.35, // how much their tips curl, 0 for straight ones
  form: 'round', // bell, arrow
  eyes: 'big', // small, none
  color: 'purple',
  second: '', // arms
  accent: 'white',
};
export type Octopus = typeof octopusDefaults;

export function octopus(o: Octopus): Model {
  const [w, h] = o.head as [number, number];
  const [count, long, thick] = o.arms as [number, number, number];
  const arms = o.second || o.color;
  const pieces: Piece[] = [];
  const base = -h * 0.36;
  // Every arm sways on its own, so half of them hang behind the others.
  const order = Array.from({ length: Math.min(count, 12) }, (_, k) => k).sort((a, b) => (b % 2) - (a % 2));
  for (const k of order) {
    const t = count > 1 ? (2 * k) / (count - 1) - 1 : 0;
    const x = t * w * 0.38;
    const tip = t * w * 0.5 * o.spread * 1.5;
    const side = Math.sign(t) || 1;
    const line: Point[] = [[x, base + 0.1], [x + (tip - x) * 0.55, base - long * 0.42], [tip, base - long * 0.85]];
    if (o.curl > 0) line.push([tip + side * o.curl, base - long * 0.92], [tip + side * o.curl * 1.1, base - long * 0.92 + o.curl * 0.9]);
    else line.push([tip + (k % 2 ? 0.1 : -0.1), base - long * 1.15]);
    pieces.push(strip('arm', k % 2 ? shade(arms, 0.7) : arms, line.map(([a, b]) => [a, b, k % 2 ? -0.2 : 0]), line.map((_, i) => thick * (2.3 - (1.3 * i) / (line.length - 1))), { move: swing([x, base, 0], 5, (k % 4) / 4) }));
  }
  const z = 0.2;
  const up = (list: readonly (readonly [number, number])[]): Point[] => list.map(([a, b]) => [a, b, z]);
  if (o.form === 'bell') pieces.push(smooth('bell', o.color, up([[-w * 0.5, base + h * 0.12], [-w * 0.46, h * 0.1], [-w * 0.26, h * 0.42], [0, h * 0.5], [w * 0.26, h * 0.42], [w * 0.46, h * 0.1], [w * 0.5, base + h * 0.12], [w * 0.25, base + h * 0.02], [0, base + h * 0.1], [-w * 0.25, base + h * 0.02]])), tube('rim', o.accent, up([[-w * 0.45, base + h * 0.18], [-w * 0.22, base + h * 0.11], [0, base + h * 0.18], [w * 0.22, base + h * 0.11], [w * 0.45, base + h * 0.18]]), 0, 0, { weight: 1.8 }), ...[-0.24, 0, 0.24].map((x) => blob('bell spot', shade(o.color, 0.6), [x * w, h * (0.24 - Math.abs(x) * 0.5), z], [w * 0.12, h * 0.12], 0, { weight: 1.2 })));
  else if (o.form === 'arrow') pieces.push(panel('fins', shade(o.color, 0.8), up([[0, h * 0.76], [-w * 0.62, h * 0.22], [-w * 0.24, h * 0.06], [w * 0.24, h * 0.06], [w * 0.62, h * 0.22]])), blob('head', o.color, [0, 0, z], [w * 0.72, h * 1.02]));
  else pieces.push(smooth('head', o.color, up([[0, h * 0.52], [w * 0.34, h * 0.4], [w * 0.5, h * 0.1], [w * 0.4, -h * 0.2], [w * 0.4, -h * 0.42], [0, -h * 0.5], [-w * 0.4, -h * 0.42], [-w * 0.4, -h * 0.2], [-w * 0.5, h * 0.1], [-w * 0.34, h * 0.4]])));
  if (o.eyes !== 'none') {
    const r = o.eyes === 'big' ? 0.26 : 0.17;
    pieces.push(...eye([w * 0.2, base + h * 0.3, z], w * r, false, { mirror: 'x' }), tube('mouth', 'red', up([[-w * 0.12, base + h * 0.1], [0, base + h * 0.05], [w * 0.12, base + h * 0.1]]), 0, 0, { weight: 1.5 }));
  }
  return { pieces, head: { at: [0, h * 0.18, z], size: w * 0.95 }, back: [0, h * 0.5, z], hand: [w * 0.8 * o.spread, base - long * 0.6, 0], ground: base - long };
}

export const bipedDefaults = {
  body: [1.9, 1.05, 24], // length, height, angle
  legs: [1.3, 0.24],
  arms: [0.5, 0.1],
  neck: [0.6, 52, 0.28],
  head: 0.72,
  snout: [0.72, 0.24, -4],
  mouth: 'open', // closed
  tail: [2.1, -6], // length and angle
  extra: 'none', // spikes, sail, pouch, crest, ears
  color: 'green',
  second: '', // belly, spikes
  accent: 'white', // teeth and eye
};
export type Biped = typeof bipedDefaults;

export function biped(o: Biped): Model {
  const [w, h, tilt] = o.body as [number, number, number];
  const [long, girth] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const [jaw, thick, droop] = o.snout as [number, number, number];
  const [tail, sink] = o.tail as [number, number];
  const belly = o.second || shade(o.color, 0.8);
  const pieces: Piece[] = [];
  const on = (x: number, y: number): Vec3 => toward(toward([0, 0], tilt, x * w), tilt + 90, y * h);
  const hip = toward([0, 0], 180 + tilt, w * 0.2);
  const ground = -h * 0.3 - long;
  const leg = (name: string, color: string, dx: number) => {
    const root: Point = [hip[0] + dx, hip[1] - h * 0.06];
    pieces.push(limb(name, color, [[root[0], root[1]], [root[0] + long * 0.34, root[1] - long * 0.4], [root[0] - long * 0.06, ground + long * 0.3], [root[0] + long * 0.06, ground]], [h * 0.68, girth * 2.3, girth * 1.4, girth * 1.4], [long * 0.32, long * 0.13], 0));
  };
  leg('far leg', shade(o.color), 0.3);
  const end = toward(hip, 180 + sink, tail);
  const root = toward([0, 0], tilt + 16, w * 0.36);
  const nape = toward(root, lift, reach);
  const head = toward(nape, lift * 0.3, o.head * 0.3);
  if (o.extra === 'spikes' || o.extra === 'sail') {
    const spine: Vec3[] = [toward(nape, 120, slim * 0.9), toward(root, 112, h * 0.34), on(0, 0.46), toward(hip, 100, h * 0.4), toward(hip, 172, tail * 0.36)];
    if (o.extra === 'sail') pieces.push(smooth('sail', belly, [toward(spine[1]!, -70, 0.2), spine[1]!, toward(spine[1]!, 108, 0.7), toward(spine[2]!, 104, 1.15), toward(spine[3]!, 110, 0.8), spine[3]!, toward(spine[3]!, -80, 0.2)]), ...[1, 2, 3].map((i) => tube('sail ray', shade(belly, 0.5), [spine[i]!, toward(spine[i]!, 106, [0, 0.62, 0.98, 0.7][i]!)], 0, 0, { weight: 1.3 })));
    else spine.forEach((p, i) => pieces.push(panel('spike', belly, [toward(p, 10 + i * 12, 0.18), toward(p, 100 + i * 12, 0.42), toward(p, 190 + i * 12, 0.18)], { weight: 1.2 })));
  }
  pieces.push(strip('tail', o.color, [on(-0.2, 0.02), toward(hip, 180 + sink * 0.6, tail * 0.5), end].map(([x, y]): Point => [x, y, -0.16]), [h * 0.74, h * 0.4, 0.1], { move: swing([hip[0], hip[1], 0], 4) }));
  const away = (k: number, side: number, wide: number): Point => toward(toward(root, lift, reach * k), lift + side, slim * wide);
  pieces.push(smooth('body', o.color, [on(-0.48, 0), on(-0.36, 0.34), on(-0.04, 0.5), on(0.26, 0.42), away(0.6, 90, 1.25), away(1.1, 90, 1), away(1.1, -90, 1), away(0.4, -90, 1.4), on(0.5, -0.1), on(0.34, -0.4), on(0.02, -0.5), on(-0.32, -0.36)]));
  pieces.push(smooth('belly', belly, [away(0.8, -90, 0.95), away(0.7, -90, 0.5), on(0.4, 0.02), on(0.3, -0.16), on(0.06, -0.3), on(0.02, -0.47), on(0.33, -0.37), on(0.47, -0.1)]));
  const at = (ahead: number, up: number): Vec3 => toward(toward(head, droop, ahead), droop + 90, up);
  const [r, open] = [o.head, o.mouth === 'open'];
  const under = (ahead: number, up: number): Vec3 => { const p = toward(at(r * 0.06, -r * 0.2), droop - (open ? 17 : 2), ahead); return toward(p, droop - (open ? 17 : 2) + 90, up); };
  if (o.extra === 'crest') pieces.push(strip('crest', belly, [at(0.02, r * 0.3), at(-r * 0.7, r * 0.8), at(-r * 1.35, r * 0.86)], [0.36, 0.32, 0.18]));
  if (o.extra === 'ears' || o.extra === 'pouch') for (const far of [true, false]) pieces.push(blob(far ? 'far ear' : 'ear', far ? shade(o.color, 0.7) : o.color, at(-r * (far ? 0.02 : 0.24), r * 0.84), [r * 0.3, r * 0.86], far ? -4 : 12, { weight: 1.2 }));
  pieces.push(smooth('lower jaw', shade(o.color, 0.85), [under(-r * 0.3, r * 0.16), under(r * 0.2, 0), under(r * 0.26 + jaw * 0.5, 0), under(r * 0.26 + jaw * 0.9, thick * 0.14), under(r * 0.26 + jaw * 0.86, -thick * 0.7), under(r * 0.2, -thick * 0.95), under(-r * 0.24, -r * 0.2)], { weight: 1.2 }));
  if (open) for (let k = 0; k < 4; k++) pieces.push(panel('tooth', o.accent, [at(r * 0.4 + k * jaw * 0.24, -thick * 0.5), at(r * 0.46 + k * jaw * 0.24, -thick * 0.5 - 0.17), at(r * 0.52 + k * jaw * 0.24, -thick * 0.5)], { weight: 1.7 }));
  pieces.push(smooth('head', o.color, [at(-r * 0.52, 0), at(-r * 0.36, r * 0.42), at(0, r * 0.52), at(r * 0.3, r * 0.42), at(r * 0.42 + jaw * 0.4, thick * 0.84), at(r * 0.46 + jaw * 0.84, thick * 0.8), at(r * 0.46 + jaw, thick * 0.1), at(r * 0.4 + jaw * 0.9, -thick * 0.56), at(r * 0.3 + jaw * 0.3, -thick * 0.5), at(r * 0.04, -r * 0.3), at(-r * 0.34, -r * 0.4)], { weight: 1.25 }));
  pieces.push(...eye(at(r * 0.12, r * 0.18), r * 0.27), blob('nostril', 'black', at(r * 0.36 + jaw * 0.86, thick * 0.42), [0.07, 0.06], 0, { weight: 1.5 }));
  if (!open) pieces.push(tube('mouth', 'black', [at(r * 0.4 + jaw * 0.84, -thick * 0.3), at(r * 0.3 + jaw * 0.3, -thick * 0.36), at(r * 0.22, -thick * 0.16)], 0, 0, { weight: 1.5 }));
  if (o.extra === 'pouch') pieces.push(blob('joey', shade(o.color, 0.8), on(0.2, -0.3), [0.42, 0.46], 0, { weight: 1.2 }), blob('joey ears', shade(o.color, 0.8), on(0.3, -0.06), [0.13, 0.34], 0, { weight: 1.2 }), ...eye(on(0.24, -0.26), 0.13));
  leg('near leg', o.color, 0);
  const [reachArm, armThick] = o.arms as [number, number];
  const shoulder = toward([0, 0], tilt - 8, w * 0.34);
  if (reachArm > 0.05) { const elbow = toward(shoulder, -84, reachArm * 0.62); pieces.push(strip('arm', o.color, [shoulder, elbow, toward(elbow, 8, reachArm * 0.62)], [armThick * 3.2, armThick * 2.5, armThick * 1.7])); }
  return { pieces, head: { at: toward(head, 90, r * 0.1), size: r }, back: toward([0, 0], 96, h * 0.46), hand: at(r * 0.3 + jaw, 0), ground };
}

export const cubDefaults = {
  ears: 'round', // pointed, long, big, floppy, small, side, none
  coat: 'belly', // plain, patches, stripes
  nose: 'muzzle', // dot, pig, big, beak, none
  tail: 'none', // thin, bushy, curl
  pose: 'sit', // wave, hug, stand, cheer, ape
  mood: 'happy', // sad, angry, sleepy, surprised
  head: [1.9, 1.7], // width and height
  color: 'brown',
  second: 'tan', // belly, muzzle, inner ears. With patches also ears, arms and legs
  accent: 'black', // eyes, nose
};
export type Cub = typeof cubDefaults;

/** An animal that sits or stands and looks at the audience, like a teddy bear or a panda. */
export function cub(o: Cub): Model {
  const [w, h] = o.head as [number, number];
  const limbs = o.coat === 'patches' ? o.second : o.color;
  const light = o.coat === 'patches' ? o.color : o.second;
  const pieces: Piece[] = [];
  const both = { mirror: 'x' as const };
  const y = (o.pose === 'ape' ? 0.42 : 0.62) + h / 2; // the middle of the head
  if (o.tail === 'bushy') pieces.push(strip('tail', o.color, [[0.7, -1.3, -0.2], [1.6, -1.1, -0.2], [1.8, -0.2, -0.2], [1.5, 0.6, -0.2]], [0.36, 0.62, 0.7, 0.4], { move: swing([0.7, -1.3], 6) }), blob('tail tip', o.second, [1.46, 0.66, -0.2], [0.5, 0.56], 20, { move: swing([0.7, -1.3], 6) }));
  if (o.tail === 'thin' || o.tail === 'curl') { const line: Point[] = [[0.6, -1.35, -0.2], [1.5, -1.3, -0.2], [1.76, -0.5, -0.2], [1.6, 0.2, -0.2], ...(o.tail === 'curl' ? [[1.85, 0.5, -0.2], [2.14, 0.24, -0.2]] as Point[] : [])]; pieces.push(strip('tail', o.color, line, line.map((_, i) => 0.28 - 0.02 * i), { move: swing([0.6, -1.35], 6) })); }
  const inner = light === o.color ? shade(o.color, 0.65) : light;
  const ear = (at: Point, size: Point, hole: number, turn = 0, color = limbs) => pieces.push(blob('ears', color, at, size, turn, both), ...(hole ? [blob('inner ears', inner, at, [size[0] * hole, size[1] * hole], turn, { ...both, weight: 1.2 })] : []));
  switch (o.ears) {
    case 'round': ear([w * 0.38, y + h * 0.4], [w * 0.38, w * 0.38], o.coat === 'patches' ? 0 : 0.56); break;
    case 'small': ear([w * 0.36, y + h * 0.42], [w * 0.24, w * 0.26], 0, -20); break;
    case 'side': ear([w * 0.52, y], [w * 0.32, w * 0.36], 0.56, 0, o.color); break;
    case 'big': ear([w * 0.56, y + h * 0.28], [w * 0.54, w * 0.54], 0.62, 0, o.color); break;
    case 'pointed': pieces.push(panel('ears', o.color, [[w * 0.08, y + h * 0.42], [w * 0.4, y + h * 0.96], [w * 0.49, y + h * 0.12]], both), panel('inner ears', light, [[w * 0.21, y + h * 0.5], [w * 0.37, y + h * 0.79], [w * 0.41, y + h * 0.34]], { ...both, weight: 1.2 })); break;
    case 'long': ear([w * 0.24, y + h * 0.96], [w * 0.26, h * 1.1], 0, -8, o.color), pieces.push(blob('inner ears', inner, [w * 0.24, y + h * 0.96], [w * 0.13, h * 0.8], -8, { ...both, weight: 1.2 })); break;
  }
  const ape = o.pose === 'ape'; // on its fists, with huge shoulders
  const stands = o.pose === 'stand' || o.pose === 'hug';
  if (stands) pieces.push(blob('feet', limbs, [0.6, -2.02], [0.86, 0.44], 0, both), strip('legs', limbs, [[0.46, -1.0], [0.52, -1.92]], [0.76, 0.68], both));
  if (ape) pieces.push(blob('feet', limbs, [0.62, -1.76], [0.8, 0.4], 0, both), strip('legs', limbs, [[0.5, -1.0], [0.62, -1.68]], [0.86, 0.7], both), smooth('body', o.color, [[0, 1.0], [0.8, 0.96], [1.36, 0.5], [1.3, -0.1], [0.98, -0.8], [0.72, -1.3], [0, -1.42], [-0.72, -1.3], [-0.98, -0.8], [-1.3, -0.1], [-1.36, 0.5], [-0.8, 0.96]]), smooth('chest', o.second, [[0, 0.3], [0.7, 0.42], [0.92, 0.02], [0.5, -0.36], [0, -0.44], [-0.5, -0.36], [-0.92, 0.02], [-0.7, 0.42]]));
  else pieces.push(smooth('body', o.color, [[0, 0.7], [0.6, 0.5], [0.94, -0.1], [1.04, -0.76], [0.8, -1.4], [0, -1.62], [-0.8, -1.4], [-1.04, -0.76], [-0.94, -0.1], [-0.6, 0.5]]));
  if (o.coat === 'belly' && !ape) pieces.push(blob('belly', o.second, [0, -0.66], [1.32, 1.5], 0, { weight: 1.05 }));
  if (o.coat === 'stripes') for (const k of [0.16, -0.24, -0.64, -1.04]) pieces.push(smooth('stripe', o.second, [[0.9, k + 0.04], [0.34, k - 0.1], [0.86, k - 0.16]], { ...both, weight: 1.2 }));
  if (!stands && !ape) pieces.push(blob('legs', limbs, [0.78, -1.2], [1.0, 0.86], -24, both), blob('paws', limbs, [1.08, -1.46], [0.9, 0.9], 0, both), blob('pads', o.coat === 'patches' ? shade(o.second, 0.65) : light, [1.1, -1.5], [0.46, 0.42], 0, { ...both, weight: 1.2 }));
  // The arms: hanging, waving, or stretched out for a hug.
  const left: Point[] = ape ? [[1.02, 0.42], [1.72, -0.5], [1.6, -1.66]] : o.pose === 'hug' ? [[0.76, 0.16], [1.4, 0.16], [1.96, 0.5]] : [[0.74, 0.16], [1.2, -0.3], [1.02, -0.8]];
  const up: Point[] = [[0.76, 0.16, 0.2], [1.5, 0.34, 0.2], [1.84, 1.06, 0.2]];
  const right: Point[] = o.pose === 'wave' || o.pose === 'cheer' ? up : left;
  const wide = ape ? [0.86, 0.78, 0.66] : [0.56, 0.56, 0.5];
  if (ape) pieces.push(blob('fists', shade(o.second, 0.8), [1.54, -1.76], [0.84, 0.46], 0, both));
  if (o.pose === 'cheer') pieces.push(strip('arms', limbs, up, wide, { ...both, move: swing([0.8, 0.16, 0], 8) }));
  else if (right === left) pieces.push(strip('arms', limbs, left, wide, both));
  else pieces.push(strip('arm', limbs, left.map(([a, b]): Point => [-a, b]), wide), strip('arm', limbs, right, wide, { move: swing([0.8, 0.16, 0], 10) }));
  if (o.ears === 'floppy') pieces.push(smooth('head', o.color, headShape(w, h, y)), smooth('ears', shade(o.second, 0.85), [[w * 0.3, y + h * 0.46], [w * 0.5, y + h * 0.42], [w * 0.68, y], [w * 0.64, y - h * 0.38], [w * 0.48, y - h * 0.42], [w * 0.42, y - h * 0.06]], both));
  else pieces.push(smooth('head', o.color, headShape(w, h, y)));

  // The face
  const dot = (name: string, color: string, [a, b]: Point, size: Point, extra: Extra = {}, turn = 0) => pieces.push(blob(name, color, [a * w, y + b * h], [size[0] * w, size[1] * h], turn, { weight: 1.3, ...extra }));
  const line = (name: string, color: string, spots: readonly Point[], extra: Extra = {}) => pieces.push(tube(name, color, spots.map(([a, b]): Point => [a * w, y + b * h]), 0.04, 0.04, { weight: 1.6, ...extra }));
  if (o.coat === 'patches') dot('eye patches', o.second, [0.21, 0.06], [0.27, 0.36], both, 28);
  if (o.coat === 'stripes') pieces.push(...[[0, 0.42, 0.24], [0.13, 0.4, 0.2], [-0.13, 0.4, 0.2]].map(([a, b, c]) => panel('stripe', o.second, [[(a! - 0.035) * w, y + b! * h], [(a! + 0.035) * w, y + b! * h], [a! * w * 0.8, y + (b! - c!) * h]], { weight: 1.4 })), smooth('cheek stripe', o.second, [[w * 0.47, y + h * 0.04], [w * 0.3, y - h * 0.04], [w * 0.45, y - h * 0.08]], { ...both, weight: 1.4 }));
  const eyes = o.coat === 'patches' ? 'white' : o.accent;
  if (o.mood === 'sleepy') line('eyes', eyes, [[0.13, 0.11], [0.2, 0.05], [0.27, 0.11]], both);
  else {
    if (o.mood === 'surprised') dot('eye whites', 'white', [0.2, 0.1], [0.19, 0.24], both);
    dot('eyes', eyes, [0.2, 0.1], o.mood === 'surprised' || o.coat === 'patches' ? [0.1, 0.12] : [0.12, 0.16], both);
    if (o.coat !== 'patches') dot('shine', 'white', [0.215, 0.135], [0.04, 0.045], both);
  }
  if (o.mood === 'angry') line('brows', eyes, [[0.08, 0.19], [0.3, 0.31]], both);
  if (o.mood === 'sad') line('brows', eyes, [[0.09, 0.31], [0.29, 0.22]], both), dot('tear', 'cyan', [0.25, -0.08], [0.09, 0.15]);
  const low = -0.18;
  if (o.nose === 'muzzle') dot('muzzle', light, [0, low], [0.44, 0.38]);
  if (o.nose === 'pig') dot('snout', o.second, [0, low + 0.04], [0.38, 0.29]), dot('nostrils', o.accent, [0.075, low + 0.04], [0.08, 0.12], both);
  if (o.nose === 'big') dot('nose', o.accent, [0, low + 0.06], [0.24, 0.38]);
  if (o.nose === 'muzzle' || o.nose === 'dot') pieces.push(smooth('nose', o.accent, [[-w * 0.08, y + (low + 0.14) * h], [0, y + (low + 0.155) * h], [w * 0.08, y + (low + 0.14) * h], [0, y + (low + 0.03) * h]], { weight: 1.4 }));
  if (o.nose === 'beak') pieces.push(panel('beak', 'orange', [[-w * 0.17, y + (low + 0.08) * h], [0, y + (low + 0.19) * h], [w * 0.17, y + (low + 0.08) * h], [0, y + (low - 0.12) * h]], { weight: 1.4 }));
  else if (o.nose !== 'none') {
    const m = o.nose === 'big' ? low - 0.18 : o.nose === 'pig' ? low - 0.17 : low - 0.05;
    if (o.mood === 'surprised') dot('mouth', 'red', [0, m - 0.04], [0.11, 0.14]);
    else if (o.mood === 'sad' || o.mood === 'angry') line('mouth', 'red', [[-0.1, m - 0.07], [0, m - 0.01], [0.1, m - 0.07]]);
    else line('mouth', 'red', [[-0.12, m + 0.01], [0, m - 0.06], [0.12, m + 0.01]]);
  }
  const paw = right.at(-1)!;
  return { pieces, head: { at: [0, y + h * 0.5 - w * 0.36, 0], size: w * 0.8 }, back: [0, 0.4, 0], hand: [paw[0], paw[1], paw[2] ?? 0] as Vec3, ground: stands ? -2.24 : ape ? -1.98 : -1.91 };
}
const headShape = (w: number, h: number, y: number): Point[] => ([[0, 0.5], [0.3, 0.43], [0.48, 0.14], [0.47, -0.16], [0.28, -0.44], [0, -0.5], [-0.28, -0.44], [-0.47, -0.16], [-0.48, 0.14], [-0.3, 0.43]] as const).map(([x, v]): Point => [x * w, y + v * h]);
