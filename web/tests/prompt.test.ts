import { describe, expect, it } from 'vitest';
import { LONGEST_TEXT, understand } from '../src/prompt';

describe('understand', () => {
  it.each([
    ['"hello"', 'hello'],
    ['write “good  night” please', 'good night'],
    ['„Salut“', 'Salut'],
    ["'hi there'", 'hi there'],
    ['"🚀"', '🚀'],
    ['"motorcycle"', 'motorcycle'],
  ])('writes the text in %s', (prompt, text) => {
    expect(understand(prompt)).toEqual({ kind: 'text', text });
  });

  it.each([
    ['motorcycle', 'motorcycle'],
    ['a red Motorbike!', 'motorcycle'],
    ['a big heart', 'heart'],
    ["I don't love it, it's 'fine'", 'heart'],
  ])('finds the shape for %s', (prompt, name) => {
    expect(understand(prompt)).toMatchObject({ kind: 'shape', shape: { name } });
  });

  it.each([
    ['A heart!', 'shape'],
    ['the motorcycle', 'shape'],
    ['a cat on a motorcycle', 'design'],
    ['a heart with wings', 'design'],
    ['"a cat"', 'text'],
    ['', 'problem'],
  ])('in live mode, "%s" is a %s', (prompt, kind) => {
    expect(understand(prompt, true).kind).toBe(kind);
  });

  it.each(['', '   ', '" "', 'a flying whale', 'glove', `"${'x'.repeat(LONGEST_TEXT + 1)}"`])('explains what it cannot do with "%s"', (prompt) => {
    expect(understand(prompt)).toMatchObject({ kind: 'problem', message: expect.stringMatching(/\S/) as string });
  });
});
