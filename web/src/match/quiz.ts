// Ten secret shapes, and four answers for each.
import { mixed } from './ideas.ts';
import type { Entry, Library } from './library.ts';

export const ROUNDS = 10;
export interface Question {
  entry: Entry;
  answers: readonly string[];
}

/** Single things that everybody knows. */
const KINDS = ['Animals', 'Birds', 'Sea animals', 'Dinosaurs and legends', 'People', 'Food and drinks', 'On wheels', 'Nature', 'Buildings', 'Things', 'At home', 'Clothes', 'Tools', 'Music', 'Sport'];
const words = (name: string) => name.split(/[^a-z]+/).filter((word) => word.length > 2);

/** All answers are of the same kind, so "something with four legs" is not enough. But "dragon" and "red dragon" would not be fair. */
export function questions(library: Library, random = Math.random): Question[] {
  // Nothing that is written, and no scenes with several things.
  const fair = ({ names, recipe }: Entry) => !/\btext\b/.test(recipe) && words(names[0]!).length <= 2 && !/[;\n](on|in|with|right|left|close|leash|above|top|below|behind|front|around|carrying) /.test(recipe);
  return mixed(KINDS, random)
    .flatMap((kind) => {
      const chosen: Entry[] = [];
      for (const entry of mixed(library.entries.filter(({ category }) => category === kind).filter(fair), random)) {
        const said = new Set(chosen.flatMap(({ names }) => names.flatMap(words)));
        if (entry.names.flatMap(words).some((word) => said.has(word)) || chosen.some(({ recipe }) => recipe === entry.recipe)) continue;
        if (chosen.push(entry) === 4) break;
      }
      const [entry] = chosen;
      return entry && chosen.length === 4 ? [{ entry, answers: mixed(chosen.map(({ names }) => names[0]!), random) }] : [];
    })
    .slice(0, ROUNDS);
}
