// The shape format: a short list of parts as plain JSON. Shapes can come from a stranger's link,
// so everything unexpected is refused here, and the C++ core checks all numbers again.
//
// y points up, x to the right and z towards the audience. The size doesn't matter: the core
// scales every shape until its drones are far enough apart.

export type Vec3 = readonly [number, number, number];

export type Move =
  | { type: 'spin'; axis: Vec3; pivot?: Vec3; turns: number } // whole turns per cycle, minus for the other way
  | { type: 'swing'; axis: Vec3; pivot?: Vec3; angle: number; times?: number; start?: number } // degrees to each side
  | { type: 'slide'; axis: Vec3; distance: number; times?: number; start?: number } // to each side
  | { type: 'pulse'; pivot?: Vec3; growth: number; times?: number; start?: number }; // 0.1 grows by 10%

interface Common {
  color: string; // #rrggbb
  share: number; // of the drones, compared with the other parts
  move?: Move;
}
export type Part = Common &
  (
    | { kind: 'ball' | 'box'; at: Vec3; size: Vec3; turn?: Vec3 }
    | { kind: 'tube'; from: Vec3; to: Vec3; radius: number; end_radius?: number }
    | { kind: 'cone'; from: Vec3; to: Vec3; radius: number }
    | { kind: 'ring'; at: Vec3; axis: Vec3; radius: number; thickness: number; arc?: readonly [number, number] }
    | { kind: 'panel'; corners: readonly Vec3[] }
  );
export interface Shape {
  name: string;
  parts: readonly Part[];
}

export class ShapeError extends Error {}

const MAX_PARTS = 64;
const MAX_CORNERS = 16;
const FARTHEST = 100;
const LARGEST = 200;

type Fields = Record<string, unknown>;
type Check = (value: unknown, name: string) => void;

function fail(message: string): never {
  throw new ShapeError(message);
}

const number =
  (low: number, high: number): Check =>
  (value, name) => {
    if (typeof value !== 'number' || !(value >= low && value <= high)) fail(`${name} must be a number from ${low} to ${high}`);
  };
const whole =
  (low: number, high: number): Check =>
  (value, name) => {
    number(low, high)(value, name);
    if (!Number.isInteger(value)) fail(`${name} must be a whole number`);
  };
const list =
  (check: Check, low: number, high = low): Check =>
  (value, name) => {
    if (!Array.isArray(value) || value.length < low || value.length > high) fail(`${name} must be a list of ${low === high ? low : `${low} to ${high}`}`);
    value.forEach((item, i) => check(item, `${name}[${i}]`));
  };
const point = list(number(-FARTHEST, FARTHEST), 3);
const direction: Check = (value, name) => {
  point(value, name);
  if (Math.hypot(...(value as number[])) < 1e-3) fail(`${name} must not be zero`);
};
const color: Check = (value, name) => {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) fail(`${name} must look like #ff8800`);
};

function fields(value: unknown, name: string, required: Record<string, Check>, optional: Record<string, Check> = {}): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(`${name} must be an object`);
  const all = { ...required, ...optional };
  for (const key of Object.keys(value)) if (!Object.hasOwn(all, key)) fail(`${name} has an unknown field "${key.slice(0, 30)}"`);
  for (const [key, check] of Object.entries(all)) {
    const item = (value as Fields)[key];
    if (item !== undefined) check(item, `${name}.${key}`);
    else if (Object.hasOwn(required, key)) fail(`${name}.${key} is missing`);
  }
  return value as Fields;
}

const anything: Check = () => {};
const rhythm = { times: whole(1, 8), start: number(0, 1) };
const MOVES: Record<Move['type'], [Record<string, Check>, Record<string, Check>]> = {
  spin: [{ axis: direction, turns: whole(-8, 8) }, { pivot: point }],
  swing: [{ axis: direction, angle: number(-180, 180) }, { pivot: point, ...rhythm }],
  slide: [{ axis: direction, distance: number(-FARTHEST, FARTHEST) }, rhythm],
  pulse: [{ growth: number(0, 1) }, { pivot: point, ...rhythm }],
};
const size = number(0, LARGEST);
const solid: [Record<string, Check>, Record<string, Check>] = [{ at: point, size: list(number(1e-3, LARGEST), 3) }, { turn: list(number(-360, 360), 3) }];
const KINDS: Record<Part['kind'], [Record<string, Check>, Record<string, Check>]> = {
  ball: solid,
  box: solid,
  tube: [{ from: point, to: point, radius: size }, { end_radius: size }],
  cone: [{ from: point, to: point, radius: size }, {}],
  ring: [{ at: point, axis: direction, radius: number(1e-3, LARGEST), thickness: size }, { arc: list(number(-360, 720), 2) }],
  panel: [{ corners: list(point, 3, MAX_CORNERS) }, {}],
};

