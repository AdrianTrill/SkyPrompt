// What the site shows for a list of prompts, for eval/: node library/ask.ts ../eval/prompts/dev.json ../work/site
//
// With "trained" at the end it only knows the shapes that the small model was trained with. Then this is what the site
// makes of things that it doesn't know. It also writes the question for the small model, with the closest shapes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decide } from '../src/match/decide.ts';
import { chooseExamples, question } from '../src/match/examples.ts';
import { Library } from '../src/match/library.ts';
import { embed, SIZE } from './embed.ts';
import { forTraining } from './trained.ts';

const [list, folder, trained] = process.argv.slice(2) as [string, string, string?];
const rows = JSON.parse(readFileSync('public/library/shapes.json', 'utf8')) as [string[], string, string][];
const all = rows.map(([names, category, recipe]) => ({ names, category, recipe }));
const library = Library.from((trained ? await forTraining(all) : all).map(({ names, category, recipe }) => [names, category, recipe]));
const owners = library.entries.flatMap((entry) => entry.names.map(() => entry));
const names = await embed(library.entries.flatMap((entry) => entry.names));

async function closest(text: string) {
  const meaning = await embed([text]);
  const alike = owners.map((_, n) => meaning.reduce((sum, value, k) => sum + value * names[n * SIZE + k]!, 0));
  return [...alike.keys()].sort((a, b) => alike[b]! - alike[a]!).map((n) => ({ entry: owners[n]!, alike: alike[n]! }));
}

mkdirSync(folder, { recursive: true });
for (const { id, text } of (JSON.parse(readFileSync(list, 'utf8')) as { prompts: { id: string; text: string }[] }).prompts) {
  const order = await closest(text);
  const found = await decide(text, library, () => Promise.resolve(order[0]));
  console.log(`${text}: ${found ? `${found.title}${found.exact ? '' : ' (closest)'}` : 'nothing'}`);
  const made = {
    id,
    prompt: text,
    versions: found ? [{ recipe: found.recipe, exact: found.exact }] : [],
    question: question(text, chooseExamples(order.map(({ entry }) => entry))),
  };
  writeFileSync(`${folder}/${id}.json`, JSON.stringify(made, null, 1));
}
