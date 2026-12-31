// What one could say, for people who don't know where to begin.
import { simply } from './simply.ts';
import { readable } from './change.ts';
import type { Library } from './library.ts';

/** For the first wish. The library has all of them, so they look as good as they can. */
export const EXAMPLES: readonly string[] = ['a wizard fighting a dragon', 'an astronaut riding a horse', 'storm in a teacup', 'when pigs fly', '"marry me"', 'a trash can monster', 'a phone crying because its battery is empty', 'a man proposing to his girlfriend', 'a cat with a crown on a skateboard', 'a dancing skeleton'];

/** For the shape that is there: one of every row, if it works. */
const CHANGES: readonly (readonly string[])[] = [
  ['make it blue', 'make it gold', 'make it red', 'make it pink', 'make it green', 'make it purple'],
  ['give it a crown', 'give it a top hat', 'give it a party hat', 'give it sunglasses', 'give it a balloon'],
  ['put it on a skateboard', 'put it on the moon', 'put it on a cloud', 'put it in a boat'],
  ['add a moon above it', 'make it rain', 'add a rainbow above it', 'add hearts around it', 'write hello above it'],
];

export const mixed = <T>(list: readonly T[], random = Math.random): T[] => list.map((one) => [random(), one] as const).sort(([a], [b]) => a - b).map(([, one]) => one);

/** Changes that the page can make by itself, without the AI: one of every row, if it works for this shape. */
export function changes(title: string, recipe: string, library: Library, random = Math.random): string[] {
  const phrases = readable(title, recipe, library);
  if (!phrases) return [];
  const there = `${title} ${phrases}`.toLowerCase();
  const dressed = /\b(wearing|holding|crown|hat|cap|helmet)\b/.test(there);
  // The moon on the moon isn't a good idea.
  const fits = (change: string) => !(/\b(moon|rainbow|hearts?|cloud|skateboard|boat|rain|balloon)\b/.exec(change) ?? []).some((thing) => there.includes(thing.replace(/s$/, '')));
  return CHANGES.filter((row) => !dressed || !row[0]!.startsWith('give')).flatMap((row) => mixed(row.filter(fits), random).slice(0, 3).find((change) => simply(phrases, change, library, title) !== undefined) ?? []);
}
