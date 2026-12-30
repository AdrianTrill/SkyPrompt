// What the small model is asked for every change in eval/prompts/changes.json, for eval/changes.py:
// node library/ask-changes.ts > ../work/changes.jsonl
import { readFileSync } from 'node:fs';
import { beside, knownIn, question } from '../src/match/question.ts';
import { Library } from '../src/match/library.ts';
import { followUp } from '../src/match/change.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as unknown;
const library = Library.from(read('../public/library/shapes.json') as [string[], string, string][]);
const { changes } = read('../../eval/prompts/changes.json') as { changes: { id: string; title: string; recipe: string; wish: string }[] };
for (const { id, title, recipe, wish } of changes)
  console.log(JSON.stringify({ id, noticed: followUp(wish, recipe) === 'change', question: beside(question(wish, knownIn(library, wish)), title, recipe) }));
