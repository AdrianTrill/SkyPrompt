// Plans real flights with the WebAssembly build, the one that visitors run, and times it.
// Called by python/skyprompt/benchmark.py, which compares the results with SciPy.
import { writeFileSync, readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import createCore from '../web/src/core/build/skyprompt.js';
import { encodeShape, parseShape } from '../web/src/shape.ts';

const [folder, ...counts] = process.argv.slice(2);
const core = await createCore();
const bytes = (data, use) => {
  const pointer = core._malloc(data.byteLength);
  core.HEAPU8.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), pointer);
  try {
    return use(pointer);
  } finally {
    core._free(pointer);
  }
};
const floats = (pointer, count) => core.HEAPF32.slice(pointer / 4, pointer / 4 + count);
const load = (name) => parseShape(JSON.parse(readFileSync(new URL(`../web/src/shapes/${name}.json`, import.meta.url), 'utf8')));
const median = (values) => values.toSorted((a, b) => a - b)[values.length >> 1];

for (const drones of counts.map(Number)) {
  const runs = drones > 2000 ? 7 : 15;
  const form = (shape) => {
    const times = [];
    for (let run = 0; run < 5; run++) {
      const begin = performance.now();
      if (bytes(encodeShape(shape), (pointer) => core._sky_form_parts(pointer, shape.parts.length, drones)) !== drones) throw new Error(`${shape.name} refused`);
      times.push(performance.now() - begin);
    }
    return { spots: floats(core._sky_spots(), 3 * drones), milliseconds: median(times) };
  };
  const pad = floats(core._sky_launch_pad(drones), 3 * drones);
  const [heart, motorcycle] = [form(load('heart')), form(load('motorcycle'))];
  for (const [name, from, to] of [
    ['launch to heart', pad, heart],
    ['heart to motorcycle', heart.spots, motorcycle],
  ]) {
    const times = [];
    let total = 0;
    for (let run = 0; run < runs; run++)
      bytes(from, (a) =>
        bytes(to.spots, (b) => {
          const goalOf = core._malloc(4 * drones);
          const begin = performance.now();
          total = core._sky_assign(a, b, drones, goalOf);
          times.push(performance.now() - begin);
          core._free(goalOf);
        }),
      );
    const file = `${folder}/${name.replaceAll(' ', '-')}-${drones}.bin`;
    writeFileSync(file, Buffer.concat([Buffer.from(from.buffer), Buffer.from(to.spots.buffer)]));
    console.log(JSON.stringify({ name, drones, file, total, form: to.milliseconds, best: Math.min(...times), median: median(times) }));
  }
}
