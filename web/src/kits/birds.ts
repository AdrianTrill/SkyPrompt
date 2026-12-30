// Birds that stand or swim, seen from the side, and everything that spreads its wings towards the audience.
import type { Vec3 } from '../shape.ts';
import { ball, cone, panel, shade, swing, toward, tube, type Model, type Piece, type Point } from './pen.ts';

export const birdDefaults = {
  body: [1.5, 1.0, 22], // length, height, angle
  neck: [0.3, 60, 0.2], // length, angle, radius. A long one bends like an S
  head: 0.56,
  beak: 'cone', // hook, long, flat, huge, pouch, down
  bill: 0.42, // length of the beak
  tail: 'short', // long, fan, rooster, fork, none
  legs: 0.6, // 0 for swimming
  crest: 'none', // comb, plume, tuft
  color: 'sky',
  second: '', // wing
  accent: 'orange', // beak and legs
  third: '', // belly, tail
};
export type Bird = typeof birdDefaults;

export function bird(o: Bird): Model {
  const [w, h, tilt] = o.body as [number, number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const wing = o.second || shade(o.color, 0.8);
  const rear = o.third || wing;
  const pieces: Piece[] = [];
  const ground = -h * 0.5 - o.legs;
  const tail = toward([0, 0], 180 + tilt, w * 0.44);
  if (o.tail === 'fan')
    for (let k = 0; k < 11; k++) {
      const a = 14 + k * 15.2;
      pieces.push(ball('tail feather', k % 2 ? rear : wing, toward([-0.1, 0], a, h * 1.25, -0.3), [h * 1.35, h * 0.34, 0.1], a), ball('eye spot', 'gold', toward([-0.1, 0], a, h * 1.72, -0.2), [h * 0.22, h * 0.2, 0.08], a, { weight: 1.5 }));
    }
  if (o.tail === 'short') pieces.push(panel('tail', rear, [toward(tail, 90, h * 0.12), toward(tail, 176 + tilt, 0.74), toward(tail, 184 + tilt, 0.82), toward(tail, 262, h * 0.24)], { weight: 1.2 }));
  if (o.tail === 'long') pieces.push(panel('tail', rear, [toward(tail, 100, 0.16), toward(tail, 186 + tilt * 0.8, 1.5), toward(tail, 193 + tilt * 0.8, 1.62), toward(tail, 262, 0.14)], { weight: 1.2 }));
  if (o.tail === 'fork') pieces.push(panel('tail', rear, [toward(tail, 100, 0.1), toward(tail, 172 + tilt, 1.15), toward(tail, 184 + tilt, 0.6), toward(tail, 198 + tilt, 1.15), toward(tail, 262, 0.1)], { weight: 1.2 }));
  if (o.tail === 'rooster')
    ['green', 'teal', rear, 'red'].forEach((color, k) => pieces.push(tube('tail feather', color, [tail, toward(tail, 118 + k * 12, 0.8 + k * 0.05), toward(tail, 158 + k * 11, 1.25), toward(tail, 186 + k * 9, 1.28 - k * 0.08)], 0.09, 0.07, { weight: 1.3 })));
  if (o.legs > 0.02)
    for (const [z, x] of [[-0.16, 0.16], [0.16, -0.06]] as const) {
      pieces.push(tube(z > 0 ? 'near leg' : 'far leg', z > 0 ? o.accent : shade(o.accent), [[x, -h * 0.36, z], [x, ground, z]], 0.05, 0.05, { weight: 1.4 }));
      pieces.push(tube('foot', z > 0 ? o.accent : shade(o.accent), [[x - 0.08, ground, z], [x + 0.3, ground, z]], 0.04, 0.04, { weight: 1.4 }));
    }
  pieces.push(ball('body', o.color, [0, 0], [w, h, h * 0.8], tilt));
  if (o.third) pieces.push(ball('belly', o.third, [w * 0.1, -h * 0.16, h * 0.14], [w * 0.62, h * 0.6, h * 0.62], tilt));
  const root = toward([0, 0], tilt + 24, w * 0.34);
  const long = reach > 0.75;
  const nape = toward(root, lift, reach);
  const bend: Point[] = long ? [root, toward(root, lift - 34, reach * 0.36), toward(root, lift + 14, reach * 0.66), nape] : [toward(root, lift + 180, 0.05), nape];
  if (reach > 0.05) pieces.push(tube('neck', o.color, bend, slim * (long ? 1.25 : 1.7), slim, { weight: 1.2 }));
  const head = toward(nape, long ? 20 : lift, o.head * 0.3);
  pieces.push(ball('head', o.color, head, [o.head * 1.06, o.head * 0.96, o.head * 0.82], 0, { weight: 1.5 }));
  const mouth: Vec3 = [head[0] + o.head * 0.4, head[1] - o.head * 0.04, 0];
  const b = o.bill;
  switch (o.beak) {
    case 'hook': pieces.push(cone('beak', o.accent, [mouth[0], mouth[1] + 0.03], [mouth[0] + b, mouth[1] - 0.04], o.head * 0.25, { weight: 1.8 }), cone('beak tip', o.accent, [mouth[0] + b * 0.72, mouth[1] + 0.02], [mouth[0] + b * 0.86, mouth[1] - b * 0.55], o.head * 0.13, { weight: 2 })); break;
    case 'long': pieces.push(cone('beak', o.accent, mouth, [mouth[0] + b * 0.98, mouth[1] - b * 0.2], o.head * 0.16, { weight: 1.8 })); break;
    case 'down': pieces.push(tube('beak', o.accent, [mouth, [mouth[0] + b * 0.6, mouth[1] - b * 0.08], [mouth[0] + b * 0.86, mouth[1] - b * 0.72]], o.head * 0.17, 0.04, { weight: 1.8 })); break;
    case 'flat': pieces.push(ball('beak', o.accent, [mouth[0] + b * 0.4, mouth[1] - 0.02], [b * 1.05, o.head * 0.26, o.head * 0.5], -6, { weight: 1.8 })); break;
    case 'huge': pieces.push(panel('beak', o.accent, [[mouth[0] - 0.02, mouth[1] + o.head * 0.3], [mouth[0] + b * 0.6, mouth[1] + o.head * 0.4], [mouth[0] + b * 1.05, mouth[1] - o.head * 0.1], [mouth[0] + b * 0.9, mouth[1] - o.head * 0.3], [mouth[0] + b * 0.4, mouth[1] - o.head * 0.12], [mouth[0] - 0.02, mouth[1] - o.head * 0.24]], { smooth: true, weight: 1.8 }), ball('beak tip', 'black', [mouth[0] + b * 0.96, mouth[1] - o.head * 0.12, 0.06], [b * 0.2, o.head * 0.36, 0.1], 20, { weight: 1.8 })); break;
    case 'pouch': pieces.push(cone('beak', o.accent, [mouth[0], mouth[1] + 0.05], [mouth[0] + b, mouth[1] - b * 0.18], o.head * 0.14, { weight: 1.8 }), panel('pouch', 'amber', [[mouth[0], mouth[1] - 0.04], [mouth[0] + b * 0.95, mouth[1] - b * 0.2], [mouth[0] + b * 0.55, mouth[1] - b * 0.55], [mouth[0] + b * 0.1, mouth[1] - b * 0.42]], { smooth: true, weight: 1.6 })); break;
    default: pieces.push(cone('beak', o.accent, mouth, [mouth[0] + b, mouth[1] - b * 0.12], o.head * 0.21, { weight: 1.8 }));
  }
  pieces.push(ball('eye', o.color === 'white' ? 'black' : 'white', [head[0] + o.head * 0.16, head[1] + o.head * 0.14, o.head * 0.38], [o.head * 0.19, o.head * 0.19, 0.06], 0, { weight: 3 }));
  if (o.crest === 'comb') pieces.push(...[-0.24, 0, 0.24].map((k) => ball('comb', 'red', [head[0] + k * o.head, head[1] + o.head * (0.58 - Math.abs(k) * 0.4)], [o.head * 0.3, o.head * 0.36, 0.12], 0, { weight: 1.7 })), ball('wattle', 'red', [mouth[0] + 0.02, mouth[1] - o.head * 0.42], [o.head * 0.22, o.head * 0.4, 0.12], 0, { weight: 1.7 }));
  if (o.crest === 'plume') for (const a of [62, 90, 118]) pieces.push(tube('plume', wing, [toward(head, a, o.head * 0.42), toward(head, a, o.head * 0.95)], 0, 0, { weight: 2 }), ball('plume tip', o.accent, toward(head, a, o.head * 1.05), [0.13, 0.13, 0.08], 0, { weight: 2 }));
  if (o.crest === 'tuft') pieces.push(panel('crest', o.accent, [toward(head, 50, o.head * 0.4), toward(head, 100, o.head * 1.1), toward(head, 135, o.head * 1.25), toward(head, 158, o.head * 0.45)], { weight: 1.7 }));
  pieces.push(ball('wing', wing, [-w * 0.08, h * 0.03, h * 0.36], [w * 0.74, h * 0.56, h * 0.22], tilt - 4, { weight: 1.2 }));
  return { pieces, head: { at: head, size: o.head }, back: [-w * 0.05, h * 0.46, 0], hand: [mouth[0] + b * 0.6, mouth[1], 0], ground: o.legs > 0.02 ? ground : -h * 0.4 };
}

export const flyerDefaults = {
  wings: 'feather', // bat, dragon, butterfly, moth, bee, dragonfly, angel
  span: 2.4, // of one wing
  body: [0.55, 1.3],
  head: 0.5,
  face: 'beak', // bird, ears, horns, feelers, none
  tail: 'fan', // none, long, spade, fork
  flap: 12, // degrees
  coat: 'plain', // stripes, spots
  color: 'brown',
  second: '', // wings
  accent: 'gold',
};
export type Flyer = typeof flyerDefaults;

export const WINGS: Record<string, readonly (readonly [number, number])[]> = {
  feather: [[0.08, 0.36], [0.36, 0.62], [0.62, 0.66], [1, 0.34], [0.95, 0.14], [0.86, 0.12], [0.8, -0.06], [0.68, -0.05], [0.6, -0.22], [0.44, -0.18], [0.34, -0.32], [0.08, -0.34]],
  angel: [[0.08, 0.2], [0.3, 0.95], [0.62, 1.2], [0.98, 0.98], [0.9, 0.62], [0.94, 0.3], [0.76, 0.16], [0.76, -0.14], [0.56, -0.2], [0.5, -0.46], [0.28, -0.4], [0.1, -0.3]],
  bat: [[0.08, 0.3], [0.28, 0.52], [0.5, 0.92], [1, 0.5], [0.96, -0.3], [0.76, 0], [0.6, -0.44], [0.44, -0.1], [0.28, -0.5], [0.08, -0.24]],
  dragon: [[0.08, 0.34], [0.3, 0.86], [0.42, 1.18], [0.72, 1.02], [1, 0.5], [0.98, -0.12], [0.8, 0.12], [0.68, -0.34], [0.5, 0], [0.36, -0.44], [0.24, -0.08], [0.08, -0.2]],
};

export function flyer(o: Flyer): Model {
  const [w, h] = o.body as [number, number];
  const s = o.span;
  const wing = o.second || shade(o.color, 0.85);
  const pieces: Piece[] = [];
  const root: Point = [w * 0.2, h * 0.12];
  const flap = o.flap > 0 ? { move: swing(root, o.flap), mirror: 'x' as const } : { mirror: 'x' as const };
  const at = (list: readonly (readonly [number, number])[], tall = 1): Point[] => list.map(([x, y]) => [x * s, h * 0.1 + y * s * 0.5 * tall]);
  if (o.tail === 'fan') pieces.push(panel('tail', wing, [[-w * 0.2, -h * 0.36], [-w * 0.75, -h * 0.98], [-w * 0.3, -h * 1.08], [0, -h * 1.02], [w * 0.3, -h * 1.08], [w * 0.75, -h * 0.98], [w * 0.2, -h * 0.36]], { weight: 1.1 }));
  if (o.tail === 'fork') pieces.push(panel('tail', wing, [[-w * 0.2, -h * 0.36], [-w * 0.7, -h * 1.25], [0, -h * 0.72], [w * 0.7, -h * 1.25], [w * 0.2, -h * 0.36]], { weight: 1.1 }));
  if (o.tail === 'long' || o.tail === 'spade') pieces.push(tube('tail', o.color, [[0, -h * 0.4], [0.1, -h * 0.85], [-0.12, -h * 1.25], [0.12, -h * 1.6]], w * 0.24, 0.06, { weight: 1.2 }));
  if (o.tail === 'spade') pieces.push(panel('tail tip', o.accent, [[0.12, -h * 1.55], [-0.14, -h * 1.7], [0.18, -h * 1.98], [0.42, -h * 1.66]], { weight: 1.6 }));
  switch (o.wings) {
    case 'butterfly':
    case 'moth': {
      const upper: Point[] = [[0.08, 0.1], [0.32, 1.0], [0.95, 1.55], [1.5, 1.32], [1.42, 0.72], [0.95, 0.16], [0.3, -0.04]].map(([x, y]) => [x! * s * 0.62, y! * s * 0.6]);
      const lower: Point[] = [[0.08, -0.05], [0.7, -0.02], [1.2, -0.42], [1.12, -1.0], [0.72, -1.32], [0.36, -0.92]].map(([x, y]) => [x! * s * 0.62, y! * s * 0.6]);
      pieces.push(panel('upper wings', wing, upper, { ...flap, smooth: true }), panel('lower wings', o.wings === 'moth' ? wing : shade(wing, 0.8), lower, { ...flap, smooth: true }));
      for (const [x, y, r] of [[0.95, 1.0, 0.34], [0.72, -0.66, 0.26], [1.28, 1.24, 0.16]] as const) pieces.push(ball('wing spots', o.accent, [x * s * 0.62, y * s * 0.6, 0.05], [r * s * 0.62, r * s * 0.62, 0.06], 0, { ...flap, weight: 1.5 }));
      break;
    }
    case 'bee':
      pieces.push(ball('wings', wing, [s * 0.52, h * 0.34, -0.05], [s, s * 0.46, 0.1], 26, { ...flap, weight: 0.9 }), ball('small wings', shade(wing, 0.85), [s * 0.42, h * 0.02, -0.05], [s * 0.72, s * 0.32, 0.1], -8, { ...flap, weight: 0.9 }));
      break;
    case 'dragonfly':
      pieces.push(ball('upper wings', wing, [s * 0.54, h * 0.34], [s, s * 0.17, 0.08], 10, { ...flap, weight: 1.1 }), ball('lower wings', wing, [s * 0.5, h * 0.12], [s * 0.94, s * 0.17, 0.08], -12, { ...flap, weight: 1.1 }));
      break;
    default: {
      const outline = at(WINGS[o.wings] ?? WINGS.feather!);
      pieces.push(panel('wings', wing, outline, { ...flap }));
      if (o.wings === 'feather' || o.wings === 'angel') pieces.push(panel('inner wings', o.color, outline.map(([x, y]) => [x * 0.6 + 0.04, h * 0.1 + (y - h * 0.1) * 0.56 + 0.06, 0.04]), { ...flap, weight: 0.9 }));
      if (o.wings === 'dragon' || o.wings === 'bat') for (const k of o.wings === 'bat' ? [4, 6] : [5, 7, 9]) pieces.push(tube('wing bones', o.accent, [[outline[0]![0], outline[0]![1], 0.05], [outline[2]![0], outline[2]![1] * 0.98, 0.05], [outline[k]![0], outline[k]![1], 0.05]], 0, 0, { ...flap, weight: 1.6 }));
    }
  }
  pieces.push(ball('body', o.color, [0, 0, 0.08], [w, h, w * 0.8], 0, { weight: 1.1 }));
  if (o.coat === 'stripes') for (const k of [0.24, 0, -0.24]) pieces.push(ball('stripe', o.accent, [0, k * h - 0.06, 0.12], [w * 1.02 * Math.sqrt(1 - (k * 1.9) ** 2), h * 0.11, w * 0.84], 0, { weight: 1.4 }));
  if (o.coat === 'spots') for (const [x, y] of [[-0.2, 0.2], [0.22, 0.04], [-0.16, -0.2]] as const) pieces.push(ball('spot', o.accent, [x * w, y * h, w * 0.46], [w * 0.24, w * 0.24, 0.06], 0, { weight: 1.5 }));
  const head: Vec3 = [0, h * 0.5 + o.head * 0.3, 0.12];
  if (o.face === 'ears') pieces.push(cone('ears', o.color, [o.head * 0.28, head[1] + o.head * 0.3, 0.1], [o.head * 0.48, head[1] + o.head * 1.05, 0.1], o.head * 0.22, { mirror: 'x', weight: 1.5 }));
  if (o.face === 'horns') pieces.push(tube('horns', o.accent, [[o.head * 0.24, head[1] + o.head * 0.3, 0.1], [o.head * 0.62, head[1] + o.head * 0.66, 0.1], [o.head * 0.56, head[1] + o.head * 1.15, 0.1]], o.head * 0.14, 0.03, { mirror: 'x', weight: 1.6 }));
  if (o.face === 'feelers') pieces.push(tube('feelers', o.accent, [[o.head * 0.14, head[1] + o.head * 0.35, 0.1], [o.head * 0.5, head[1] + o.head * 1.0, 0.1], [o.head * 0.95, head[1] + o.head * 1.3, 0.1]], 0, 0, { mirror: 'x', weight: 2 }), ball('feeler tips', o.accent, [o.head * 0.98, head[1] + o.head * 1.33, 0.1], [0.12, 0.12, 0.08], 0, { mirror: 'x', weight: 2 }));
  pieces.push(ball('head', o.face === 'bird' ? o.accent : o.color, head, [o.head, o.head * 0.94, o.head * 0.8], 0, { weight: 1.5 }));
  if (o.face === 'beak' || o.face === 'bird') pieces.push(cone('beak', 'gold', [0, head[1] + o.head * 0.34, 0.16], [0, head[1] + o.head * 0.92, 0.16], o.head * 0.2, { weight: 1.8 }));
  if (o.face === 'ears') pieces.push(ball('eyes', 'white', [o.head * 0.21, head[1] + 0.06, o.head * 0.5], [o.head * 0.2, o.head * 0.22, 0.06], 0, { mirror: 'x', weight: 2.5 }));
  if (o.face === 'horns') {
    const [r, y] = [o.head, head[1]];
    pieces.push(
      ball('snout', o.color, [0, y - r * 0.24, r * 0.5], [r * 0.74, r * 0.44, r * 0.3], 0, { weight: 1.7 }),
      ball('nostrils', o.accent, [r * 0.17, y - r * 0.17, r * 0.67], [r * 0.12, r * 0.1, 0.05], 0, { mirror: 'x', weight: 2.8 }),
      tube('mouth', o.accent, [[-r * 0.28, y - r * 0.32, r * 0.64], [0, y - r * 0.4, r * 0.68], [r * 0.28, y - r * 0.32, r * 0.64]], 0, 0, { weight: 2.4 }),
      ball('eyes', 'white', [r * 0.24, y + r * 0.16, r * 0.42], [r * 0.3, r * 0.27, 0.08], 14, { mirror: 'x', weight: 2.6 }),
      ball('pupils', 'black', [r * 0.22, y + r * 0.14, r * 0.5], [r * 0.09, r * 0.2, 0.05], 0, { mirror: 'x', weight: 3 }),
    );
  }
  if (o.wings === 'dragon') pieces.push(tube('legs', o.color, [[w * 0.3, -h * 0.26, 0.1], [w * 0.75, -h * 0.42, 0.1], [w * 0.62, -h * 0.66, 0.1]], 0.12, 0.08, { mirror: 'x', weight: 1.2 }), ball('belly', o.accent, [0, -h * 0.06, w * 0.44], [w * 0.56, h * 0.74, w * 0.3], 0, { weight: 1.2 }));
  return { pieces, head: { at: head, size: o.head }, back: [0, h * 0.4, 0.3], hand: [0, -h * 0.5, 0], ground: -h * 0.55 };
}
