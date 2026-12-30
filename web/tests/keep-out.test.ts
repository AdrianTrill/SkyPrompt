import { describe, expect, it } from 'vitest';
import { without } from '../library/keep-out';

const entry = (...names: string[]) => ({ names, category: '', recipe: '' });

describe('keeping test prompts out of the library', () => {
  it('takes out everything that has their words or their meaning, and nothing else', async () => {
    // The development prompts are no secret: "a horse", "a coffee mug", "a cat on a skateboard", "a sports car" ...
    const out = [entry('running horse'), entry('mug of coffee'), entry('kitten riding a skateboard'), entry('sportscar', 'racer')];
    const stay = [entry('zebra'), entry('teapot'), entry('cat on a sled'), entry('tram')];
    expect(await without([...out, ...stay], ['dev'])).toEqual(stay);
  });
});
