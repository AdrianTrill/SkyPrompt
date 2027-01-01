// The drawing tools that all kits share. A kit draws with pieces, which are the parts of a shape.
// While drawing, `share` only says how important a piece is: 1 is normal, 2 gets twice the drones
// that its size deserves. finish() turns that into the real shares.
import type { Move, Part, Shape, Vec3 } from '../shape.ts';

export type Point = readonly [number, number, number?];
export type Piece = Part;

/** Bright colors that work as lights in the night sky. Lights can't be black or brown. */
export const COLORS: Readonly<Record<string, string>> = {
  red: '#ff3b30', crimson: '#e0103a', orange: '#ff8a1f', amber: '#ffb020', yellow: '#ffe03d', gold: '#ffc21a',
  lime: '#b6ff3d', green: '#2fe06a', forest: '#14b04e', olive: '#a8c040', mint: '#7dffc4', teal: '#1fd6c0',
  cyan: '#34d8ff', sky: '#6cc4ff', blue: '#2f7dff', navy: '#3a56ff', indigo: '#6a5cff', purple: '#a04dff',
  violet: '#c58bff', lilac: '#b9b4ff', magenta: '#ff3ed0', pink: '#ff7ac8', rose: '#ffa8c8', peach: '#ffb890',
  skin: '#ffc49a', tan: '#e8b878', brown: '#d07a30', rust: '#e0561e', cream: '#fff0c8', white: '#f6f9ff',
  silver: '#b8c8ea', grey: '#8f9bd0', black: '#6470c4',
};
export const isColor = (word: string) => Object.hasOwn(COLORS, word) || /^#[0-9a-f]{6}$/i.test(word);
export const hex = (color: string) => COLORS[color] ?? color;

/** The same color with less light, for what is farther away. */
export function shade(color: string, light = 0.62): string {
  const code = hex(color);
  return '#' + [1, 3, 5].map((at) => Math.round(parseInt(code.slice(at, at + 2), 16) * light).toString(16).padStart(2, '0')).join('');
}

/** How bright a color looks, from 0 to 1. */
export function bright(color: string): number {
  const code = hex(color);
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(code.slice(at, at + 2), 16) / 255) as [number, number, number];
  return 0.3 * r + 0.59 * g + 0.11 * b;
}

/** What a kit draws, and where other things can be attached. */
export interface Model {
  pieces: Piece[];
  head: { at: Vec3; size: number; slim?: number }; // its middle and width, and how much narrower than that a hat is
  back: Vec3; // where a rider sits
  hand: Vec3; // what holds a balloon
  ground: number; // the height that it stands on
}

export interface Extra {
  weight?: number;
  mirror?: 'x' | 'y' | 'z';
  copies?: NonNullable<Part['copies']>;
  move?: Move;
}

const vec = (p: Point): Vec3 => [p[0], p[1], p[2] ?? 0];
const common = (name: string, color: string, { weight = 1, mirror, copies, move }: Extra) => ({
  name,
  color: hex(color),
  share: weight,
  ...(mirror && { mirror }),
  ...(copies && { copies }),
  ...(move && { move }),
});

export function ball(name: string, color: string, at: Point, size: Point, turn = 0, extra: Extra = {}): Piece {
  const [w, h, d = Math.min(w, h) * 0.75] = size;
  return { kind: 'ball', ...common(name, color, extra), at: vec(at), size: [w, h, d], ...(turn && { turn: [0, 0, turn] as Vec3 }) };
}
export function box(name: string, color: string, at: Point, size: Point, turn = 0, extra: Extra = {}): Piece {
  return { ...ball(name, color, at, size, turn, extra), kind: 'box' } as Piece;
}
/** Two points make a pipe with flat ends, more make a smooth bend with round ends. Radius 0 is a line of drones. */
export function tube(name: string, color: string, points: readonly Point[], radius: number, end = radius, extra: Extra = {}): Piece {
  const line = points.map(vec);
  const via = line.slice(1, -1);
  return { kind: 'tube', ...common(name, color, extra), from: line[0]!, ...(via.length > 0 && { via }), to: line.at(-1)!, radius, ...(end !== radius && { end_radius: end }) };
}
export function cone(name: string, color: string, from: Point, to: Point, radius: number, extra: Extra = {}): Piece {
  return { kind: 'cone', ...common(name, color, extra), from: vec(from), to: vec(to), radius };
}
/** A circle that faces the audience, or lies flat like the rim of a cup. */
export function ring(name: string, color: string, at: Point, radius: number, thickness: number, extra: Extra & { arc?: [number, number]; axis?: Vec3 } = {}): Piece {
  const { arc, axis = [0, 0, 1] } = extra;
  return { kind: 'ring', ...common(name, color, extra), at: vec(at), axis, radius, thickness, ...(arc && { arc }) };
}
export function panel(name: string, color: string, corners: readonly Point[], extra: Extra & { smooth?: boolean } = {}): Piece {
  return { kind: 'panel', ...common(name, color, extra), corners: corners.map(vec), ...(extra.smooth && { smooth: true }) };
}

