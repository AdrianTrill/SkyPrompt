// What the small trained model is asked. It has never seen the world, so it gets the recipes of the closest known
// shapes as examples: for "a wolf" those of a fox, a coyote and a husky. The training data is made with this too.
import { COLORS } from '../kits/pen.ts';
import { shortest } from '../kits/recipe.ts';
import { DOING } from '../kits/variants.ts';
import type { Entry } from './library.ts';

export const EXAMPLES = 3;
const LONGEST = 600; // letters. Longer recipes are drawings with many details that fit nothing else

const VARIANT = new RegExp(`^(?:${[...Object.values(DOING), ...Object.keys(COLORS), 'golden'].join('|')}) `);
/** "running horse" and "white horse" are both a horse. */
export const kindOf = (name: string): string => name.replace(VARIANT, '');

/** One shape of every kind, from a list that starts with the closest one. */
export function chooseExamples(closest: Iterable<Pick<Entry, 'names' | 'category' | 'recipe'>>, count = EXAMPLES): { name: string; recipe: string }[] {
  const examples = new Map<string, string>();
  for (const { names, category, recipe } of closest) {
    const kind = kindOf(names[0]!);
    if (category === 'Odd combinations' || recipe.length > LONGEST || examples.has(kind)) continue;
    examples.set(kind, recipe);
    if (examples.size === count) break;
  }
  return [...examples].map(([name, recipe]) => ({ name, recipe: shortest(recipe) }));
}

/** The closest one comes last, right before the answer. */
export const question = (prompt: string, examples: readonly { name: string; recipe: string }[]): string =>
  [prompt, ...[...examples].reverse().map(({ name, recipe }) => `${name}:\n${recipe}`)].join('\n\n');
