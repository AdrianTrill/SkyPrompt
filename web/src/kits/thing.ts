// One thing of a scene, from words to pieces. There are two notations: the short one of the library, with numbers, and
// the one with phrases, which people can read and a language model can write:
//
//   beast legs 1.4 mane horse color brown              the short one
//   animal, running, long legs, brown body             the same in phrases
//   the horse, running, wearing red top hat            a shape of the library by its name
//   object, wide silver box, two amber toast top       anything else, part by part
//   red text HELLO                                      letters
import { KITS, readOptions } from './kits.ts';
import { letters } from './letters.ts';
import { SHARED, isPhrases } from './lines.ts';
import { COUNTS, SIZES, buildObject, type Lookup } from './object.ts';
import { BOTH_HANDS, HATS, PROPS, SKETCHED_PROPS, canopy } from './people.ts';
import type { Vec3 } from '../shape.ts';
import { hex, isColor, mirroredModel, place, placeModel, smooth, tiltedModel, toward, type Model, type Piece } from './pen.ts';
import { NATURAL, SAID, readPhrases, say, type Options } from './phrases.ts';
import { RIDES } from './rides.ts';
import { RecipeError, bounds, isSketch, sketch } from './sketch.ts';
import { DOING, inPose, recolor } from './variants.ts';

/** Finds the recipe of a known shape by its name. */
export type Known = (name: string) => string | undefined;

export interface Size {
  left: number;
  right: number;
  low: number;
  high: number;
  size: number;
}
export const measure = (m: Pick<Model, 'pieces'>): Size => {
  const { left, right, low, high } = bounds(m.pieces);
  return { left, right, low, high, size: Math.max(right - left, high - low) };
};

/** Splits "top hat red" or "red top hat" into a name of the list and a color. */
export function named(list: Record<string, unknown>, words: string, what: string): [name: string, color: string] {
  if (Object.hasOwn(list, words)) return [words, '']; // "ice cream" has no color
  const parts = words.split(' ');
  for (const [color, name] of [[parts.at(-1)!, parts.slice(0, -1).join(' ')], [parts[0]!, parts.slice(1).join(' ')]] as const) if (isColor(color) && Object.hasOwn(list, name)) return [name, color];
  throw new RecipeError(`there is no ${what} called "${words}"`);
}

function propPieces(words: string, known: Known): [name: string, pieces: Model['pieces']] {
  let name = '';
  let color = '';
  try {
    [name, color] = named({ ...PROPS, ...SKETCHED_PROPS }, words, 'thing to hold');
  } catch (error) {
    // Anything can be held: "holding the cat", "holding small red box".
    const model = words.startsWith('the ') ? readThing(words, known) : works(() => buildObject([words], lookup(known))) ? buildObject([words], lookup(known)) : undefined;
    if (!model) throw error;
    const { left, right, low, high, size } = measure(model);
    // A shovel or a bat is much longer than a cup, and the hand is not at its middle.
    const long = Math.min(right - left, high - low) < 0.36 * size;
    const scale = (long ? 2.2 : 1.1) / size;
    return [words, place(model.pieces, scale, (-(left + right) / 2) * scale, (-(low + high) / 2) * scale + (long ? 0.55 : 0.3))];
  }
  if (Object.hasOwn(PROPS, name)) return [name, PROPS[name]!(color)];
  const pieces = sketch(SKETCHED_PROPS[name]!.split(';')).pieces;
  const main = pieces[0]!.color;
  return [name, color ? pieces.map((piece) => (piece.color === main ? { ...piece, color: hex(color) } : piece)) : pieces];
}

export const works = (attempt: () => unknown): boolean => {
  try {
    attempt();
    return true;
  } catch {
    return false;
  }
};

