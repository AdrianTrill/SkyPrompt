// What the site shows for a list of prompts, for eval/: node library/ask.ts ../eval/prompts/dev.json ../work/site
//
// This is what visitors get without the small model: a known shape, known pieces put together, or the closest shape.
// It also writes down what the small model is asked. With "unseen" at the end, everything that contains one of the
// prompts is taken out of the library first. Then this shows what happens to things that nobody has drawn before.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dressed } from '../src/match/cast.ts';
import { decide } from '../src/match/decide.ts';
import { Library } from '../src/match/library.ts';
import { knownIn, plainName, question } from '../src/match/question.ts';
import { plainWords } from '../src/match/words.ts';
import { embed, SIZE } from './embed.ts';

const [list, folder, unseen] = process.argv.slice(2) as [string, string, string?];
const { prompts } = JSON.parse(readFileSync(list, 'utf8')) as { prompts: { id: string; text: string }[] };
const rows = JSON.parse(readFileSync('public/library/shapes.json', 'utf8')) as [string[], string, string][];
const things = unseen ? prompts.map(({ text }) => plainWords(text)) : [];
const library = Library.from(rows.filter(([names]) => { const words = new Set(plainWords(names.join(' '))); return !things.some((thing) => thing.every((word) => words.has(word))); }));
const owners = library.entries.flatMap((entry) => entry.names.map(() => entry));
const names = await embed(library.entries.flatMap((entry) => entry.names));

async function closest(text: string) {
  const meaning = await embed([text]);
  const alike = owners.map((_, n) => meaning.reduce((sum, value, k) => sum + value * names[n * SIZE + k]!, 0));
  return [...alike.keys()].sort((a, b) => alike[b]! - alike[a]!).slice(0, 8).map((n) => ({ entry: owners[n]!, alike: alike[n]! }));
}

mkdirSync(folder, { recursive: true });
for (const { id, text } of prompts) {
  const order = await closest(text);
  const known = dressed(library.answer(text), library);
  const found = known?.exact ? known : await decide(text, library, () => Promise.resolve(order[0]));
  console.log(`${text}: ${found ? `${found.title}${found.exact ? '' : ' (closest)'}` : 'nothing'}`);
  const near = order.filter(({ alike }) => alike >= 0.5).flatMap(({ entry }) => plainName(library, entry) ?? []);
  const made = {
    id,
    prompt: text,
    versions: found ? [{ recipe: found.recipe, exact: found.exact }] : [],
    question: question(text, knownIn(library, text), [...new Set(near)].slice(0, 2)),
  };
  writeFileSync(`${folder}/${id}.json`, JSON.stringify(made, null, 1));
}
