// A recipe describes a scene in a few lines. It is short enough for a small language model to write, and like a shape
// it is data, never code. The first line is a thing (thing.ts explains the notations). Every other line starts with a
// word that says how it belongs to what is there already:
//
//   animal, sitting, stout brown body, short legs, round ears, wearing gold crown
//   on object, long magenta bar, two cyan wheels
//   left small the mouse
//   above three tiny object, red heart
//
// on, in: it is below the others, and they stand on it or sit in it
// right, left, above, top, below, behind, front: where it is ("top" touches, "above" floats). close: right and touching. leash: right, on a leash
// around: several of it all around. carrying: it is on the back of the first thing
// below sea, grass, sand, snow, road or floor: the ground under everything
// wears, holds, with: the same as "wearing", "holding" and "right", in the older notation
//
// Lines can also be separated by ";".
import { parseShape, type Shape } from '../shape.ts';
import { KITS, readOptions } from './kits.ts';
import { isPhrases } from './lines.ts';
import { COLORS, area, ball, finish, panel, placeModel, shade, tube, type Model, type Piece, type Point } from './pen.ts';
import { RIDES, SEATS } from './rides.ts';
import { paint } from './paint.ts';
import { RecipeError, bounds, isSketch, sketch } from './sketch.ts';
import { POSE_WORDS, READ, amount, hold, measure, readShort, readThing, wear, works, type Known } from './thing.ts';

export { KITS } from './kits.ts';
export { inPhrases, type Known } from './thing.ts';

const CONNECTORS = ['wears', 'holds', 'on', 'in', 'with', 'right', 'left', 'close', 'leash', 'above', 'top', 'below', 'behind', 'front', 'around', 'carrying'] as const;

/** How large something is, compared with the first thing, if nobody says it. */
const USUAL: Readonly<Record<string, number>> = { right: 1, left: 1, close: 1, leash: 0.6, above: 0.6, top: 0.6, below: 0.6, behind: 1.5, front: 0.45, around: 0.26, carrying: 0.5 };
const GROUPED = /^(bird|flyer|plane|fish)\b/;

/** One thing, or several of the same side by side. */
function readGroup(thing: string, count: number, known: Known): Model {
  const one = isPhrases(thing) ? readThing(thing, known) : readShort([thing]);
  if (count === 1) return one;
  const { left, right, low, high } = measure(one);
  const [wide, tall] = [right - left, high - low];
  // Birds fly in a V, and more than five of anything stand in two rows.
  const flying = GROUPED.test(thing) || /^the .*(bird|bat|butterfly|bee|plane|fish|dove|gull|goose)/.test(thing);
  const rows = count > (flying ? 3 : 5) ? 2 : 1;
  const pieces = Array.from({ length: count }, (_, i): Piece[] => {
    const row = rows === 2 && i >= Math.ceil(count / 2) ? 1 : 0;
    const inRow = rows === 1 ? count : row === 0 ? Math.ceil(count / 2) : Math.floor(count / 2);
    const k = row === 0 ? i : i - Math.ceil(count / 2);
    const x = (k - (inRow - 1) / 2) * 1.08 * wide;
    const y = flying ? Math.abs(k - (inRow - 1) / 2) * -0.42 * tall - row * 1.15 * tall : row * 1.06 * tall;
    return placeModel(one, 1, x, y, row * -0.2).pieces;
  }).flat();
  const all = measure({ pieces });
  return { ...one, pieces, back: [0, all.high, 0], hand: [all.right, (all.low + all.high) / 2, 0], ground: flying ? all.low : one.ground };
}

/** A scene, and how large its first thing is in it. */
interface Scene extends Model {
  unit: number;
}

