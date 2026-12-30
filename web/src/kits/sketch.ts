// The simplest kit: one line per piece. Everything that has no kit of its own is drawn like this.
//
//   panel blade silver smooth: 0,2 .4,1 .4,-1 -.4,-1 -.4,1     an outline
//   ball hub gold: 0,0 .5,.5                                    middle, then width and height
//   tube handle brown .15>.1: 0,0 1,0 2,.5                      radius, then the points it goes through
//   ring rim white .1 arc -90 90: 0,0 1                         thickness, then middle and radius
//
// Words between the color and the colon: smooth, flat (a ring that lies down), mirror, turn 30 (around its own
// middle) or turn 30@1,2, *2 (more drones), z .3 (nearer), x6 (copies around 0,0) or x6@1,2, x3+.5,0 (copies in a
// row), spin, spin-, swing 12@0,1, slide .3,0, pulse .1.
//
// "head: .7,.8 1.5" says where the middle of the head is and how wide, for a hat.
import { ball, box, cone, isColor, panel, ring, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

/** Says what is wrong with a recipe. */
export class RecipeError extends Error {}

export const SHAPES = ['panel', 'ball', 'box', 'tube', 'cone', 'ring'] as const;
const isShape = (word: string | undefined): word is (typeof SHAPES)[number] => (SHAPES as readonly (string | undefined)[]).includes(word);

function number(word: string | undefined, what: string, most = 60): number {
  const value = Number(word);
  if (word === undefined || word === '' || !Number.isFinite(value) || Math.abs(value) > most) throw new RecipeError(`${what} must be a number`);
  return value;
}
const point = (word: string | undefined, what: string): number[] => {
  const values = (word ?? '').split(',').map((v) => number(v, what));
  if (values.length < 2 || values.length > 3) throw new RecipeError(`${what} must look like 1,2`);
  return values;
};

const OPTION = /^(smooth|flat|mirror|turn|z|arc|swing|slide|pulse|spin-?(@.*)?|x\d.*|\*.*|[.\d].*)$/;

function readLine(line: string): Piece {
  const [head, tail] = line.split(':');
  const words = head!.trim().split(/\s+/);
  const kind = words.shift();
  if (!isShape(kind) || tail === undefined) throw new RecipeError(`"${line.slice(0, 40)}" is not a sketch line`);
  // The color is the last word before the options, because names can contain colors: "ball orange orange".
  const options = words.findIndex((word) => OPTION.test(word));
  const at = (options < 0 ? words.length : options) - 1;
  const color = words[at];
  if (!color || !isColor(color)) throw new RecipeError(`${kind} needs a color`);
  const name = words.slice(0, at).join(' ') || kind;
  const extra: Extra & { smooth?: boolean; arc?: [number, number]; axis?: [number, number, number] } = {};
  let [size, end, turn, z]: [number, number | undefined, number, number] = [0, undefined, 0, 0];
  let axle: number[] | undefined;
  const rest = words.slice(at + 1);
  while (rest.length > 0) {
    const word = rest.shift()!;
    const [action, where] = word.split('@');
    const center = where ? point(where, 'a center') : [0, 0];
    const middle = [center[0]!, center[1]!, center[2] ?? 0] as const;
    if (word === 'smooth') extra.smooth = true;
    else if (word === 'mirror') extra.mirror = 'x';
    else if (word === 'flat') extra.axis = [0, 1, 0];
    else if (word === 'turn') {
      const [degrees, around] = (rest.shift() ?? '').split('@');
      turn = number(degrees, 'turn', 360);
      if (around) axle = point(around, 'turn');
    }
    else if (word === 'z') z = number(rest.shift(), 'z');
    else if (word === 'arc') extra.arc = [number(rest.shift(), 'arc', 360), number(rest.shift(), 'arc', 720)];
    else if (word === 'pulse') extra.move = { type: 'pulse', growth: number(rest.shift(), 'pulse') };
    else if (word === 'slide') {
      const [dx, dy] = point(rest.shift(), 'slide');
      extra.move = { type: 'slide', axis: [dx!, dy!, 0], distance: Math.hypot(dx!, dy!) };
    } else if (word === 'swing') {
      const [angle, pivot] = (rest.shift() ?? '').split('@');
      const [px, py, pz = 0] = pivot ? point(pivot, 'swing') : [0, 0];
      extra.move = { type: 'swing', axis: [0, 0, 1], pivot: [px!, py!, pz], angle: number(angle, 'swing', 180) };
    } else if (action === 'spin' || action === 'spin-') extra.move = { type: 'spin', axis: [0, 0, 1], pivot: middle, turns: action === 'spin' ? 1 : -1 };
    else if (/^x\d+\+/.test(word)) {
      const [count, step] = word.slice(1).split('+');
      const [dx, dy, dz = 0] = point(step, 'a step');
      extra.copies = { count: number(count, 'copies'), step: [dx!, dy!, dz] };
    } else if (/^x\d+$/.test(action!)) extra.copies = { count: number(action!.slice(1), 'copies'), center: middle, angle: 360 };
    else if (word.startsWith('*')) extra.weight = number(word.slice(1), 'the weight');
    else if (/^[.\d]/.test(word)) [size, end] = word.split('>').map((v) => number(v, 'a radius')) as [number, number?];
    else throw new RecipeError(`"${word}" is not a word for a ${kind}`);
  }
  const points = tail.trim().split(/\s+/);
  const place = (word: string | undefined): Point => {
    const [x, y, own = 0] = point(word, `a point of ${name}`);
    return turned([x!, y!, own + z]);
  };
  // Balls and boxes know that they are turned. For everything else the points move.
  const solid = kind === 'ball' || kind === 'box';
  if (turn && !axle && !solid) {
    const all = points.map((word) => point(word, `a point of ${name}`));
    axle = [0, 1].map((k) => (Math.min(...all.map((p) => p[k]!)) + Math.max(...all.map((p) => p[k]!))) / 2);
  }
  const turned = ([x, y, depth]: [number, number, number]): Point => {
    if (!turn || !axle) return [x, y, depth];
    const a = (turn * Math.PI) / 180;
    const [dx, dy] = [x - axle[0]!, y - axle[1]!];
    return [axle[0]! + dx * Math.cos(a) - dy * Math.sin(a), axle[1]! + dx * Math.sin(a) + dy * Math.cos(a), depth];
  };
  switch (kind) {
    case 'ball':
    case 'box': {
      const [w, h, d] = point(points[1], `the size of ${name}`);
      return (kind === 'ball' ? ball : box)(name, color, place(points[0]), d === undefined ? [w!, h!] : [w!, h!, d], turn, extra);
    }
    case 'ring':
      return ring(name, color, place(points[0]), number(points[1], `the radius of ${name}`), size, extra);
    case 'panel':
      return panel(name, color, points.map(place), extra);
    case 'cone':
      return cone(name, color, place(points[0]), place(points[1]), size, extra);
    case 'tube':
      if (points.length < 2) throw new RecipeError(`${name} needs two points`);
      return tube(name, color, points.map(place), size, end, extra);
  }
}

export interface Bounds {
  left: number;
  right: number;
  low: number;
  high: number;
}

/** The outer edges of what the audience sees. */
export function bounds(pieces: readonly Piece[]): Bounds {
  const all: Bounds = { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity };
  const add = (x: number, y: number) => {
    all.left = Math.min(all.left, x), all.right = Math.max(all.right, x);
    all.low = Math.min(all.low, y), all.high = Math.max(all.high, y);
  };
  for (const piece of pieces) {
    const around = (x: number, y: number, w = 0, h = w) => {
      const { count = 1, step = [0, 0, 0], center = [0, 0, 0], angle } = piece.copies ?? {};
      for (const k of step[0] || step[1] ? [0, count - 1] : angle ? Array.from({ length: count }, (_, i) => i) : [0]) {
        const a = angle ? (k * angle * Math.PI) / 180 / count : 0;
        const [dx, dy] = [x - center[0], y - center[1]];
        const [px, py] = a ? [center[0] + dx * Math.cos(a) - dy * Math.sin(a), center[1] + dx * Math.sin(a) + dy * Math.cos(a)] : [x, y];
        const [pw, ph] = a ? [Math.hypot(w * Math.cos(a), h * Math.sin(a)), Math.hypot(w * Math.sin(a), h * Math.cos(a))] : [w, h];
        for (const side of piece.mirror === 'x' ? [1, -1] : [1])
          for (const [sx, sy] of [[-1, -1], [1, 1]] as const) add(side * (px + k * step[0] + sx * pw), py + k * step[1] + sy * ph);
      }
    };
    if ('size' in piece) {
      const a = ((piece.turn?.[2] ?? 0) * Math.PI) / 180;
      const [w, h] = [piece.size[0] / 2, piece.size[1] / 2];
      around(piece.at[0], piece.at[1], Math.hypot(w * Math.cos(a), h * Math.sin(a)), Math.hypot(w * Math.sin(a), h * Math.cos(a)));
    } else if ('axis' in piece) around(piece.at[0], piece.at[1], piece.radius + piece.thickness / 2, piece.axis[1] ? piece.thickness / 2 : undefined);
    else if ('corners' in piece) for (const c of piece.corners) around(c[0], c[1]);
    else [piece.from, ...(piece.via ?? []), piece.to].forEach((c, i) => around(c[0], c[1], i === 0 ? piece.radius : 0));
  }
  return all;
}

export const isSketch = (line: string) => isShape(line.trim().split(/\s+/)[0]);

/** Reads the lines of a sketch. Its highest point carries hats if it has no head, and its middle carries riders. */
export function sketch(lines: readonly string[]): Model {
  const pieces = lines.filter((line) => !line.startsWith('head:')).map(readLine);
  const { left, right, low, high } = bounds(pieces);
  const wide = right - left;
  const [middle, width] = lines.find((line) => line.startsWith('head:'))?.slice(5).trim().split(/\s+/) ?? [];
  const [x, y] = middle ? point(middle, 'the head') : [(left + right) / 2, high - 0.1 * wide];
  const size = middle ? number(width, 'the width of the head') : 0.45 * wide;
  return { pieces, head: { at: [x!, y!, 0.1], size }, back: [(left + right) / 2, high, 0], hand: [right, (low + high) / 2, 0], ground: low };
}
