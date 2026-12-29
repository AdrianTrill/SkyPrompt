import { describe, expect, it } from 'vitest';
import heart from '../src/shapes/heart.json';
import motorcycle from '../src/shapes/motorcycle.json';
import { PART_FLOATS, ShapeError, encodeShape, parseShape } from '../src/shape';

const ball = { kind: 'ball', at: [0, 0, 0], size: [1, 1, 1], color: '#ff0000', share: 1 };
const shape = (part: object) => ({ name: 'test', parts: [part] });

describe('parseShape', () => {
  it('accepts the shapes that ship with the page', () => {
    for (const value of [heart, motorcycle]) expect(encodeShape(parseShape(value))).toHaveLength(value.parts.length * PART_FLOATS);
  });

  it.each([
    ['not an object', 'alert(1)'],
    ['no parts', { name: 'test', parts: [] }],
    ['too many parts', { name: 'test', parts: Array.from({ length: 65 }, () => ball) }],
    ['a long name', { name: 'x'.repeat(81), parts: [ball] }],
    ['an unknown field', shape({ ...ball, script: 'alert(1)' })],
    ['an unknown field on the shape', { ...shape(ball), url: 'https://example.com' }],
    ['a field from the prototype', shape(JSON.parse('{"kind":"ball","at":[0,0,0],"size":[1,1,1],"color":"#ff0000","share":1,"__proto__":{}}') as object)],
    ['an unknown kind', shape({ ...ball, kind: 'constructor' })],
    ['a missing field', shape({ ...ball, size: undefined })],
    ['text instead of a number', shape({ ...ball, share: '1' })],
    ['not a number', shape({ ...ball, at: [0, NaN, 0] })],
    ['infinity', shape({ ...ball, at: [0, Infinity, 0] })],
    ['a point with two numbers', shape({ ...ball, at: [0, 0] })],
    ['a huge size', shape({ ...ball, size: [1, 1, 1e6] })],
    ['a color name', shape({ ...ball, color: 'red' })],
    ['a color with extra text', shape({ ...ball, color: '#ff0000;background:url(x)' })],
    ['a tube without length', shape({ kind: 'tube', from: [1, 1, 1], to: [1, 1, 1], radius: 1, color: '#ff0000', share: 1 })],
    ['an unknown movement', shape({ ...ball, move: { type: 'toString' } })],
    ['no movement at all', shape({ ...ball, move: null })],
    ['a wheel that does not turn', shape({ ...ball, move: { type: 'spin', axis: [0, 0, 1], turns: 0 } })],
    ['half a turn per cycle', shape({ ...ball, move: { type: 'spin', axis: [0, 0, 1], turns: 0.5 } })],
    ['an axis without direction', shape({ ...ball, move: { type: 'spin', axis: [0, 0, 0], turns: 1 } })],
  ])('refuses %s', (_, value) => {
    expect(() => parseShape(value)).toThrow(ShapeError);
  });

  it('says what is wrong', () => {
    expect(() => parseShape(shape({ ...ball, size: [1, -1, 1] }))).toThrow('parts[0].size[1] must be a number from 0.001 to 200');
  });
});