/** What everything stands on, or swims in: a strip that is as wide as the scene. */
export const GROUNDS: Readonly<Record<string, readonly [color: string, second: string]>> = { sea: ['blue', 'cyan'], grass: ['green', 'lime'], sand: ['amber', 'cream'], snow: ['white', 'silver'], road: ['grey', 'white'], floor: ['brown', 'gold'] };
function ground(first: Scene, what: string): Scene {
  const [color, second] = GROUNDS[what]!;
  const { left, right } = measure(first);
  const [middle, wide, deep] = [(left + right) / 2, 1.18 * (right - left) + 0.1 * first.unit, 0.13 * first.unit];
  const top = first.ground + (what === 'sea' ? 0.05 : 0) * first.unit;
  const at = (k: number, y: number, z = 0): Point => [middle + (k - 0.5) * wide, y, z];
  const wave = (y: number, name: string, tint: string, slide: number) => tube(name, tint, Array.from({ length: 11 }, (_, i) => at(i / 10, y + (i % 2 ? 0.03 : -0.03) * first.unit, 0.1)), 0, 0, { weight: 1.6, move: { type: 'slide', axis: [1, 0, 0], distance: slide * first.unit } });
  const strip = panel(what, color, [at(0, top), at(1, top), at(what === 'sea' ? 0.97 : 1, top - deep), at(what === 'sea' ? 0.03 : 0, top - deep)], { weight: 0.8 });
  const more =
    what === 'sea' ? [wave(top, 'wave', second, 0.03), wave(top - 0.55 * deep, 'wave', 'white', -0.03)]
    : what === 'road' ? [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => tube('line', second, [at(k - 0.05, top - deep / 2, 0.08), at(k + 0.05, top - deep / 2, 0.08)], 0, 0, { weight: 1.8 }))
    : what === 'grass' ? Array.from({ length: 9 }, (_, i) => panel('blades', second, [at((i + 0.3) / 9, top - 0.02), at((i + 0.5) / 9, top + 0.45 * deep), at((i + 0.7) / 9, top - 0.02)], { weight: 1.5 }))
    : [tube('edge', second, [at(0, top, 0.08), at(1, top, 0.08)], 0, 0, { weight: 1.6 })];
  return { ...first, pieces: [strip, ...more, ...first.pieces], ground: top - deep };
}

const isText = (thing: string) => /^(\S+ )?text /.test(thing);
/** How much larger the letters above or below something have to be. One letter is as high as 1. */
const lettering = (words: string, { left, right }: { left: number; right: number }, wide: number, unit: number): number =>
  Math.min((words.length <= 8 ? 0.22 : 0.18) * Math.max(unit, 0.62 * wide), (1.5 * wide) / (right - left));

/** Whoever stands looks at the audience, but nobody can sit on the back of an animal then. So it walks. */
function mount(thing: string, known: Known): string {
  const recipe = thing.startsWith('the ') ? (known(thing.slice(4).split(',')[0]!) ?? '') : thing;
  if (/^beast /.test(thing)) return /\bpose (?!stand|sit)/.test(thing) ? thing : `${thing} pose walk`;
  return /^(beast |animal\b)/.test(recipe) && !POSE_WORDS.some((word) => thing.includes(`, ${word}`)) ? `${thing}, walking` : thing;
}

