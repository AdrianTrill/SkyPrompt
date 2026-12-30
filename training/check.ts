// Checks handwritten examples and draws them: node training/check.ts training/data/food.txt [from] [to]
// Without numbers it checks everything, and draws what is new or changed.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Planner } from '../web/src/core/core.ts';
import { cook } from '../web/src/kits/recipe.ts';
import { Library } from '../web/src/match/library.ts';
import { encodeShape } from '../web/src/shape.ts';
import { readExamples } from './read.ts';

const root = new URL('../', import.meta.url).pathname;
const file = process.argv[2]!;
const [from, to] = [Number(process.argv[3] ?? 1), Number(process.argv[4] ?? Infinity)];
const work = `${root}work/data/`;
mkdirSync(work, { recursive: true });

const library = Library.from(JSON.parse(readFileSync(`${root}web/public/library/shapes.json`, 'utf8')));
const known = (name: string) => library.named(name)?.recipe;
const planner = await Planner.load();

const examples = readExamples(readFileSync(file, 'utf8'));
const seen = new Map<string, number>();
const good: { name: string; file: string }[] = [];
let wrong = 0;
examples.forEach(({ prompts, idea, recipe, line }, i) => {
  const say = (problem: string) => (wrong++, console.log(`line ${line} "${prompts[0]}": ${problem}`));
  for (const prompt of prompts) {
    if (seen.has(prompt.toLowerCase())) say(`"${prompt}" is there already, in line ${seen.get(prompt.toLowerCase())}`);
    seen.set(prompt.toLowerCase(), line);
  }
  if (!idea) say('the line with ">" is missing');
  const words = idea.split(/\s+/).length;
  if (idea && (words < 5 || words > 30)) say(`the sentence has ${words} words, but it should have 8 to 24`);
  try {
    const shape = cook(prompts[0]!.slice(0, 60), recipe, known);
    if (i + 1 < from || i + 1 > to) return;
    const name = createHash('sha1').update(JSON.stringify(shape.parts)).digest('hex');
    if (!existsSync(`${work}${name}.f32`)) {
      const formed = planner.form(2000, { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
      if (!formed) return say('there is no room for the drones, so make its parts larger');
      const drones = new Float32Array(14000);
      for (let k = 0; k < 2000; k++) {
        drones.set(formed.spots.subarray(3 * k, 3 * k + 3), 7 * k);
        drones.set(formed.colors.subarray(3 * k, 3 * k + 3), 7 * k + 3);
        drones[7 * k + 6] = formed.lights[k]!;
      }
      writeFileSync(`${work}${name}.f32`, drones);
    }
    good.push({ name: `${i + 1} ${prompts[0]}`, file: `${name}.f32` });
  } catch (error) {
    say((error as Error).message);
  }
});
console.log(`${examples.length} examples, ${wrong} problems`);
if (good.length > 0) {
  const list = `${work}${basename(file, '.txt')}.json`;
  writeFileSync(list, JSON.stringify(good));
  const drawn = spawnSync('uv', ['run', '--no-sync', 'python', `${root}training/sheet.py`, list], { cwd: root, encoding: 'utf8' });
  console.log(drawn.stdout.trim() || drawn.stderr.trim());
}