export function wear(m: Model, words: string): Model {
  const { at, size, slim = 1 } = m.head;
  const [name, color] = named(HATS, words, 'hat');
  const wide = ['headphones', 'sunglasses', 'halo'].includes(name) ? size : size * slim;
  return { ...m, pieces: [...m.pieces, ...place(HATS[name]!(color), wide, at[0], at[1] + size * 0.42, at[2])] };
}
export function hold(m: Model, words: string, known: Known = nothing): Model {
  const [name, pieces] = propPieces(words, known);
  const [x, y, z] = m.hand;
  const scale = Math.min(1.1, measure(m).size / 3.6);
  if (name === 'umbrella') {
    // It has to be above the head and the hat, or nobody would see the face.
    const { at, size } = m.head;
    const top = Math.max(...m.pieces.map((piece) => bounds([piece])).filter((b) => b.left < at[0] + 0.3 * size && b.right > at[0] - 0.3 * size).map((b) => b.high));
    const color = words.split(' ').find(isColor) ?? '';
    return { ...m, pieces: [...m.pieces, ...place(canopy(color, [x, y - 0.4 * scale], [at[0] + (x - at[0]) * 0.24, top + 0.02 * size], Math.max(1.25 * size, 0.36 * measure(m).size)), 1, 0, 0, z + 0.15)] };
  }
  return { ...m, pieces: [...m.pieces, ...place(pieces, scale, BOTH_HANDS.has(name) ? m.head.at[0] : x, y, z + 0.15)] };
}
/** Something on the back of an animal, or on the head of everybody else. */
function carry(m: Model, words: string, known: Known): Model {
  const { size: wanted, thing } = amount(words);
  const load = readThing(/^(the |text )/.test(thing) ? thing : `object, ${thing}`, known);
  const { left, right, size } = measure(load);
  const high = Math.abs(m.back[0] - m.head.at[0]) < 0.2 * m.head.size ? m.head.at[1] + 0.45 * m.head.size : m.back[1];
  const scale = (0.5 * wanted * measure(m).size) / size;
  const moved = placeModel(load, scale, m.back[0] - ((left + right) / 2) * scale, high - load.ground * scale - 0.03 * size * scale, m.back[2]);
  return { ...m, pieces: [...m.pieces, ...moved.pieces] };
}

/** Fire from the mouth, to the side that somebody looks to. */
function breathe(m: Model, color: string): Model {
  const [x, y, z] = m.head.at;
  const s = m.head.size;
  const [ahead, down] = [m.hand[0] - x, y - m.hand[1]];
  const front = Math.abs(ahead) < 0.3 * s || m.pieces.some((piece) => piece.name === 'pupils');
  const long = Math.max(1.5 * s, 0.32 * measure(m).size);
  const at: Vec3 = front ? [x + 0.42 * s, y - 0.22 * s, z + 0.5 * s] : [x + Math.sign(ahead) * Math.min(Math.abs(ahead), 1.7 * s), y - Math.min(down, 0.4 * s), z];
  const angle = front ? -16 : ahead > 0 ? -8 : 188;
  // Flames spread out from the mouth and end in tongues.
  const TONGUES = [[0, 0.05], [0.24, 0.15], [0.5, 0.27], [0.8, 0.44], [0.76, 0.24], [1.0, 0.25], [0.86, 0.06], [1.08, -0.05], [0.84, -0.14], [0.94, -0.34], [0.66, -0.25], [0.4, -0.2], [0.18, -0.12], [0, -0.05]] as const;
  const flame = (length: number, tint: string, near: number): Piece => smooth('fire', tint, TONGUES.map(([u, v]) => toward(toward(at, angle, u * length, at[2] + near), angle + 90, v * length)), { weight: 1.3, move: { type: 'pulse', growth: 0.12 } });
  return { ...m, pieces: [...m.pieces, flame(long, color, 0.1), flame(0.6 * long, 'yellow', 0.1)] };
}

const nothing: Known = () => undefined;
export const lookup = (known: Known): Lookup => (name) => readThing(`the ${name}`, known);

/** The old notation: a kit with its options, a sketch, or the name of a ride. */
export function readShort(lines: readonly string[], below = false): Model {
  // "rocket" is a kit, but whoever is "on rocket" rides one that lies on its side.
  if (lines.length === 1 && Object.hasOwn(RIDES, lines[0]!) && (below || !Object.hasOwn(KITS, lines[0]!))) return sketch(RIDES[lines[0]!]!.split(';'));
  if (isSketch(lines[0]!)) return sketch(lines);
  const words = lines[0]!.trim().split(/\s+/);
  const name = words.shift()!;
  if (!Object.hasOwn(KITS, name)) throw new RecipeError(`there is no kit called "${name}"`);
  if (lines.length > 1) throw new RecipeError(`only a sketch has several lines`);
  return KITS[name]!.build(readOptions(name, words) as never);
}

