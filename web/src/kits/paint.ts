// What lies on what, as the audience sees it. A picture is painted from back to front, so that decides where drones are needed.
import { COLORS, area, outlineOf, type Piece } from './pen.ts';

type Flat = readonly [x: number, y: number];
/** An outline as x, y, x, y, and the box around it. */
interface Outline {
  points: Float64Array;
  box: readonly [left: number, low: number, right: number, high: number];
}

const turned = ([x, y]: Flat, degrees: number): Flat => {
  const a = (degrees * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
/** Moves a point the way a copy is moved. */
function copied({ copies }: Piece, k: number, [x, y]: Flat): Flat {
  const { angle, count = 1, center = [0, 0, 0], step = [0, 0, 0] } = copies ?? {};
  const [u, v] = angle ? turned([x - center[0], y - center[1]], (k * angle) / (Math.abs(angle) === 360 ? count : Math.max(1, count - 1))) : [x - center[0], y - center[1]];
  return [center[0] + u + k * step[0], center[1] + v + k * step[1]];
}
const circle = (points: number, from = 0, to = 360): Flat[] => Array.from({ length: points }, (_, k) => turned([1, 0], from + ((to - from) * k) / points));

/** The outline of a piece, without its copies. */
function edge(piece: Piece): readonly Flat[] {
  if ('corners' in piece) return outlineOf(piece).map(([x, y]): Flat => [x, y]);
  if ('size' in piece) {
    const [w, h] = piece.size;
    const around = piece.kind === 'ball' ? circle(20) : ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Flat[]);
    return around.map(([x, y]) => turned([(x * w) / 2, (y * h) / 2], piece.turn?.[2] ?? 0)).map(([x, y]) => [piece.at[0] + x, piece.at[1] + y]);
  }
  if ('axis' in piece) {
    // There and back again, along the outer and the inner edge.
    const [from, to] = piece.arc ?? [0, 360];
    const [outer, inner] = [1, -1].map((side) => circle(24, from, to).concat([turned([1, 0], to)]).map(([x, y]): Flat => [piece.at[0] + x * (piece.radius + (side * piece.thickness) / 2), piece.at[1] + y * (piece.radius + (side * piece.thickness) / 2)])) as [Flat[], Flat[]];
    return [...outer, ...inner.reverse()];
  }
  const line = [piece.from, ...(piece.via ?? []), piece.to];
  const [there, back]: [Flat[], Flat[]] = [[], []];
  line.forEach(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const r = piece.kind === 'cone' ? piece.radius * (1 - i / (line.length - 1)) : piece.radius + (((piece.end_radius ?? piece.radius) - piece.radius) * i) / (line.length - 1);
    const [u, v] = [(-(b[1] - a[1]) / long) * r, ((b[0] - a[0]) / long) * r];
    there.push([x + u, y + v]), back.push([x - u, y - v]);
  });
  return [...there, ...back.reverse()];
}

function outlines(piece: Piece): Outline[] {
  const one = edge(piece);
  const sides = piece.mirror === 'x' ? [1, -1] : [1];
  return sides.flatMap((side) =>
    Array.from({ length: piece.copies?.count ?? 1 }, (_, k): Outline => {
      const points = new Float64Array(2 * one.length);
      let [left, low, right, high] = [Infinity, Infinity, -Infinity, -Infinity];
      one.forEach((p, i) => {
        const [x, y] = copied(piece, k, p);
        points[2 * i] = side * x, points[2 * i + 1] = y;
        left = Math.min(left, side * x), right = Math.max(right, side * x), low = Math.min(low, y), high = Math.max(high, y);
      });
      return { points, box: [left, low, right, high] };
    }),
  );
}

