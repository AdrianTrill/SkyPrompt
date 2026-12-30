// Photographs shapes for the tools on the Mac (python/skyprompt/camera.py), exactly as the page shows them.
import { BASE } from '../base';
import { Planner, Show, type Plan, type Target } from '../core/core';
import { readAnswer, type Answer } from '../designer/answer.ts';
import { cook } from '../kits/recipe.ts';
import { Library } from '../match/library.ts';
import { drawText } from '../picture';
import { quoted } from '../prompt';
import { Stage } from '../scene/stage';
import { encodeShape, parseShape } from '../shape';

const DRONES = 2000;

interface PhotoOptions {
  plain: boolean; // only the drones, on black
  turn: number; // radians to the right of the audience
  moment: number; // seconds of the shape's movement, at real speed
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

export async function openStudio(canvas: HTMLCanvasElement): Promise<void> {
  const rows = fetch(`${BASE}/library/shapes.json`).then((reply) => reply.json() as Promise<[string[], string, string][]>);
  const [stage, show, planner, library] = await Promise.all([Stage.create(canvas, DRONES, false), Show.load(DRONES), Planner.load(), rows.then((r) => Library.from(r))]);

  /** Puts the drones where they belong at once, without the flight. Takes a shape, or a recipe as text. */
  async function photograph(value: unknown, { plain, turn, moment }: PhotoOptions): Promise<string> {
    const shape = typeof value === 'string' ? cook('photo', value, library.known) : parseShape(value);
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

  let upcoming: Plan | null = null;
  let flights = 0;
  /** For films: sends the drones on their way, as if somebody had typed this, and then moves the show on by one picture at a time. */
  async function takeOff(prompt: string): Promise<void> {
    const text = quoted(prompt);
    let target: Target;
    if (text) {
      const { data, width, height } = drawText(text, stage.aspect);
      target = { kind: 'picture', rgba: data, width, height };
    } else {
      const shape = cook('film', library.answer(prompt)!.recipe, library.known);
      target = { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length };
    }
    upcoming = planner.plan(show.stop(), target)!;
    flights = show.flights;
    show.fly(upcoming);
  }
  async function step(seconds: number, speed: number): Promise<boolean> {
    show.advance(seconds * speed);
    if (upcoming && show.flights !== flights) {
      stage.aim(upcoming); // the drones have come to rest and leave now
      upcoming = null;
    }
    stage.draw(show.positions, show.flying ? show.flown : 1, seconds);
    await nextFrame();
    return show.flying || upcoming !== null;
  }

  /** What the page makes of an answer of the small model. */
  const read = (text: string): Answer => readAnswer(text, library.known);

  Object.assign(window, { photograph, read, takeOff, step });
  document.body.dataset.studio = 'ready';
}