/** Adds one more line to a scene. */
function combine(first: Scene, connector: string, lines: readonly string[], known: Known): Scene {
  const { unit } = first;
  // "above left small the moon" is above, but not in the middle.
  const aside = connector === 'above' ? /^(left|right) /.exec(lines[0]!)?.[1] : undefined;
  const words = aside ? lines[0]!.slice(aside.length + 1) : lines[0]!;
  if (connector === 'wears') return { ...wear(first, words), unit };
  if (connector === 'holds') return { ...hold(first, words, known), unit };
  const { count, size, thing } = amount(words);
  if (connector === 'below' && Object.hasOwn(GROUNDS, thing)) return ground(first, thing);
  const phrases = isPhrases(thing) || count > 1 || size !== 1;
  const ride = Object.hasOwn(RIDES, thing) && count === 1;
  const a = measure(first);
  if (connector === 'with' && !phrases) {
    // Side by side, and equally large.
    const second = readShort(lines);
    const b = measure(second);
    const scale = Math.min(1.2, Math.max(0.35, a.size / b.size));
    const moved = placeModel(second, scale, a.right + 0.15 * a.size - b.left * scale, first.ground - second.ground * scale);
    return { ...first, pieces: [...first.pieces, ...moved.pieces] };
  }
  if (connector === 'on' || connector === 'in') {
    const inside = connector === 'in';
    const second = ride ? readShort([thing], true) : phrases ? readGroup(mount(thing, known), count, known) : readShort([mount(lines[0]!, known), ...lines.slice(1)], true);
    const b = measure(second);
    const [seatX, seatY, share] = (ride && SEATS[thing]) || [second.back[0], inside && ride ? 0.1 : second.back[1], inside ? 0.62 : 0.78];
    const scale = (share * b.size) / a.size / size;
    // Nobody sits deeper than the bottom of what they sit in.
    const under = second.pieces.filter((piece) => bounds([piece]).low < seatY - 0.2);
    const hull = (under.length > 0 ? under : second.pieces).reduce((most, piece) => (area(piece) > area(most) ? piece : most));
    const foot = inside ? Math.min(a.low, first.ground) : first.ground;
    const deep = inside ? Math.min(0.28 * (a.high - foot) * scale, Math.max(0.1, 0.94 * (seatY - bounds([hull]).low))) : 0.04 * b.size;
    // Whoever sits in something is behind its front.
    const rider = placeModel(first, scale, seatX - ((a.left + a.right) / 2) * scale, seatY - foot * scale - deep, inside ? -0.24 * b.size * scale : 0);
    return { ...rider, pieces: inside ? [...rider.pieces, ...second.pieces] : [...second.pieces, ...rider.pieces], ground: second.ground, unit: unit * scale };
  }
  const place = connector === 'with' ? 'right' : connector;
  const many = place === 'around' ? 1 : count;
  const read = phrases ? readGroup(thing, many, known) : readShort(lines);
  // Letters need many drones, or nobody can read them next to a large figure.
  const second = isText(thing) ? { ...read, pieces: read.pieces.map((piece) => ({ ...piece, share: piece.share * 2 })) } : read;
  const b = measure(second);
  // Three small birds are as wide as one large one, so what counts is the size of one of them.
  const one = many > 1 ? measure(readGroup(thing, 1, known)).size : b.size;
  const text = ['above', 'below', 'top'].includes(place) ? /^(?:\S+ )?text (.+)$/.exec(thing)?.[1] : undefined;
  const scale = text ? size * lettering(text, b, Math.max(unit, a.right - a.left), unit) : (USUAL[place]! * (place === 'around' ? Math.max(0.6, size) : size) * unit) / one;
  const [w, h] = [(b.right - b.left) * scale, (b.high - b.low) * scale];
  const middle = (b.left + b.right) / 2;
  const put = (x: number, low: number, z = 0) => placeModel(second, scale, x - middle * scale, low - b.low * scale, z);
  const base = first.ground - (second.ground - b.low) * scale;
  const gap = 0.1 * unit;
  let added: Piece[];
  switch (place) {
    case 'right': added = put(a.right + gap + w / 2, base).pieces; break;
    case 'leash': {
      const pet = put(a.right + 0.12 * unit + w / 2, base);
      const [hand, neck] = [first.hand, pet.head.at];
      const middle: Point = [(hand[0] + neck[0]) / 2, Math.min(hand[1], neck[1]) + 0.25 * Math.abs(hand[1] - neck[1]) - 0.03 * unit, 0.15];
      added = [...pet.pieces, tube('leash', 'red', [[hand[0], hand[1], 0.15], middle, [neck[0], neck[1] - 0.3 * pet.head.size, 0.15]], 0, 0, { weight: 2 })];
      break;
    }
    // Two people who hug: their arms overlap, and their bodies nearly touch.
    case 'close': added = put(a.right + w / 2 - (/hugging/.test(thing) ? 0.4 : 0.04) * unit, base, 0.02 * unit).pieces; break;
    case 'left': added = put(a.left - gap - w / 2, base).pieces; break;
    case 'above': {
      // Something small at the side may be a little lower, where there is room.
      const out = Math.max((a.right - a.left) / 2 - 0.1 * w, 0.58 * w);
      const x = (a.left + a.right) / 2 + (aside === 'left' ? -out : aside === 'right' ? out : 0);
      added = put(x, a.high + (aside ? -0.35 * h : gap)).pieces;
      break;
    }
    case 'top': added = put((a.left + a.right) / 2, a.high - 0.04 * h).pieces; break;
    case 'carrying': added = put(first.back[0], (Math.abs(first.back[0] - first.head.at[0]) < 0.2 * first.head.size ? first.head.at[1] + 0.45 * first.head.size : first.back[1]) - 0.04 * h, first.back[2]).pieces; break;
    case 'below': return { ...first, pieces: [...first.pieces, ...put((a.left + a.right) / 2, a.low - gap - h).pieces], ground: a.low - gap - h };
    // What is behind is a little darker, so that it doesn't get mixed up with what is in front of it.
    case 'behind': added = put((a.left + a.right) / 2, base, -0.4 * unit).pieces.map((piece) => ({ ...piece, color: shade(piece.color, 0.72), share: piece.share * 0.8 })); return { ...first, pieces: [...added, ...first.pieces] };
    case 'front': added = put(0.35 * a.left + 0.65 * a.right - 0.15 * w, base - 0.03 * unit, 0.3 * unit).pieces; break;
    default: {
      const n = Math.min(12, count > 1 ? count : 6);
      const [cx, cy] = [(a.left + a.right) / 2, (a.low + a.high) / 2];
      const [rx, ry] = [(a.right - a.left) / 2 + 0.75 * w, (a.high - a.low) / 2 + 0.75 * h];
      added = Array.from({ length: n }, (_, k) => {
        const angle = n < 6 ? ((20 + (140 * k) / Math.max(1, n - 1)) * Math.PI) / 180 : Math.PI / 2 + (2 * Math.PI * k) / n;
        return put(cx + rx * Math.cos(angle), cy + ry * Math.sin(angle) - h / 2, (k % 2) * 0.1).pieces;
      }).flat();
    }
  }
  return { ...first, pieces: [...first.pieces, ...added] };
}

