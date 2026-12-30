// Checks handwritten changes: node training/check_changes.ts training/changes/1.txt
import { readFileSync } from 'node:fs';
import { cook } from '../web/src/kits/recipe.ts';
import { Library } from '../web/src/match/library.ts';
import { readChanges, readShapes } from './read_changes.ts';

const file = process.argv[2]!;
const root = new URL('../', import.meta.url).pathname;
const library = Library.from(JSON.parse(readFileSync(`${root}web/public/library/shapes.json`, 'utf8')));
const known = (name: string) => library.named(name)?.recipe;
const shapes = readShapes(readFileSync(file.replace(/([^/]+)$/, 'shapes/$1'), 'utf8'));
const changes = readChanges(readFileSync(file, 'utf8'), shapes);
let wrong = 0;
for (const { before, wishes, idea, recipe, line } of changes) {
  const say = (problem: string) => (wrong++, console.log(`line ${line} "${wishes[0]}": ${problem}`));
  if (wishes.length === 0) say('nobody asks for it');
  if (!idea) say('the line with ">" is missing');
  if (idea.split(' ').length > 18) say('the sentence is too long');
  if (recipe === before.recipe) say('nothing has changed');
  try {
    cook('change', recipe, known);
  } catch (error) {
    say((error as Error).message);
  }
}
const used = new Set(changes.map(({ before }) => before));
console.log(`${changes.length} changes of ${used.size} of the ${shapes.size} shapes, ${changes.reduce((sum, { wishes }) => sum + wishes.length, 0)} ways to ask, ${wrong} mistakes`);
