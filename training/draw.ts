// Draws what the small model wrote, as fast as possible. training/practice.py talks to it: one line of JSON with
// answers and a file goes in, and one line with what they mean comes out. The pictures are in the file, one after the
// other, 224 by 224 dots with red, green and blue as bytes.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Planner } from '../web/src/core/core.ts';
import { readAnswer, type Answer } from '../web/src/designer/answer.ts';
import { DRONES, picture } from '../web/src/designer/look.ts';
import { cook } from '../web/src/kits/recipe.ts';
import { Library } from '../web/src/match/library.ts';
import { encodeShape } from '../web/src/shape.ts';

const WORKERS = Number(process.env.WORKERS ?? 6);
type Drawn = (Answer & { parts: number }) | null;

if (isMainThread) {
  const workers = Array.from({ length: WORKERS }, () => new Worker(new URL(import.meta.url)));
  for await (const line of createInterface({ input: process.stdin })) {
    const { answers, file } = JSON.parse(line) as { answers: string[]; file: string };
    const drawn: Drawn[] = Array.from({ length: answers.length }, () => null);
    const pictures: (Uint8Array | undefined)[] = [];
    let next = 0;
    await Promise.all(
      workers.map(async (worker) => {
        while (next < answers.length) {
          const i = next++;
          worker.postMessage(answers[i]);
          const reply = await new Promise<{ drawn: Drawn; pixels?: Uint8Array }>((resolve) => worker.once('message', resolve));
          [drawn[i], pictures[i]] = [reply.drawn, reply.pixels];
        }
      }),
    );
    writeFileSync(file, '');
    for (let i = 0; i < answers.length; i++) if (drawn[i]) appendFileSync(file, pictures[i]!);
    console.log(JSON.stringify(drawn));
  }
  await Promise.all(workers.map((worker) => worker.terminate()));
} else {
  const planner = await Planner.load();
  const { known } = Library.from(JSON.parse(readFileSync(new URL('../web/public/library/shapes.json', import.meta.url), 'utf8')) as [string[], string, string][]);
  parentPort!.on('message', (text: string) => {
    try {
      const answer = readAnswer(text, known);
      const shape = cook('practice', answer.recipe, known);
      const formed = planner.form(DRONES, { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length })!;
      parentPort!.postMessage({ drawn: { ...answer, parts: shape.parts.length }, pixels: picture(formed.spots, formed.colors, formed.lights) });
    } catch {
      parentPort!.postMessage({ drawn: null }); // it can't fly
    }
  });
}