/** The same recipe in its shortest form: every option once, in a fixed order, and none that says what is clear anyway. */
export function shortest(recipe: string): string {
  return recipe
    .split(/[;\n]/)
    .map((line) => {
      const words = line.trim().split(/\s+/);
      const connector = (CONNECTORS as readonly string[]).includes(words[0]!) ? words.shift()! : '';
      const name = words[0]!;
      const thing = connector === 'wears' || connector === 'holds'; // "wears flower crown" has nothing to do with the kit "flower"
      if (thing || isPhrases(words.join(' ')) || !Object.hasOwn(KITS, name) || words.length === 1 || isSketch(words.join(' '))) return line.trim();
      const { defaults } = KITS[name]!;
      const said = new Map<string, string[]>();
      for (let i = 1; i < words.length; ) {
        const key = words[i++]!;
        const values: string[] = [];
        while (i < words.length && !Object.hasOwn(defaults, words[i]!)) values.push(words[i++]!);
        const before = defaults[key];
        const many = Array.isArray(before) && Array.isArray(before[0]);
        said.set(key, many ? [...(said.get(key) ?? []), ...(said.has(key) ? [key] : []), ...values] : values);
      }
      const same = (key: string, values: string[]) => [defaults[key]].flat().join(' ') === values.join(' ');
      const options = Object.keys(defaults).filter((key) => said.has(key) && !same(key, said.get(key)!));
      return [connector, name, ...options.flatMap((key) => [key, ...said.get(key)!])].filter(Boolean).join(' ');
    })
    .filter(Boolean)
    .join('\n');
}

interface Block {
  connector: string; // empty for the first one
  lines: string[];
}
/** Every connector starts a new block. The lines after it belong to it. */
function readBlocks(recipe: string): Block[] {
  const blocks: Block[] = [{ connector: '', lines: [] }];
  for (const line of recipe.split(/[;\n]/).map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
    const word = CONNECTORS.find((c) => line.startsWith(`${c} `));
    if (word) blocks.push({ connector: word, lines: [line.slice(word.length + 1)] });
    else blocks.at(-1)!.lines.push(line);
  }
  return blocks;
}

/**
 * If a phrase would only draw again what the phrases before it have drawn. "Blue cone top of block" is new after another block,
 * because it is about the last one, and "plate top of plate" makes a stack. But nobody needs that five times, so a model that goes
 * round in circles is still found.
 */
export function drawnAlready(phrase: string, before: readonly string[]): boolean {
  const last = before.lastIndexOf(phrase);
  if (last < 0) return false;
  const about = / of ([a-z]+)$/.exec(phrase)?.[1];
  const another = about !== undefined && before.slice(last).some((other) => other.split(' of ')[0]!.split(' ').includes(about));
  return !another || before.filter((other) => other === phrase).length > 3;
}

/** "On the broom" is one that stands upright. Somebody who sits on it means "on broom". */
const SEAT = new RegExp(`^(on|in) the (${Object.keys(RIDES).join('|')})$`, 'gm');

