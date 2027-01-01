// Makes everything the page needs to know about the library, from the text files next to this one. It forms every shape
// once with the real C++ core, so nothing gets on the page that can't fly. Run it with: npm run library
//
// The final test was done with a library that had nothing near its 100 prompts: npm run library -- --final-test
//
//   public/library/shapes.json    names, category and recipe of every shape
//   public/library/names.bin      what the names mean, as one row of 384 small numbers per name
//   public/library/12.bin         gallery pictures: the drones of 48 shapes, as the audience sees them
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { cook } from '../src/kits/recipe.ts';
import { PER_FILE, packPicture, type Drones } from '../src/match/pictures.ts';
import type { Shape } from '../src/shape.ts';
import { Library } from '../src/match/library.ts';
import { EXAMPLES } from '../src/match/ideas.ts';
import { FEASTS, HIGHLIGHTS, PROGRAMME } from '../src/show/programme.ts';
import { copyAssets } from './assets.ts';
import { embed } from './embed.ts';
import { asEntries, handwritten } from './examples.ts';
import { without } from './keep-out.ts';
import { mashups } from './mashups.ts';
import { readLibrary, type Entry } from './read.ts';

const here = new URL('./', import.meta.url);
const work = new URL('../../work/library/', here);
const out = new URL('../public/library/', here);
const HELD_BACK = process.argv.includes('--final-test') ? (['final'] as const) : [];
const WORKERS = Number(process.env.WORKERS ?? Math.max(1, Math.min(6, availableParallelism() - 1)));

async function entries(): Promise<Entry[]> {
  const files = readdirSync(here).filter((file) => file.endsWith('.txt')).sort();
  const written = files.flatMap((file) => readLibrary(readFileSync(new URL(file, here), 'utf8')));
  const all = [...written, ...mashups(written)];
  const seen = new Set<string>();
  for (const name of all.flatMap((entry) => entry.names)) {
    if (seen.has(name)) throw new Error(`two shapes are called "${name}"`);
    seen.add(name);
  }
  const allowed = await without(all, HELD_BACK);
  const { known } = Library.from(allowed.map(({ names, category, recipe }) => [names, category, recipe]));
  const examples = await without(handwritten(known).map((example) => ({ ...example, says: example.names, names: [...example.names, example.idea] })), HELD_BACK);
  const kept = [...allowed, ...asEntries(examples.map((example) => ({ ...example, names: example.says })), allowed.flatMap(({ names }) => names))];
  console.log(`${kept.length} shapes${HELD_BACK.length > 0 ? ', without everything near the final test' : ''}`);
  const missing = [...PROGRAMME, ...FEASTS.map(([, , name]) => name), ...HIGHLIGHTS].filter((name) => !kept.some((entry) => entry.names.includes(name)));
  const library = Library.from(kept.map(({ names, category, recipe }) => [names, category, recipe]));
  missing.push(...EXAMPLES.filter((wish) => !wish.startsWith('"') && !library.answer(wish)?.exact));
  // Without everything near the final test, the page has to do without a few of them.
  if (missing.length > 0 && HELD_BACK.length === 0) throw new Error(`The page shows shapes that don't exist: ${missing.join(', ')}`);
  return kept;
}

/** Forms all shapes that weren't formed before, throws away those that nobody needs anymore, and returns a file with the drones of each. */
async function formAll(shapes: readonly Shape[]): Promise<URL[]> {
  mkdirSync(work, { recursive: true });
  const core = createHash('sha1').update(readFileSync(new URL('../src/core/build/skyprompt.wasm', here))).digest('hex');
  const files = shapes.map((shape) => new URL(`${createHash('sha1').update(core + JSON.stringify(shape.parts)).digest('hex')}.f32`, work));
  const missing = shapes.map((_, i) => i).filter((i) => !existsSync(files[i]!));
  const problems: string[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(WORKERS, missing.length) }, async () => {
      const worker = new Worker(new URL('form.ts', here));
      while (next < missing.length) {
        const i = missing[next++]!;
        if (next % 250 === 0) console.log(`formed ${next} of ${missing.length}`);
        worker.postMessage({ shape: shapes[i], file: files[i]!.pathname });
        const problem = await new Promise<string>((resolve, reject) => {
          worker.once('message', resolve);
          worker.once('error', reject);
        });
        if (problem) problems.push(`${shapes[i]!.name}: ${problem}`);
      }
      await worker.terminate();
    }),
  );
  if (problems.length > 0) throw new Error(`These shapes can't fly:\n${problems.join('\n')}`);
  const needed = new Set(files.map((file) => file.pathname.split('/').at(-1)));
  for (const name of readdirSync(work)) if (name.endsWith('.f32') && !needed.has(name)) rmSync(new URL(name, work));
  return files;
}

const drones = (file: URL): Drones => {
  const bytes = readFileSync(file);
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
};

const all = await entries();
// A scene can use other shapes by their name: "the cat".
const { known } = Library.from(all.map(({ names, category, recipe }) => [names, category, recipe]));
const files = await formAll(all.map(({ names, recipe }) => cook(names[0]!, recipe, known)));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(new URL('shapes.json', out), JSON.stringify(all.map(({ names, category, recipe }) => [names, category, recipe])));
for (let k = 0; k * PER_FILE < files.length; k++)
  writeFileSync(new URL(`${k}.bin`, out), Buffer.concat(files.slice(k * PER_FILE, (k + 1) * PER_FILE).map((file) => packPicture(drones(file)))));
const vectors = await embed(all.flatMap(({ names }) => names));
writeFileSync(new URL('names.bin', out), Int8Array.from(vectors, (v) => Math.round(127 * Math.max(-1, Math.min(1, 2 * v)))));
writeFileSync(new URL('index.json', work), JSON.stringify(all.map((entry, i) => ({ ...entry, file: files[i]!.pathname.split('/').at(-1) }))));
copyAssets();
console.log(`${all.length} shapes with ${vectors.length / 384} names are ready`);
