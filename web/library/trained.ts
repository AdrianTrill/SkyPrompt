// The shapes that the small model may learn from. The prompts that test it stay out: the 100 of the final test, the 20
// for development, and 40 things that were picked by chance.
import { readFileSync } from 'node:fs';
import { without } from './keep-out.ts';
import type { Entry } from './read.ts';

export async function forTraining<T extends Entry>(entries: readonly T[]): Promise<T[]> {
  const file = new URL('../../eval/prompts/unseen.json', import.meta.url);
  const { prompts } = JSON.parse(readFileSync(file, 'utf8')) as { prompts: { text: string }[] };
  const unseen = new Set(prompts.map(({ text }) => text.replace(/^an? /, '')));
  const allowed = await without(entries, ['final', 'dev']);
  return allowed.filter((entry) => !entry.names.some((name) => name.split(' ').some((word) => unseen.has(word))));
}
