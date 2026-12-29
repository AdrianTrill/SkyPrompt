// Photographs shapes for the shape maker (python/skyprompt/camera.py), exactly as the page shows them.
// Nothing here is reachable from the normal page.
import { Planner, Show } from './core/core';
import { Stage } from './scene/stage';
import { encodeShape, parseShape } from './shape';

const DRONES = 2000;

interface PhotoOptions {
  plain: boolean; // only the drones, on black
  turn: number; // radians to the right of the audience
  moment: number; // seconds of the shape's movement, at real speed
}

const canvas = document.getElementById('sky') as HTMLCanvasElement;
const [stage, show, planner] = await Promise.all([Stage.create(canvas, DRONES, false), Show.load(DRONES), Planner.load()]);
document.querySelector('main')!.remove();
document.body.classList.add('open', 'still');

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Puts the drones where they belong at once, without the flight. */
async function photograph(value: unknown, { plain, turn, moment }: PhotoOptions): Promise<string> {
  const shape = parseShape(value);
  show.restart();
  const plan = planner.plan(show.positions.slice(), { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
  if (!plan) return 'The drones do not fit into this shape';
  show.fly(plan);
  show.advance(1e5); // the flight
  if (moment > 0) for (let t = 0; t < moment; t += 0.5) show.advance(Math.min(0.5, moment - t));
  stage.photo = { plain, turn };
  stage.aim(plan);
  for (let frame = 0; frame < 3; frame++) {
    stage.draw(show.positions, 1, 1 / 60);
    await nextFrame();
  }
  return '';
}

Object.assign(window, { photograph });
document.body.dataset.studio = 'ready';