function checkMove(value: unknown, name: string): void {
  const type = (value as Fields | null)?.type;
  if (typeof type !== 'string' || !Object.hasOwn(MOVES, type)) fail(`${name}.type must be one of ${Object.keys(MOVES).join(', ')}`);
  const [required, optional] = MOVES[type as Move['type']];
  const move = fields(value, name, { type: anything, ...required }, optional);
  if (move.turns === 0) fail(`${name}.turns must not be 0`);
}

/** Returns the value as a shape, or throws a ShapeError that says what is wrong. */
export function parseShape(value: unknown): Shape {
  const shape = fields(value, 'shape', {
    name: (name) => {
      if (typeof name !== 'string' || name.length < 1 || name.length > 80) fail('shape.name must be 1 to 80 characters');
    },
    parts: list(anything, 1, MAX_PARTS),
  });
  (shape.parts as unknown[]).forEach((part, i) => {
    const name = `parts[${i}]`;
    const kind = (part as Fields | null)?.kind;
    if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) fail(`${name}.kind must be one of ${Object.keys(KINDS).join(', ')}`);
    const [required, optional] = KINDS[kind as Part['kind']];
    fields(part, name, { kind: anything, color, share: number(0.01, 100), ...required }, { move: checkMove, ...optional });
    const { from, to, arc, radius, thickness } = part as { from?: Vec3; to?: Vec3; arc?: [number, number]; radius?: number; thickness?: number };
    if (from && to && Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) < 2e-3) fail(`${name} has no length`);
    if (arc && !(arc[1] - arc[0] >= 1 && arc[1] - arc[0] <= 360)) fail(`${name}.arc must span 1 to 360 degrees`);
    if (thickness !== undefined && radius !== undefined && thickness > radius) fail(`${name}.thickness must not exceed its radius`);
  });
  return value as Shape;
}

/** Numbers per part, in the order that read_parts() in core/src/shape.cpp expects. */
export const PART_FLOATS = 64;
const KIND_ORDER: readonly Part['kind'][] = ['ball', 'box', 'tube', 'cone', 'ring', 'panel'];

function encodeMove(move: Move, middle: Vec3): number[] {
  const { times = 1, start = 0 } = move as { times?: number; start?: number };
  const pivot = 'pivot' in move && move.pivot ? move.pivot : middle;
  switch (move.type) {
    case 'spin':
      return [1, ...move.axis, ...pivot, Math.sign(move.turns), Math.abs(move.turns), 0];
    case 'swing':
      return [2, ...move.axis, ...pivot, move.angle / 360, times, start];
    case 'slide':
      return [3, ...move.axis, ...pivot, move.distance, times, start];
    case 'pulse':
      return [4, 0, 1, 0, ...pivot, move.growth, times, start];
  }
}

const average = (points: readonly Vec3[]): Vec3 => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k]!, 0) / points.length) as unknown as Vec3;

export function encodeShape(shape: Shape): Float32Array {
  const out = new Float32Array(shape.parts.length * PART_FLOATS);
  shape.parts.forEach((part, i) => {
    const rgb = [1, 3, 5].map((at) => parseInt(part.color.slice(at, at + 2), 16) / 255);
    let middle: Vec3;
    let corners = 0;
    let body: number[];
    switch (part.kind) {
      case 'ball':
      case 'box':
        middle = part.at;
        body = [...part.at, ...part.size, ...(part.turn ?? [0, 0, 0])];
        break;
      case 'tube':
      case 'cone':
        middle = average([part.from, part.to]);
        body = [...part.from, ...part.to, part.radius, part.kind === 'cone' ? 0 : (part.end_radius ?? part.radius)];
        break;
      case 'ring':
        middle = part.at;
        body = [...part.at, ...part.axis, part.radius, part.thickness, ...(part.arc ?? [0, 360])];
        break;
      case 'panel':
        middle = average(part.corners);
        corners = part.corners.length;
        body = part.corners.flat();
        break;
    }
    const move = part.move ? encodeMove(part.move, middle) : [0, 0, 1, 0, 0, 0, 0, 0, 0, 0];
    out.set([KIND_ORDER.indexOf(part.kind), part.share, ...rgb, ...move, corners, ...body], i * PART_FLOATS);
  });
  return out;
}