function holds(all: readonly Outline[], x: number, y: number): boolean {
  for (const { points, box } of all) {
    if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) continue;
    let inside = false;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const [ay, by] = [points[i + 1]!, points[j + 1]!];
      if (ay > y !== by > y && x < points[i]! + ((y - ay) / (by - ay)) * (points[j]! - points[i]!)) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

const OFF = '#000000', DIM = '#0b0d18';
const RIM = 0.035;
/** Drones can't shine black, but they can be switched off. On something bright that is what black looks like: the eyes of a skull, or
 * letters on a sign. What reaches over the edge stays a little bright, or the outline would break. Something black that stands alone
 * in the sky needs its light, or nobody would see it. */
function switchOff(pieces: readonly Piece[], shapes: readonly Outline[][]): Piece[] {
  const inside = pieces.map((piece, i) => {
    if (piece.color !== COLORS.black) return 0;
    const corners = edge(piece).map((p) => copied(piece, 0, p));
    const border = corners.flatMap(([x, y], i) => { const [u, v] = corners[(i + 1) % corners.length]!; const points = Math.min(20, Math.ceil(Math.hypot(u - x, v - y) / 0.12)); return Array.from({ length: points }, (_, k): Flat => [x + ((u - x) * k) / points, y + ((v - y) * k) / points]); });
    return pieces.reduce((most, other, j) => {
      if (j === i || other.color === COLORS.black || area(other) < 1.3 * area(piece) || (j > i && depth(other) >= depth(piece))) return most;
      const well = border.filter(([x, y]) => [[RIM, 0], [-RIM, 0], [0, RIM], [0, -RIM]].every(([dx, dy]) => holds(shapes[j]!, x + dx!, y + dy!)));
      return Math.max(most, well.length / border.length);
    }, 0);
  });
  return pieces.map((piece, i) => {
    // All the stripes of a tiger look the same.
    const alike = inside.filter((_, j) => pieces[j]!.name === piece.name);
    const off = inside[i]! > 0.4 && alike.filter((k) => k === 1).length * 2 >= alike.length;
    if (!off && inside[i]! < 0.75) return piece;
    return { ...piece, color: off ? OFF : DIM, share: piece.share * (off ? 0.45 : 0.7) };
  });
}
/** How far something is in front. */
const depth = (piece: Piece): number => ('at' in piece ? piece.at[2] : 'corners' in piece ? piece.corners[0]![2] : piece.from[2]);

/** The plane that something flat lies in, if it faces the audience. */
const plane = (piece: Piece): number | undefined => ('corners' in piece && piece.corners.every((c) => c[2] === piece.corners[0]![2]) ? piece.corners[0]![2] : undefined);

/** How much of something flat is left to see, once others are painted over it. */
function seen(pieces: readonly Piece[], shapes: readonly Outline[][], i: number): number {
  const z = plane(pieces[i]!);
  if (z === undefined) return 1;
  const move = JSON.stringify(pieces[i]!.move);
  const [left, low, right, high] = shapes[i]![0]!.box;
  const above = shapes.filter((other, j) => j > i && plane(pieces[j]!) === z && other.some(({ box }) => box[0] < right && box[2] > left && box[1] < high && box[3] > low) && JSON.stringify(pieces[j]!.move) === move);
  if (above.length === 0) return 1;
  const alone = shapes[i]!.slice(0, 1);
  const STEPS = 14;
  let all = 0, free = 0;
  for (let v = 0.5; v < STEPS; v++)
    for (let u = 0.5; u < STEPS; u++) {
      const [x, y] = [left + ((right - left) * u) / STEPS, low + ((high - low) * v) / STEPS];
      if (!holds(alone, x, y)) continue;
      all++;
      if (!above.some((other) => holds(other, x, y))) free++;
    }
  return all < 6 ? 1 : free / all;
}

/** Black becomes dark, and what is hidden behind something else needs no drones. */
export function paint(all: readonly Piece[]): Piece[] {
  const shapes = all.map(outlines);
  return switchOff(all, shapes).flatMap((piece, i) => {
    const part = seen(all, shapes, i);
    return part < 0.03 ? [] : [{ ...piece, share: piece.share * Math.max(0.08, part) }];
  });
}