/** A smooth outline through these points. */
export const smooth = (name: string, color: string, corners: readonly Point[], extra: Extra = {}): Piece => panel(name, color, corners, { ...extra, smooth: true });
/** A flat ellipse, with bumps if one wants curls or fur. */
export function blob(name: string, color: string, [x, y, z = 0]: Point, [w, h]: Point, turn = 0, extra: Extra = {}, bumps = 0): Piece {
  const count = bumps ? 30 : 10;
  const t = (turn * Math.PI) / 180;
  return smooth(name, color, Array.from({ length: count }, (_, k): Point => {
    const a = (2 * Math.PI * k) / count;
    const r = 1 + bumps * (k % 2 ? -1 : 1 + 0.5 * Math.sin(5 * k));
    const [u, v] = [(w / 2) * r * Math.cos(a), (h / 2) * r * Math.sin(a)];
    return [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t), z];
  }), extra);
}
/** An outline like a cloud, for wool and fur. */
export function curls(name: string, color: string, [x, y, z = 0]: Point, [w, h]: Point, turn = 0, lobes = 10, extra: Extra = {}): Piece {
  const t = (turn * Math.PI) / 180;
  return smooth(name, color, Array.from({ length: lobes * 3 }, (_, k): Point => {
    const a = (2 * Math.PI * (k + (k % 3 === 1 ? -0.12 : k % 3 === 2 ? 0.12 : 0))) / (lobes * 3);
    const r = k % 3 === 0 ? 0.9 : 1.05;
    const [u, v] = [(w / 2) * r * Math.cos(a), (h / 2) * r * Math.sin(a)];
    return [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t), z];
  }), extra);
}
/** A flat strip with round ends along a bent line. Every point has its own width. */
export function strip(name: string, color: string, line: readonly Point[], widths: readonly number[], extra: Extra = {}): Piece {
  const last = line.length - 1;
  const way = (i: number) => { const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(last, i + 1)]!]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const beside = (i: number, turn: number): Point => [line[i]![0] + (Math.cos(way(i) + turn) * widths[i]!) / 2, line[i]![1] + (Math.sin(way(i) + turn) * widths[i]!) / 2, line[i]![2] ?? 0];
  const [left, right] = [line.map((_, i) => beside(i, Math.PI / 2)), line.map((_, i) => beside(i, -Math.PI / 2))];
  return smooth(name, color, [beside(0, Math.PI), ...left, beside(last, 0), ...right.reverse()], extra);
}

export const spin = (at: Point, turns = 1): Move => ({ type: 'spin', axis: [0, 0, 1], pivot: vec(at), turns });
export const swing = (at: Point, angle: number, start = 0, times = 1): Move => ({
  type: 'swing', axis: [0, 0, 1], pivot: vec(at), angle, ...(times !== 1 && { times }), ...(start !== 0 && { start }),
});

/** A point at a distance and an angle in degrees. 0 is right and 90 is up. */
export function toward(from: Point, degrees: number, length: number, z = from[2] ?? 0): Vec3 {
  const a = (degrees * Math.PI) / 180;
  return [from[0] + length * Math.cos(a), from[1] + length * Math.sin(a), z];
}