/** Leaves out what a small language model made up, like "color barber", and keeps the rest. Throws if too little is left. */
export function mend(answer: string, known: Known = unknown): string {
  const recipe = answer.replace(SEAT, '$1 $2');
  const mendLine = (line: string): string => {
    const [aside] = /^(?:left|right) /.exec(line) ?? []; // "above right small object, gold moon"
    if (aside) return aside + mendLine(line.slice(aside.length));
    if (isPhrases(line)) {
      const { thing } = amount(line);
      const start = line.slice(0, line.length - thing.length);
      const [kind, ...phrases] = thing.split(',').map((phrase) => phrase.trim()).filter(Boolean) as [string, ...string[]];
      const good: string[] = [];
      for (const phrase of phrases) if (!drawnAlready(phrase, good) && works(() => readThing([kind, ...good, phrase].join(', '), known))) good.push(phrase);
      return start + [kind, ...good].join(', ');
    }
    const [name, ...words] = line.split(' ') as [string, ...string[]];
    if (isSketch(line)) return works(() => sketch([line])) ? line : '';
    if (!Object.hasOwn(KITS, name)) return line; // a ride, or nothing that can be saved
    const said: string[][] = [];
    for (const word of words) {
      if (Object.hasOwn(KITS[name]!.defaults, word)) said.push([word]);
      else said.at(-1)?.push(word);
    }
    return [name, ...said.filter((option) => works(() => readOptions(name, [...option]))).flat()].join(' ');
  };
  // "In box" is a ride, although a box can also be drawn with numbers.
  const fine = (connector: string, line = '') => ['wears', 'holds'].includes(connector) || (['on', 'in'].includes(connector) && Object.hasOwn(RIDES, line));
  const [first, ...others] = readBlocks(recipe).map(({ connector, lines }): Block => ({ connector, lines: fine(connector, lines[0]) ? lines.slice(0, 1) : isSketch(lines[0] ?? '') ? lines.map(mendLine).filter(Boolean) : lines.slice(0, 1).map(mendLine) }));
  if (!first?.lines.length) throw new RecipeError('nothing in this recipe says what to build');
  const scene = readFirst(first, known);
  const blocks = [first, ...others.filter((block) => block.lines.length > 0 && works(() => combine(scene, block.connector, block.lines, known))).slice(0, MOST - 1)];
  const mended = blocks.map(({ connector, lines }) => `${connector} ${lines.join('\n')}`.trim()).join('\n');
  cook('mended', mended, known);
  return mended;
}

const MOST = 6;
const unknown: Known = () => undefined;
const readFirst = ({ lines }: Block, known: Known): Scene => {
  const { count, size, thing } = amount(lines[0]!);
  const phrases = isPhrases(thing) || count > 1 || size !== 1;
  const model = phrases ? readGroup(thing, count, known) : readShort(lines);
  return { ...model, unit: measure(count > 1 ? readGroup(thing, 1, known) : model).size };
};

function readScene(recipe: string, known: Known): Model {
  const [first, ...others] = readBlocks(recipe) as [Block, ...Block[]];
  if (first.lines.length === 0) throw new RecipeError('a recipe starts with a kit or a sketch');
  if (others.length >= MOST) throw new RecipeError(`a recipe can combine up to ${MOST} things`);
  return others.reduce((scene, { connector, lines }) => combine(scene, connector, lines, known), readFirst(first, known));
}
READ.scene = readScene;

/** A shape has room for 64 entries and 128 parts. The smallest pieces of a large scene stay on the ground. */
function fit(pieces: readonly Piece[]): Piece[] {
  const parts = (piece: Piece) => (piece.copies?.count ?? 1) * (piece.mirror ? 2 : 1);
  const kept = [...pieces];
  const worth = (piece: Piece) => (piece.share * area(piece)) / Math.sqrt(parts(piece));
  while (kept.length > 64 || kept.reduce((sum, piece) => sum + parts(piece), 0) > 128) kept.splice(kept.indexOf(kept.reduce((least, piece) => (worth(piece) < worth(least) ? piece : least))), 1);
  return kept;
}

/** In a large scene a face is only a few drones wide. Its brows would cover the eyes then, and pupils that are narrower than a drone
 * would vanish. So the brows are left out, and every pupil gets room for one. */
function plainFaces(pieces: readonly Piece[]): Piece[] {
  const apart = Math.sqrt((0.87 * pieces.reduce((sum, piece) => sum + area(piece), 0)) / 2000); // the drones, more or less
  return pieces.flatMap((piece): Piece[] => {
    if (piece.name !== 'brow' && (piece.name !== 'eye' || piece.color !== COLORS.black)) return [piece];
    const { left, right, low, high } = bounds([piece]);
    if (piece.kind === 'tube') {
      if (right - left > 4.5 * apart) return [piece];
      return piece.name === 'brow' ? [] : [ball('eye', piece.color, piece.via?.[0] ?? piece.from, [1.4 * apart, 1.4 * apart, 0.02])];
    }
    const more = (1.5 * apart) / (right - left);
    if (piece.kind !== 'panel' || more <= 1) return [piece];
    const [x, y] = [(left + right) / 2, (low + high) / 2];
    return [{ ...piece, corners: piece.corners.map(([u, v, z]): [number, number, number] => [x + (u - x) * more, y + (v - y) * more, z]) }];
  });
}

/** Turns a recipe into a shape. Throws a RecipeError or a ShapeError that says what is wrong. */
export function cook(name: string, recipe: string, known: Known = unknown): Shape {
  const model = readScene(recipe, known);
  // The core moves every shape to its place, so only the size matters here: 4 units keep two decimals precise enough.
  return parseShape(finish(name, paint(fit(plainFaces(placeModel(model, 4 / measure(model).size).pieces)))));
}
