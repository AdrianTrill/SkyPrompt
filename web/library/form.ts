// One worker of the library builder. It forms shapes with the same C++ code as the page, checks them, and keeps the
// result in a file, so that a shape that didn't change is never formed twice.
import { writeFileSync } from 'node:fs';
import { parentPort } from 'node:worker_threads';
import { Planner } from '../src/core/core.ts';
import { encodeShape, type Shape } from '../src/shape.ts';

const DRONES = 2000;
const planner = await Planner.load();

/** x, y, z in metres, the color, and the brightness of every drone, as 7 floats. */
function form(shape: Shape): Float32Array | string {
  const formation = planner.form(DRONES, { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
  if (!formation) return 'no room for the drones';
  if (formation.closestInShape < 2.2 - 1e-3) return `two drones get ${formation.closestInShape.toFixed(2)} m close`;
  const drones = new Float32Array(7 * DRONES);
  for (let i = 0; i < DRONES; i++) {
    drones.set(formation.spots.subarray(3 * i, 3 * i + 3), 7 * i);
    drones.set(formation.colors.subarray(3 * i, 3 * i + 3), 7 * i + 3);
    drones[7 * i + 6] = formation.lights[i]!;
  }
  return drones;
}

parentPort!.on('message', ({ shape, file }: { shape: Shape; file: string }) => {
  let problem = '';
  try {
    const drones = form(shape);
    if (typeof drones === 'string') problem = drones;
    else writeFileSync(file, drones);
  } catch (error) {
    problem = (error as Error).message;
  }
  parentPort!.postMessage(problem);
});
