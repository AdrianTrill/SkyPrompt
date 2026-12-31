import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { readLibrary } from '../library/read';
import { Library } from '../src/match/library';
import { ROUNDS, questions } from '../src/match/quiz';

const folder = new URL('../library/', import.meta.url);
const written = readdirSync(folder).filter((file) => file.endsWith('.txt')).flatMap((file) => readLibrary(readFileSync(new URL(file, folder), 'utf8')));
const library = Library.from(written.map(({ names, category, recipe }) => [names, category, recipe]));

describe('the quiz', () => {
  it('asks fair questions', () => {
    for (let game = 0; game < 20; game++) {
      let seed = game + 1;
      const all = questions(library, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
      expect(all).toHaveLength(ROUNDS);
      expect(new Set(all.map(({ entry }) => entry.category)).size).toBe(ROUNDS);
      for (const { entry, answers } of all) {
        expect(answers).toHaveLength(4);
        expect(answers).toContain(entry.names[0]);
        const words = answers.flatMap((answer) => answer.split(' ').filter((word) => word.length > 2));
        expect(new Set(words).size, answers.join(', ')).toBe(words.length); // "dragon" and "red dragon" would both be right
      }
    }
  });
});