const POSES: Readonly<Record<string, string>> = { ...Object.fromEntries(Object.entries(DOING).map(([pose, word]) => [word, pose])), rearing: 'rear', grazing: 'graze', reaching: 'hold', howling: 'howl', kneeling: 'kneel', flying: 'fly', pointing: 'point', thinking: 'think', climbing: 'climb', punching: 'punch', praying: 'pray', lifting: 'lift', riding: 'ride', pushing: 'push', saluting: 'salute' };

/** What the small model may say about somebody from the library. */
export const POSE_WORDS = Object.keys(POSES).filter((word) => word !== 'reaching');

/** A shape of the library, perhaps in another color or pose. Colors and poses that it doesn't have are left out. */
function readKnown(name: string, phrases: readonly string[], known: Known): [Model, rest: string[]] {
  let recipe = known(name) ?? known(name.replace(/s$/, ''));
  if (!recipe) throw new RecipeError(`nothing is called "${name}"`);
  const kit = recipe.split(/[ ;,]/)[0]!;
  const rest: string[] = [];
  for (const phrase of phrases) {
    const pose = POSES[phrase];
    const does: boolean = isPhrases(recipe.split(/[;\n]/)[0]!) || (KITS[kit] !== undefined && 'pose' in KITS[kit].defaults && KITS[kit].words.pose!.includes(pose ?? ''));
    if (isColor(phrase)) recipe = recolor(recipe, phrase);
    else if (pose) recipe = does ? inPose(recipe, pose, phrase) : recipe;
    else rest.push(phrase);
  }
  return [READ.scene(recipe, known), rest];
}
/** recipe.ts puts scenes together and needs this file, so it hands over its reader. */
export const READ: { scene(recipe: string, known: Known): Model } = {
  scene: () => {
    throw new RecipeError('no scenes yet');
  },
};

function build(kind: string, phrases: string[], known: Known): [Model, rest: string[]] {
  if (kind.startsWith('the ')) return readKnown(kind.slice(4), phrases, known);
  if (kind === 'object') {
    const all = phrases.filter((phrase) => !SHARED.test(phrase));
    return [buildObject(all, lookup(known)), phrases.filter((phrase) => SHARED.test(phrase))];
  }
  const text = kind.match(/^(?:(\S+) )?text (.+)$/);
  if (text) {
    const words = text[2]!.split(' ');
    const last = words.length > 1 && isColor(words.at(-1)!) ? words.pop()! : '';
    return [letters(words.join(' '), text[1] && isColor(text[1]) ? text[1] : last || 'white'), phrases];
  }
  const name = SAID[kind]?.name ?? kind;
  if (kind === 'building' || kind === 'flag') {
    const { options, rest } = kind === 'building' ? readBuilding(KITS.building!.defaults, phrases) : readFlag(KITS.flag!.defaults, phrases);
    return [KITS[kind]!.build(options as never), rest];
  }
  if (!Object.hasOwn(SAID, kind)) throw new RecipeError(`there is no kit called "${kind}"`);
  const { options, rest } = readPhrases(kind, KITS[name]!.defaults, phrases);
  return [KITS[name]!.build(options as never), rest];
}


/** Reads one thing: how many, how large, what, and phrases that say more. */
export function readThing(line: string, known: Known = nothing): Model {
  const [first, ...phrases] = line.split(',').map((phrase) => phrase.trim()).filter(Boolean) as [string, ...string[]];
  const [model, rest] = build(first, phrases, known);
  return rest.reduce((m, phrase) => {
    const [verb, ...words] = phrase.split(' ');
    const what = words.join(' ');
    switch (verb) {
      case 'wearing': return wear(m, what);
      case 'holding': return hold(m, what, known);
      case 'carrying': return carry(m, what, known);
      case 'breathing': return breathe(m, words.find(isColor) ?? 'orange');
      case 'facing': return what === 'left' ? mirroredModel(m) : m;
      case 'tilted': return tiltedModel(m, what === 'left' ? 18 : -18);
      case 'upside-down': { const { low, high } = measure(m); return { ...placeModel(tiltedModel(m, 180), 1, 0, low + high), ground: low }; }
      case 'lying': { const turned = tiltedModel(m, -90); return { ...turned, ground: measure(turned).low }; }
    }
    throw new RecipeError(`"${phrase}" says nothing about ${first}`);
  }, model);
}

