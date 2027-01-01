// Runs the real WebAssembly build through a whole show, the way the page does.
import { beforeAll, describe, expect, it } from 'vitest';
import { Planner, Show, type Plan, type Target } from '../src/core/core';
import { brighten, type Raster } from '../src/picture';
import heart from '../src/shapes/heart.json';
import motorcycle from '../src/shapes/motorcycle.json';
import { encodeShape, parseShape } from '../src/shape';

const DRONES = 2000;
const parts = (value: unknown): Target => {
  const shape = parseShape(value);
  return { kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length };
};

/** Two blocks and a disc, as text or a logo would arrive. */
function picture(): Target {
  const raster: Raster = { width: 300, height: 120, data: new Uint8ClampedArray(4 * 300 * 120) };
  for (let y = 0; y < 120; y++)
    for (let x = 0; x < 300; x++)
      if ((x > 10 && x < 40 && y > 5) || (x > 70 && x < 110 && y > 40 && y < 115) || (x - 220) ** 2 + (y - 60) ** 2 < 2500) raster.data.set([40, 60, 255, 255], 4 * (y * 300 + x));
  brighten(raster);
  return { kind: 'picture', rgba: raster.data, width: raster.width, height: raster.height };
}

let planner: Planner;
let show: Show;
beforeAll(async () => {
  [planner, show] = await Promise.all([Planner.load(), Show.load(DRONES)]);
});

describe('a whole show in the browser build', () => {
  it('never lets two drones come too close, in flight or while the shape moves', () => {
    const targets: [string, Target][] = [['heart', parts(heart)], ['motorcycle', parts(motorcycle)], ['picture', picture()], ['heart again', parts(heart)]];
    for (const [name, target] of targets) {
      const plan = planner.plan(show.stop(), target) as Plan;
      expect(plan, name).not.toBeNull();
      expect(plan.nearCrashes, name).toBe(0);
      expect(Math.abs(plan.aboveMinimum), `${name} is the shortest plan`).toBeLessThan(1e-9);
      expect(plan.unplannedNearCrashes, name).toBeGreaterThan(1000);
      show.fly(plan);
      const flight = show.flights + (show.flying ? 0 : 1);
      let [flying, hovering] = [Infinity, Infinity];
      for (let frame = 0; frame < 60 * 40; frame++) {
        show.advance(5 / 60); // one frame at 5 times real speed
        if (show.flights < flight) continue; // still braking
        if (show.flying) flying = Math.min(flying, show.closest);
        else hovering = Math.min(hovering, show.closest);
      }
      expect(flying, `${name} in flight`).toBeGreaterThan(2.2 / Math.SQRT2 - 0.001);
      expect(plan.closestInFlight, `${name} as promised`).toBeLessThan(flying + 0.001);
      expect(hovering, `${name} while moving`).toBeGreaterThanOrEqual(2.2);
    }
  }, 60_000);

  it('puts every drone exactly where the Mac build does', () => {
    // The same shape and fingerprint as in core/tests/formation_test.cpp.
    const shape = parts({
      name: 'fingerprint',
      parts: [
        { kind: 'ring', at: [0, 0, 0], axis: [0, 0, 1], radius: 1, thickness: 0.25, color: '#ffffff', share: 2, move: { type: 'spin', axis: [0, 0, 1], pivot: [0, 0, 0], turns: 1 } },
        { kind: 'ball', at: [2.5, 0.5, 0], size: [1.5, 1, 0.75], color: '#ffffff', share: 1 },
        { kind: 'tube', from: [1, 0, 0.5], to: [2, 0.5, 0.25], radius: 0.125, color: '#ffffff', share: 1 },
        { kind: 'panel', corners: [[-1.75, 0.75, 0.25], [-0.25, 0.75, 0.25], [-0.25, 2.25, 0.25], [-1.75, 2.25, 0.25]], color: '#ffffff', share: 1 },
      ],
    });
    let hash = 2166136261;
    for (const byte of new Uint8Array(planner.form(500, shape)!.spots.buffer)) hash = Math.imul(hash ^ byte, 16777619);
    expect(hash >>> 0).toBe(1337794872);
  });

  it('counts what goes wrong without the planner', () => {
    show.restart();
    const from = show.stop();
    const [careful, careless] = [planner.plan(from, parts(motorcycle))!, planner.plan(from, parts(motorcycle), false)!];
    expect(careful.crashes).toBeUndefined();
    const { of, times } = careless.crashes!;
    expect(times).toHaveLength(careful.unplannedNearCrashes);
    expect(careless.nearCrashes).toBe(times.length);
    expect([...times]).toEqual([...times].sort((a, b) => a - b));
    expect(Math.min(...of)).toBe(times[0]);
    expect([...careless.spots].sort((a, b) => a - b)).toEqual([...careful.spots].sort((a, b) => a - b)); // the same shape in the end
  });

  it('refuses shapes that make no sense', () => {
    const start = new Float32Array(3 * 100);
    expect(planner.plan(start, { kind: 'parts', numbers: new Float32Array(64).fill(NaN), count: 1 })).toBeNull();
    expect(planner.plan(start, { kind: 'picture', rgba: new Uint8ClampedArray(400), width: 10, height: 10 })).toBeNull();
  });
});
