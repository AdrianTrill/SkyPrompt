// The prompts of a test must not be in the training, nor in the library while it is tested, or the test would be worth nothing.
// This finds every entry that contains all the words of one of them, or means nearly the same. It never says which.
import { readFileSync } from 'node:fs';
import { plainWords } from '../src/match/words.ts';
import { embed, SIZE } from './embed.ts';
import type { Entry } from './read.ts';

const SAME_MEANING = 0.78; // "airplane" and "aeroplane"
const CONNECTORS = new Set('on in at to with and for from by over under into onto out up down wearing riding holding sitting standing driving having eating carrying playing'.split(' '));
const contentWords = (text: string) => plainWords(text).filter((word) => !CONNECTORS.has(word));

const letters = (text: string) => text.toLowerCase().replace(/^(an?|the) /, '').replace(/[^a-z0-9]/g, '');

/** The entries that have nothing to do with the prompts of these sets. */
export async function without<T extends Pick<Entry, 'names'>>(entries: readonly T[], sets: readonly ('final' | 'dev' | 'wild' | 'talk' | 'talk-more' | 'changes')[]): Promise<T[]> {
  if (sets.length === 0) return [...entries];
  const prompts = sets.flatMap((set) => {
    const file = new URL(`../../eval/prompts/${set}.json`, import.meta.url);
    const { prompts, talk, changes } = JSON.parse(readFileSync(file, 'utf8')) as { prompts?: { text: string }[]; talk?: { wish: string }[]; changes?: { wish: string }[] };
    return prompts ?? (talk ?? changes)!.map(({ wish }) => ({ text: wish }));
  });
  const wanted = prompts.map(({ text }) => contentWords(text));
  const names = entries.flatMap(({ names }, i) => names.map((name) => ({ name, i })));
  const [ours, theirs] = [await embed(names.map(({ name }) => name)), await embed(prompts.map(({ text }) => text.replace(/^(an?|the) /i, '')))];
  const out = new Set<number>();
  names.forEach(({ i }, n) => {
    for (let p = 0; p < prompts.length; p++) {
      let alike = 0;
      for (let k = 0; k < SIZE; k++) alike += ours[n * SIZE + k]! * theirs[p * SIZE + k]!;
      if (alike >= SAME_MEANING) out.add(i);
    }
  });
  const joined = new Set(prompts.map(({ text }) => letters(text))); // "sportscar" is a sports car
  entries.forEach((entry, i) => {
    const words = new Set(contentWords(entry.names.join(' ')));
    if (wanted.some((prompt) => prompt.every((word) => words.has(word))) || entry.names.some((name) => joined.has(letters(name)))) out.add(i);
  });
  return entries.filter((_, i) => !out.has(i));
}
