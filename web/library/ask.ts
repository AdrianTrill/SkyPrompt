// What the site shows for a list of prompts, for eval/: node library/ask.ts ../eval/prompts/dev.json ../work/site
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { decide } from '../src/match/decide.ts';
import { Library } from '../src/match/library.ts';
import { embed, SIZE } from './embed.ts';

const [list, folder] = process.argv.slice(2) as [string, string];
const library = Library.from(JSON.parse(readFileSync('public/library/shapes.json', 'utf8')) as [string[], string, string][]);
const names = new Int8Array(readFileSync('public/library/names.bin'));
const owners = library.entries.flatMap((entry) => entry.names.map(() => entry));

async function nearest(text: string) {
  const meaning = await embed([text]);
  const alike = owners.map((_, n) => meaning.reduce((sum, value, k) => sum + value * names[n * SIZE + k]!, 0) / 254);
  const best = alike.indexOf(Math.max(...alike));
  return { entry: owners[best]!, alike: alike[best]! };
}

mkdirSync(folder, { recursive: true });
for (const { id, text } of (JSON.parse(readFileSync(list, 'utf8')) as { prompts: { id: string; text: string }[] }).prompts) {
  const found = await decide(text, library, nearest);
  console.log(`${text}: ${found ? `${found.title}${found.exact ? '' : ' (closest)'}` : 'nothing'}`);
  writeFileSync(`${folder}/${id}.json`, JSON.stringify({ id, prompt: text, versions: found ? [{ recipe: found.recipe, exact: found.exact }] : [] }, null, 1));
}