/** Splits "three small the cat" into how many, how large, and the thing. */
export function amount(line: string): { count: number; size: number; thing: string } {
  const words = line.split(' ');
  let [count, size] = [1, 1];
  if (Object.hasOwn(COUNTS, words[0]!)) count = COUNTS[words.shift()!]!;
  if (Object.hasOwn(SIZES, words[0]!)) size = { tiny: 0.4, small: 0.65, big: 1.4, huge: 2 }[words.shift()!]!;
  return { count: Math.min(9, count), size, thing: words.join(' ') };
}

// Buildings and flags have phrases of their own: a building is a row of blocks, and a flag a list of colors.
const WIDTHS = { narrow: 0.95, wide: 2.7, huge: 3.8, '': 1.7 };
const HEIGHTS = { low: 0.95, tall: 2.7, towering: 4.2, '': 1.6 };
const ROOFS = ['gable', 'flat', 'hip', 'cone', 'dome', 'onion', 'spire', 'crenel', 'steps', 'pagoda'];
const EXTRAS = 'chimney cross redcross moon star flag clock rotor bell columns awning'.split(' ');
/** For the grammar. */
export const BUILDING_WORDS = { extras: EXTRAS, before: ['top', 'left', 'right', 'no', 'low', 'tall', 'towering', 'narrow', 'wide', 'huge', ...ROOFS], nouns: ['block', 'roof', 'windows', 'door', ...EXTRAS] };

function readBuilding(defaults: Options, phrases: readonly string[]): { options: Options; rest: string[] } {
  const options: Options = structuredClone(defaults);
  const rest: string[] = [];
  const blocks: { x: number; w: number; h: number; roof: string; color: string; foot: number }[] = [];
  let windows: boolean | undefined;
  for (const phrase of phrases) {
    const words = phrase.split(' ');
    const noun = words.pop()!;
    const color = words.find(isColor);
    const has = (word: string) => words.includes(word);
    if (['block', 'tower', 'house'].includes(noun)) {
      const w = WIDTHS[(['narrow', 'wide', 'huge'] as const).find(has) ?? ''];
      const h = HEIGHTS[(['low', 'tall', 'towering'] as const).find(has) ?? ''];
      const last = blocks.at(-1);
      let [x, foot] = [0, 0];
      if (last && has('top')) [x, foot] = [last.x, last.foot + last.h];
      else if (last && has('left')) x = Math.min(...blocks.map((b) => b.x - b.w / 2)) - w / 2;
      else if (last) x = Math.max(...blocks.map((b) => b.x + b.w / 2)) + w / 2;
      blocks.push({ x, w, h, roof: ROOFS.find(has) ?? 'flat', color: color ?? 'cream', foot });
    } else if (noun === 'roof' && color) options.roof = color;
    else if (noun === 'windows') { windows = !has('no'); if (color) options.second = color; }
    else if (noun === 'door') { options.door = has('no') ? [0, 0, 0] : has('wide') ? [0, 1, 1] : [0, 0.5, 0.85]; if (color) options.accent = color; }
    else if (EXTRAS.includes(noun)) { options.extra = noun; if (color) options.accent = color; }
    else rest.push(phrase);
  }
  if (blocks.length === 0) blocks.push({ x: 0, w: 2.4, h: 1.6, roof: 'gable', color: 'cream', foot: 0 });
  if (blocks.length > 9) throw new RecipeError('a building can have up to 9 blocks');
  options.block = blocks.map(({ x, w, h, roof, color, foot }) => {
    const glass = windows ?? true;
    return [x.toFixed(2), String(w), String(h), roof, color, glass ? String(Math.max(1, Math.round(w / 0.8))) : '0', glass ? String(Math.max(1, Math.round(h / 0.95))) : '0', foot.toFixed(2)];
  });
  return { options, rest };
}