const PLANES = { x: 0, y: 1, z: 2 } as const;

/** The same piece on the other side of the plane through 0, moving like the core moves mirrored parts. */
export function reflected(piece: Piece, plane: 'x' | 'y' | 'z'): Piece {
  const k = PLANES[plane];
  const flip = (v: Vec3): Vec3 => v.map((n, i) => (i === k ? -n : n)) as unknown as Vec3;
  const back = (v: Vec3): Vec3 => v.map((n) => -n || 0) as unknown as Vec3;
  const { copies, move } = piece;
  const other: Record<string, unknown> = { ...piece };
  for (const key of ['at', 'from', 'to'] as const) if (key in piece) other[key] = flip((piece as unknown as Record<string, Vec3>)[key]!);
  for (const key of ['via', 'corners'] as const) if (key in piece) other[key] = (piece as unknown as Record<string, Vec3[]>)[key]!.map(flip);
  if ('turn' in piece && piece.turn) other.turn = back(flip(piece.turn));
  if ('arc' in piece && piece.arc && plane === 'x') other.arc = [180 - piece.arc[1], 180 - piece.arc[0]];
  if (copies) other.copies = { ...copies, center: flip(copies.center ?? [0, 0, 0]), ...(copies.step && { step: flip(copies.step) }), ...(copies.angle && copies.angle !== 360 && { angle: -copies.angle }) };
  if (move) {
    const axis = 'axis' in move ? flip(move.axis) : undefined;
    const turned = axis && (move.type === 'swing' || (move.type === 'spin' && move.axis[k] !== 0)) ? back(axis) : axis;
    other.move = { ...move, ...(turned && { axis: turned }), ...('pivot' in move && move.pivot && { pivot: flip(move.pivot) }) };
  }
  return other as unknown as Piece;
}

/** Moves and scales finished pieces, e.g. to put a cat on a skateboard. */
export function place(all: readonly Piece[], scale: number, dx = 0, dy = 0, dz = 0): Piece[] {
  const shift = { x: dx, y: dy, z: dz };
  // The mirror stands at 0. A piece that moves away from it takes its mirror image along.
  const pieces = all.flatMap((piece) => {
    if (!piece.mirror || shift[piece.mirror] === 0) return [piece];
    const { mirror, ...one } = piece;
    return [{ ...one, share: piece.share } as Piece, reflected(one as Piece, mirror)];
  });
  const point = (p: Vec3): Vec3 => [p[0] * scale + dx, p[1] * scale + dy, p[2] * scale + dz];
  const step = (p: Vec3): Vec3 => [p[0] * scale, p[1] * scale, p[2] * scale];
  return pieces.map((piece) => {
    const { copies, move } = piece;
    const moved: Record<string, unknown> = { ...piece };
    for (const key of ['at', 'from', 'to'] as const) if (key in piece) moved[key] = point((piece as unknown as Record<string, Vec3>)[key]!);
    for (const key of ['via', 'corners'] as const) if (key in piece) moved[key] = (piece as unknown as Record<string, Vec3[]>)[key]!.map(point);
    if ('size' in piece) moved.size = step(piece.size);
    for (const key of ['radius', 'end_radius', 'thickness'] as const) if (key in piece) moved[key] = (piece as unknown as Record<string, number>)[key]! * scale;
    if (copies) moved.copies = { ...copies, center: point(copies.center ?? [0, 0, 0]), ...(copies.step && { step: step(copies.step) }) };
    if (move) moved.move = { ...move, ...('pivot' in move && move.pivot && { pivot: point(move.pivot) }), ...(move.type === 'slide' && { distance: move.distance * scale }) };
    return moved as unknown as Piece;
  });
}
export const placeModel = (m: Model, scale: number, dx = 0, dy = 0, dz = 0): Model => {
  const point = (p: Vec3): Vec3 => [p[0] * scale + dx, p[1] * scale + dy, p[2] * scale + dz];
  return { pieces: place(m.pieces, scale, dx, dy, dz), head: { ...m.head, at: point(m.head.at), size: m.head.size * scale }, back: point(m.back), hand: point(m.hand), ground: m.ground * scale + dy };
};

