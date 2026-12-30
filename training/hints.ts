// Turns a list of wishes into questions for the small model, with the same hints about known shapes as on the page.
//
//   node training/hints.ts out.jsonl wishes/things.txt wishes/scenes.txt ...
//
// It leaves out every wish that comes near the final test, or near the other lists that the model is tested with.
import { readFileSync, writeFileSync } from 'node:fs';
import { embed, SIZE } from '../web/library/embed.ts';
import { without } from '../web/library/keep-out.ts';
import { Library } from '../web/src/match/library.ts';
import { knownIn, plainName, question } from '../web/src/match/question.ts';
import { plainWords } from '../web/src/match/words.ts';

const root = new URL('../', import.meta.url);
const [out, ...files] = process.argv.slice(2) as [string, ...string[]];
const library = Library.from(JSON.parse(readFileSync(new URL('web/public/library/shapes.json', root), 'utf8')) as [string[], string, string][]);
const fresh = (JSON.parse(readFileSync(new URL('eval/prompts/new.json', root), 'utf8')) as { prompts: { text: string }[] }).prompts.map(({ text }) => plainWords(text));
const lines = files.flatMap((file) => readFileSync(file, 'utf8').split('\n')).map((line) => line.trim().toLowerCase()).filter((line) => line && !line.startsWith('#') && line.length <= 100);
const wishes = [...new Map(lines.map((wish) => [plainWords(wish).sort().join(' '), wish])).values()].filter((wish) => { const words = new Set(plainWords(wish)); return !fresh.some((thing) => thing.every((word) => words.has(word))); });
const allowed = await without(wishes.map((wish) => ({ names: [wish] })), ['final', 'wild']);

const names = library.entries.flatMap((entry) => { const first = plainName(library, entry); return first ? entry.names.map((name) => ({ name, first })) : []; });
const [meanings, texts] = [await embed(names.map(({ name }) => name)), await embed(allowed.map(({ names }) => names[0]!))];
const asked = allowed.map(({ names: [wish] }, i) => {
  const alike = names.map(({ first }, n) => {
    let sum = 0;
    for (let k = 0; k < SIZE; k++) sum += texts[i * SIZE + k]! * meanings[n * SIZE + k]!;
    return [sum, first] as const;
  });
  const near = [...new Set(alike.filter(([sum]) => sum >= 0.5).sort((x, y) => y[0] - x[0]).slice(0, 8).map(([, first]) => first))].slice(0, 2);
  // What the library has under exactly this name would be no practice.
  const itself = library.named(wish!)?.names[0];
  return { wish, question: question(wish!, knownIn(library, wish!).filter((name) => name !== itself), near.filter((name) => name !== itself)) };
});
writeFileSync(out, asked.map((one) => JSON.stringify(one) + '\n').join(''));
console.log(`${lines.length} wishes, ${asked.length} without double ones and everything near the tests`);
