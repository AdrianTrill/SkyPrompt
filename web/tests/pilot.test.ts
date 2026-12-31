import { describe, expect, it } from 'vitest';
import { Pilot, ROOM, type Stick } from '../src/scene/pilot';

const still: Stick = { ahead: 0, turn: 0, climb: 0 };
const NOBODY = new Float32Array();
const fly = (pilot: Pilot, seconds: number, stick: Partial<Stick>, others = NOBODY, top = 20, frames = 60) => {
  let nearest = Infinity;
  for (let k = 0; k < seconds * frames; k++) pilot.step(1 / frames, { ...still, ...stick }, top, others), (nearest = Math.min(nearest, pilot.nearest(others).away));
  return nearest;
};
/** A flat shape like most of the show, with 2.2 m between the drones, 60 m in front of the start. */
const wall = new Float32Array(
  Array.from({ length: 41 * 41 }, (_, i) => {
    const [column, row] = [i % 41, Math.floor(i / 41)];
    return [(column - 20 + (row % 2) / 2) * 2.2, 50 + (row - 20) * 1.905, -60];
  }).flat(),
);

describe('the own drone', () => {
  it('flies where it looks, turns, climbs, and stops when the keys are let go', () => {
    const pilot = new Pilot([0, 50, 0], 0);
    fly(pilot, 2, { ahead: 1 });
    expect(pilot.at[2]).toBeLessThan(-25);
    expect(Math.abs(pilot.at[0])).toBeLessThan(0.01);
    fly(pilot, 1, { turn: 1 });
    expect(pilot.ahead[0]).toBeGreaterThan(0.8); // to the right
    fly(pilot, 1, { climb: 1 });
    expect(pilot.at[1]).toBeGreaterThan(55);
    fly(pilot, 3, {});
    expect(Math.hypot(...pilot.speed)).toBeLessThan(0.1);
    pilot.look(0, 9);
    expect(pilot.ahead[1]).toBeLessThan(0.99); // never quite straight up, where left and right have no meaning
  });

  it('keeps its distance to all others, however fast, and even if the computer is slow', () => {
    for (const [top, frames] of [[20, 60], [36, 60], [36, 8]] as const)
      for (const x of [0, 0.4, 1.1, 1.7]) expect(fly(new Pilot([x, 50.3, 0], 0), 5, { ahead: 1 }, wall, top, frames)).toBeGreaterThan(0.93 * ROOM);
  });

  it('fits through a flat shape, between three drones', () => {
    const pilot = new Pilot([0, 50.3, 0], 0);
    fly(pilot, 6, { ahead: 1 }, wall);
    expect(pilot.at[2]).toBeLessThan(-70);
  });

  it('dodges drones that fly towards it', () => {
    const pilot = new Pilot([0, 50, 0], 0);
    const others = wall.slice();
    let nearest = Infinity;
    for (let k = 0; k < 240; k++) {
      for (let i = 2; i < others.length; i += 3) others[i] = others[i]! + 40 / 60; // as fast as a flight at 5 times real speed
      pilot.step(1 / 60, still, 20, others);
      nearest = Math.min(nearest, pilot.nearest(others).away);
    }
    expect(others[2]).toBeGreaterThan(90);
    expect(nearest).toBeGreaterThan(0.93 * ROOM);
  });

  it('stays above the water', () => {
    const pilot = new Pilot([0, 10, 0], 0);
    pilot.look(0, -1);
    fly(pilot, 4, { ahead: 1, climb: -1 });
    expect(pilot.at[1]).toBeGreaterThanOrEqual(2);
  });

  it('knows where the others are, so that nobody gets lost', () => {
    const [one, away] = [new Float32Array([0, 50, -30]), 30];
    const pilot = new Pilot([0, 50, 0], 0);
    expect(pilot.nearest(one)).toEqual({ away, where: 'ahead' });
    pilot.look(Math.PI / 2, 0); // to the left
    expect(pilot.nearest(one)).toEqual({ away, where: 'right' });
    pilot.look(Math.PI / 2, 0);
    expect(pilot.nearest(one)).toEqual({ away, where: 'behind' });
    pilot.look(Math.PI / 2, 0);
    expect(pilot.nearest(one)).toEqual({ away, where: 'left' });
  });

  it('finds a place with a view by itself, without touching anybody on the way', () => {
    const pilot = new Pilot([0.4, 50, -66], 2.9); // behind the show, looking away from it
    pilot.launch([5, 45, 20], -0.1, 0.05, 1.7);
    expect(fly(pilot, 2, {}, wall)).toBeGreaterThan(ROOM - 0.02);
    expect(pilot.launched).toBe(true);
    expect(Math.hypot(pilot.at[0] - 5, pilot.at[1] - 45, pilot.at[2] - 20)).toBeLessThan(3);
    expect(Math.cos(pilot.heading + 0.1)).toBeCloseTo(1, 5);
    expect(pilot.nearest(wall).where).toBe('ahead');
  });

  it('levels out while it flies ahead, unless somebody wants to look up', () => {
    const [one, other] = [new Pilot([0, 50, 0], 0), new Pilot([0, 50, 0], 0)];
    for (const pilot of [one, other]) pilot.launch([0, 50, 40], 0, 0.4, 1), fly(pilot, 1.1, {});
    other.look(0, 0.1);
    for (const pilot of [one, other]) fly(pilot, 5, { ahead: 1 });
    expect(one.pitch).toBeLessThan(0.01);
    expect(other.pitch).toBeCloseTo(0.5, 5);
    expect(other.at[1] - one.at[1]).toBeGreaterThan(20);
  });
});