/** Turns pieces around 0 by an angle in degrees, and moves them. */
export function tilted(all: readonly Piece[], degrees: number, [dx, dy]: Point): Piece[] {
  const a = (degrees * Math.PI) / 180;
  const turn = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
  const point = (p: Vec3): Vec3 => {
    const [x, y, z] = turn(p);
    return [x + dx, y + dy, z];
  };
  // A mirror at 0 would stay where it is, so its image becomes a piece of its own.
  const pieces = all.flatMap((piece) => {
    if (!piece.mirror || piece.mirror === 'z') return [piece];
    const { mirror, ...one } = piece;
    return [one as Piece, reflected(one as Piece, mirror)];
  });
  return pieces.map((piece) => {
    const moved: Record<string, unknown> = { ...piece };
    for (const key of ['at', 'from', 'to'] as const) if (key in piece) moved[key] = point((piece as unknown as Record<string, Vec3>)[key]!);
    for (const key of ['via', 'corners'] as const) if (key in piece) moved[key] = (piece as unknown as Record<string, Vec3[]>)[key]!.map(point);
    if ('size' in piece) moved.turn = [piece.turn?.[0] ?? 0, piece.turn?.[1] ?? 0, (piece.turn?.[2] ?? 0) + degrees];
    if ('arc' in piece && piece.arc) moved.arc = piece.arc.map((end) => end + degrees - 360 * Math.floor((piece.arc![0] + degrees) / 360));
    if (piece.copies) moved.copies = { ...piece.copies, center: point(piece.copies.center ?? [0, 0, 0]), ...(piece.copies.step && { step: turn(piece.copies.step) }) };
    if (piece.move) moved.move = { ...piece.move, ...('axis' in piece.move && { axis: turn(piece.move.axis) }), ...('pivot' in piece.move && piece.move.pivot && { pivot: point(piece.move.pivot) }) };
    return moved as unknown as Piece;
  });
}
/** Turns pieces around a point. */
export const turnAround = (pieces: readonly Piece[], degrees: number, [x, y]: Point): Piece[] => tilted(place(pieces, 1, -x, -y), degrees, [x, y]);
/** The mirror image of pieces, on the other side of an upright line. */
export const mirrored = (pieces: readonly Piece[], x = 0): Piece[] =>
  place(
    place(pieces, 1, -x).map((piece) => (piece.mirror === 'x' ? piece : reflected(piece, 'x'))),
    1,
    x,
  );
export function mirroredModel(m: Model): Model {
  const flip = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  return { ...m, pieces: mirrored(m.pieces), head: { ...m.head, at: flip(m.head.at) }, back: flip(m.back), hand: flip(m.hand) };
}
export function tiltedModel(m: Model, degrees: number): Model {
  const a = (degrees * Math.PI) / 180;
  const turn = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
  return { ...m, pieces: tilted(m.pieces, degrees, [0, 0]), head: { ...m.head, at: turn(m.head.at) }, back: turn(m.back), hand: turn(m.hand) };
}

const LINE = 0.06; // a line of drones takes about as much room as a strip of this width, if the whole shape is 4 wide
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The outline of something flat. A smooth one is the same curve that the core draws through the corners. */
export function outlineOf({ corners, smooth: round }: Extract<Piece, { kind: 'panel' }>): readonly Vec3[] {
  if (!round) return corners;
  const count = corners.length;
  return corners.flatMap((_, i) => {
    const p = [-1, 0, 1, 2].map((k) => corners[(i + k + count) % count]!) as [Vec3, Vec3, Vec3, Vec3];
    const t = [0, 0, 0, 0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1]! + Math.max(Math.sqrt(distance(p[k]!, p[k - 1]!)), 1e-3);
    const between = (a: Vec3, b: Vec3, from: number, to: number, at: number): Vec3 => {
      const k = (at - t[from]!) / (t[to]! - t[from]!);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    };
    return [0, 1, 2, 3].map((step) => {
      const at = t[1]! + ((t[2]! - t[1]!) * step) / 4;
      const [a, b, c] = [between(p[0], p[1], 0, 1, at), between(p[1], p[2], 1, 2, at), between(p[2], p[3], 2, 3, at)];
      return between(between(a, b, 0, 2, at), between(b, c, 1, 3, at), 1, 2, at);
    });
  });
}

