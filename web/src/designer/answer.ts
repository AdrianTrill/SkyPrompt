// Reads what the small model wrote: first a sentence that says how the thing looks, then the recipe.
import { cook, mend, type Known } from '../kits/recipe.ts';
import type { Shape } from '../shape.ts';

export interface Answer {
  idea: string;
  recipe: string;
}

/** How many letters have to change to make one word of the other. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}

/** A small model sometimes misspells a long word or a name. Then the visitor's own spelling is better. */
export function spell(text: string, asked: string): string {
  const words = asked.toUpperCase().split(/[^A-Z0-9]+/).filter((word) => word.length >= 5);
  return text.replace(/\b[A-Z]{5,}\b/g, (written) => {
    if (words.includes(written)) return written;
    const [best] = words.filter((word) => word.slice(0, 2) === written.slice(0, 2)).map((word) => [apart(written, word) / Math.max(word.length, written.length), word] as const).sort((a, b) => a[0] - b[0]);
    // "THANK" is no misspelled "THANKS", so short words have to be very close, and not only longer.
    return best && best[0] <= (written.length >= 7 ? 0.55 : 0.34) && !best[1].startsWith(written) ? best[1] : written;
  });
}

export function readAnswer(text: string, known: Known, asked = ''): Answer {
  const [idea = '', ...lines] = (asked ? spell(text, asked.split('\n')[0]!) : text).split('\n').map((line) => line.trim());
  return { idea, recipe: mend(lines.filter(Boolean).join('\n'), known) };
}

/** What can already be drawn of an answer that isn't finished yet. */
export function unfinished(text: string, known: Known): { idea: string; shape: Shape | null } {
  const [idea = '', ...lines] = text.split('\n');
  // The last phrase may still change: "short" can become "short legs".
  const recipe = lines.join('\n').replace(/[,\n][^,\n]*$/, '');
  try {
    return { idea, shape: recipe ? cook('sketch', recipe, known) : null };
  } catch {
    return { idea, shape: null };
  }
}
