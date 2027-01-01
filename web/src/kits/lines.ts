// Changes a recipe in phrases: another color, another pose. A recipe is a list of lines, and a line a list of phrases.
//
//   right small animal, sitting, brown body      where "right", many "small", kind "animal", phrases "sitting", "brown body"
import { ADJECTIVES, COUNTS, SIZES } from './object.ts';
import { isColor } from './pen.ts';
import { SAID } from './phrases.ts';
import { isSketch } from './sketch.ts';

export interface Line {
  where: string; // empty for the first one
  many: string; // "three", "small", "three small"
  kind: string;
  phrases: string[];
}

/** Whether a line is written in phrases, and not in the short notation of the library. */
export const isPhrases = (line: string): boolean => /^(the |object\b|(\S+ )?text )|,/.test(line) && !isSketch(line);

const WHERE = ['on', 'in', 'right', 'left', 'close', 'leash', 'above left', 'above right', 'above', 'top', 'below', 'behind', 'front', 'around', 'carrying'];
const AMOUNT = new RegExp(`^((?:(?:${Object.keys(COUNTS).join('|')}) )?(?:(?:${Object.keys(SIZES).join('|')}) )?)(.*)$`);
export const readLines = (recipe: string): Line[] =>
  recipe.split('\n').map((line, i) => {
    const where = i > 0 ? (WHERE.find((word) => line.startsWith(`${word} `)) ?? '') : '';
    const [, many, thing] = AMOUNT.exec(where ? line.slice(where.length + 1) : line)!;
    const [kind, ...phrases] = thing!.split(', ');
    return { where, many: many!.trim(), kind: kind!, phrases };
  });
export const writeLines = (lines: readonly Line[]): string => lines.map(({ where, many, kind, phrases }) => [where, many, [kind, ...phrases].join(', ')].filter(Boolean).join(' ')).join('\n');

/** Phrases that every kind of thing can have. */
export const SHARED = /^(wearing|holding|carrying|breathing|facing|tilted|upside-down|lying)\b/;
export const replaceColor = (phrase: string, from: string, to: string): string => phrase.split(' ').map((word) => (word === from ? to : word)).join(' ');
export const colorsIn = (phrase: string): string[] => phrase.split(' ').filter(isColor);
export const isPose = (kind: string, phrase: string): boolean => phrase.split(' ').every((word) => Object.hasOwn(SAID[kind]?.poses ?? {}, word));

/** The phrase that has the color of the whole thing, for every kit. */
const MAIN: Readonly<Record<string, RegExp>> = {
  animal: /\bbody$/, cub: /\bbody$/, biped: /\bbody$/, bird: /\b(body|wings)$/, flyer: /\b(body|wings)$/, fish: /\bbody$/, bug: /\bbody$/, octopus: /\b(head|body|arms)$/,
  car: /\bbody$/, train: /\bbody$/, bike: /\b(frame|body)$/, ship: /\bhull$/, plane: /\b(body|wings)$/, rocket: /\bbody$/, tree: /\b(crown|leaves)$/, flower: /\bpetals$/, face: /^(?!.*ears).*\bface$/,
  person: /\b(dress|gown|suit|robe|armor|coat|spacesuit|kimono|shirt|top|sweater|jacket)$/,
}; // prettier-ignore
const NOUN: Readonly<Record<string, string>> = { person: 'shirt', bike: 'frame', ship: 'hull', tree: 'crown', flower: 'petals', face: 'face', octopus: 'head' };

/** The whole thing in another color. Nothing if that can't be said, or if it has this color. */
export function recolored(line: Line, color: string): Line | undefined {
  const { kind, phrases } = line;
  if (kind.startsWith('the ')) return { ...line, phrases: [color, ...phrases.filter((phrase) => !isColor(phrase))] };
  const text = /^(?:(\S+) )?text (.+)$/.exec(kind);
  if (text) return { ...line, kind: `${color} text ${text[2]}` };
  if (kind === 'object' || kind === 'building') {
    const from = colorsIn(phrases[0]!)[0];
    if (from === color) return undefined;
    if (from) return { ...line, phrases: phrases.map((phrase) => (SHARED.test(phrase) ? phrase : replaceColor(phrase, from, color))) };
    if (kind === 'building') return undefined;
    const words = phrases[0]!.split(' ');
    const at = words.findIndex((word) => !Object.hasOwn(COUNTS, word) && !Object.hasOwn(SIZES, word) && !ADJECTIVES.includes(word));
    return { ...line, phrases: [[...words.slice(0, at), color, ...words.slice(at)].join(' '), ...phrases.slice(1)] };
  }
  const main = MAIN[kind];
  if (!main) return undefined;
  let found = false;
  const changed = phrases.map((phrase) => {
    if (SHARED.test(phrase) || !main.test(phrase)) return phrase;
    found = true;
    const from = colorsIn(phrase)[0];
    if (from) return replaceColor(phrase, from, color);
    const words = phrase.split(' ');
    return [...words.slice(0, -1), color, words.at(-1)].join(' ');
  });
  if (found) return { ...line, phrases: changed };
  const at = phrases.findIndex((phrase) => !isPose(kind, phrase));
  const added = `${color} ${NOUN[kind] ?? 'body'}`;
  return { ...line, phrases: [...phrases.slice(0, at < 0 ? phrases.length : at), added, ...phrases.slice(at < 0 ? phrases.length : at)] };
}

/** What each kind can be told to do. */
export const DOES: Readonly<Record<string, readonly string[]>> = {
  animal: ['running', 'walking', 'jumping', 'sitting', 'sleeping', 'lying', 'standing', 'howling', 'rearing'],
  person: ['waving', 'dancing', 'running', 'jumping', 'cheering', 'sitting', 'walking', 'kneeling', 'kicking', 'meditating', 'pointing', 'swimming', 'flying', 'climbing', 'bowing', 'saluting', 'praying', 'thinking', 'standing'],
  cub: ['waving', 'hugging', 'cheering', 'standing', 'sitting'],
  fish: ['jumping', 'swimming'],
};
const POSES = new Set([...Object.values(DOES).flat(), 'reaching', 'grazing', 'heroic', 'punching', 'lifting', 'riding', 'pushing']);

/** The same thing doing something else. A mood stays: "running smiling". */
export function posed(line: Line, word: string): Line | undefined {
  const known = line.kind.startsWith('the ');
  if (!known && !DOES[line.kind]?.includes(word) && !(line.kind === 'person' && word === 'reaching')) return undefined;
  const phrases = line.phrases
    .map((phrase) => (SHARED.test(phrase) && phrase !== 'lying' ? phrase : POSES.has(phrase) || (!known && isPose(line.kind, phrase)) ? phrase.split(' ').filter((said) => !POSES.has(said)).join(' ') : phrase))
    .filter(Boolean);
  const mood = !known && phrases[0] && isPose(line.kind, phrases[0]) ? phrases.shift()! : '';
  return { ...line, phrases: [[word, mood].filter(Boolean).join(' '), ...phrases] };
}
