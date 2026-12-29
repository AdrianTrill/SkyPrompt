import { describe, expect, it } from 'vitest';
import heart from '../src/shapes/heart.json';
import motorcycle from '../src/shapes/motorcycle.json';
import examples from '../../tests/shapes.json';
import { Planner } from '../src/core/core';
import { PART_FLOATS, ShapeError, encodeShape, parseShape } from '../src/shape';

const ball = { kind: 'ball', at: [0, 0, 0], size: [1, 1, 1], color: '#ff0000', share: 1 };
const shape = (part: object) => ({ name: 'test', parts: [part] });

describe('parseShape', () => {
  it('accepts the shapes that ship with the page', () => {
    for (const value of [heart, motorcycle]) expect(encodeShape(parseShape(value))).toHaveLength(value.parts.length * PART_FLOATS);
  });

  // Python refuses the same ones, in python/tests/test_shape.py.
  it.each(examples.invalid.map(({ why, shape }) => [why, shape] as const))('refuses %s', (_, value) => {
    expect(() => parseShape(value)).toThrow(ShapeError);
  });

  // What JSON files can't contain, but a page could still pass on.
  it.each([
    ['not a number', shape({ ...ball, at: [0, NaN, 0] })],
    ['infinity', shape({ ...ball, at: [0, Infinity, 0] })],
    ['a field from the prototype', shape(JSON.parse('{"kind":"ball","at":[0,0,0],"size":[1,1,1],"color":"#ff0000","share":1,"__proto__":{}}') as object)],
  ])('refuses %s', (_, value) => {
    expect(() => parseShape(value)).toThrow(ShapeError);
  });

  it('says what is wrong', () => {
    expect(() => parseShape(shape({ ...ball, size: [1, -1, 1] }))).toThrow('parts[0].size[1] must be a number from 0.001 to 200');
  });
});

describe('encodeShape', () => {
  it('turns shapes into the same drone positions as Python', async () => {
    const planner = await Planner.load();
    for (const { why, shape, fingerprint } of examples.valid) {
      const encoded = encodeShape(parseShape(shape));
      const formation = planner.form(500, { kind: 'parts', numbers: encoded, count: shape.parts.length });
      let hash = 2166136261;
      for (const byte of new Uint8Array(formation!.spots.buffer)) hash = Math.imul(hash ^ byte, 16777619);
      expect(hash >>> 0, why).toBe(fingerprint);
    }
  });
});