/** The surface that the drones of a piece have to cover, with all its copies. */
export function area(piece: Piece, line = LINE): number {
  const times = (piece.copies?.count ?? 1) * (piece.mirror ? 2 : 1);
  switch (piece.kind) {
    case 'ball': {
      const [a, b, c] = piece.size.map((s) => (s / 2) ** 1.6) as [number, number, number];
      return times * 4 * Math.PI * ((a * b + a * c + b * c) / 3) ** (1 / 1.6);
    }
    case 'box': {
      const [w, h, d] = piece.size;
      return times * 2 * (w * h + h * d + w * d);
    }
    case 'tube':
    case 'cone': {
      const points = [piece.from, ...(piece.via ?? []), piece.to];
      const length = points.reduce((sum, p, i) => sum + (i > 0 ? distance(p, points[i - 1]!) : 0), 0);
      const end = piece.kind === 'cone' ? 0 : (piece.end_radius ?? piece.radius);
      return times * length * Math.max(line, Math.PI * (piece.radius + end));
    }
    case 'ring': {
      const turn = piece.arc ? (piece.arc[1] - piece.arc[0]) / 360 : 1;
      return times * 2 * Math.PI * piece.radius * turn * Math.max(line, Math.PI * piece.thickness);
    }
    case 'panel': {
      const c = outlineOf(piece);
      const [x, y, z] = [0, 1, 2].map((k) => {
        const [i, j] = [(k + 1) % 3, (k + 2) % 3];
        return c.reduce((sum, p, n) => sum + p[i]! * c[(n + 1) % c.length]![j]! - c[(n + 1) % c.length]![i]! * p[j]!, 0) / 2;
      }) as [number, number, number];
      return times * Math.max(1e-4, Math.hypot(x, y, z));
    }
  }
}

const round = (value: unknown): unknown => (typeof value === 'number' ? Math.round(value * 100) / 100 : Array.isArray(value) ? value.map(round) : value);
const tidy = (value: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).map(([key, v]) => [key, v !== null && typeof v === 'object' && !Array.isArray(v) ? tidy(v as Record<string, unknown>) : round(v)]));

/** Shares out the drones and rounds all numbers, which makes the shape short enough for a link. */
export function finish(name: string, all: readonly Piece[]): Shape {
  const pieces = all.map(solid);
  const isLine = (piece: Piece) => (piece.kind === 'tube' && !piece.radius && !piece.end_radius) || (piece.kind === 'ring' && !piece.thickness);
  // A line needs one drone after the other, so how many it gets depends on how close they are in this shape.
  let line = LINE;
  let wanted: number[] = [];
  for (let round = 0; round < 4; round++) {
    wanted = pieces.map((piece) => (isLine(piece) ? Math.min(piece.share, 1.25) : piece.share) * area(piece, line));
    line = Math.sqrt((0.87 * wanted.reduce((a, b) => a + b, 0)) / 2000);
  }
  const sum = wanted.reduce((a, b) => a + b, 0);
  return { name, parts: pieces.map((piece, i) => ({ ...tidy(piece as unknown as Record<string, unknown>), share: Math.max(0.1, Math.round((1000 * wanted[i]!) / sum) / 10) }) as unknown as Part) };
}
/** What is tiny in a large scene would be rounded to nothing, and a pipe thinner than a drone needs is a line. */
const solid = (piece: Piece): Piece =>
  piece.kind === 'ball' || piece.kind === 'box' ? { ...piece, size: piece.size.map((side) => Math.max(0.01, side)) as unknown as typeof piece.size }
  : piece.kind === 'ring' ? { ...piece, radius: Math.max(0.01, piece.radius), thickness: piece.thickness < 0.05 ? 0 : piece.thickness }
  : piece.kind === 'tube' && Math.max(piece.radius, piece.end_radius ?? 0) < 0.025 ? { ...piece, radius: 0, ...(piece.end_radius !== undefined && { end_radius: 0 }) }
  : piece;