const SIGNS = 'disc star stars moon sun leaf triangle corner plus ring'.split(' ');
export const FLAG_WORDS = { cloths: ['stripes', 'stripes down', 'cloth', 'cross', 'bend'], signs: SIGNS };
function readFlag(defaults: Options, phrases: readonly string[]): { options: Options; rest: string[] } {
  const options: Options = structuredClone(defaults);
  const rest: string[] = [];
  for (const phrase of phrases) {
    const words = phrase.split(' ');
    const colors = words.filter(isColor);
    const last = words.at(-1)!;
    const what = words.find((word) => ['stripes', 'cloth', 'cross', 'bend'].includes(word));
    if (what && colors.length > 0) {
      options.colors = colors.join(' ');
      options.stripes = what === 'stripes' ? (last === 'down' ? 'down' : 'across') : what === 'cloth' ? 'plain' : what;
    } else if (SIGNS.includes(last) && colors.length < 2) { options.sign = last; if (colors[0]) options.mark = colors[0]; }
    else rest.push(phrase);
  }
  return { options, rest };
}

const closest = (levels: Readonly<Record<string, number>>, value: number) => Object.entries(levels).reduce((best, level) => (Math.abs(Math.log(level[1] / value)) < Math.abs(Math.log(best[1] / value)) ? level : best))[0];

/** Says a line of the old notation in phrases, or gives nothing if it is a sketch. */
export function inPhrases(line: string): string | undefined {
  const words = line.trim().split(/\s+/);
  const name = words[0]!;
  if (!Object.hasOwn(KITS, name) || isSketch(line)) return undefined;
  const { defaults } = KITS[name]!;
  const given = new Set(words.filter((word) => Object.hasOwn(defaults, word)));
  const options = readOptions(name, words.slice(1));
  if (name === 'flag') {
    const { stripes, colors, sign, mark } = options as Record<string, string>;
    const kind = { across: 'stripes', down: 'stripes down', plain: 'cloth', cross: 'cross', bend: 'bend' }[stripes!];
    return ['flag', `${colors} ${kind}`, ...(sign === 'none' ? [] : [`${mark} ${sign}`])].join(', ');
  }
  if (name === 'building') {
    const blocks = (options.block as string[][]).map(([x, w, h, roof = 'flat', color = 'cream', across = '0', , foot = '0']) => ({ x: Number(x), w: Number(w), h: Number(h), roof, color, glass: Number(across) > 0, foot: Number(foot) }));
    const ground = blocks.filter((b) => b.foot === 0);
    const main = ground.reduce((a, b) => (Math.abs(b.x) < Math.abs(a.x) || (b.x === a.x && b.w > a.w) ? b : a), ground[0] ?? blocks[0]!);
    const order = [main, ...blocks.filter((b) => b.foot > 0 && Math.abs(b.x - main.x) < 0.2), ...ground.filter((b) => b !== main && b.x < main.x).sort((a, b) => b.x - a.x), ...ground.filter((b) => b !== main && b.x >= main.x).sort((a, b) => a.x - b.x)];
    const said = order.map((b) => [b === main ? '' : b.foot > 0 ? 'top' : b.x < main.x ? 'left' : 'right', closest(WIDTHS, b.w), closest(HEIGHTS, b.h), b.color, b.roof === 'none' ? 'flat' : b.roof, 'block'].filter(Boolean).join(' '));
    const [, wide = 0, high = 0] = options.door as number[];
    return ['building', ...said, ...(blocks.some((b) => b.roof !== 'flat') ? [`${options.roof as string} roof`] : []), blocks.some((b) => b.glass) ? `${options.second as string} windows` : 'no windows', high === 0 ? 'no door' : `${wide >= 0.8 ? 'wide ' : ''}${options.accent as string} door`, ...(options.extra === 'none' ? [] : [options.extra as string])].join(', ');
  }
  const kind = NATURAL[name];
  return kind && [kind, ...say(kind, defaults, options, given)].join(', ');
}
