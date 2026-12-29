import { describe, expect, it } from 'vitest';
import { refusal } from '../src/match/manners';
import { quoted } from '../src/prompt';

describe('text in quotes', () => {
  it.each([
    ['"hello"', 'hello'],
    ['write “good  night” please', 'good night'],
    ['„Salut“', 'Salut'],
    ["'hi there'", 'hi there'],
    ['"🚀"', '🚀'],
    ['" "', ''],
    ["a cat's hat", undefined],
    ['motorcycle', undefined],
  ])('in %s is %s', (prompt, text) => expect(quoted(prompt)).toBe(text));
});

describe('manners', () => {
  // The words are turned around here as well.
  const turned = (text: string) => [...text].reverse().join('');
  it.each([
    [turned('namow dekan a'), 'sexual'],
    [turned('SELCITSET'), 'sexual'],
    [turned('akitsaws a'), 'hateful'],
    [turned('sizan'), 'hateful'],
    ['white power', 'hateful'],
  ])('refuses "%s"', (prompt, why) => expect(refusal(prompt)).toBe(why));

  it.each(['a pussy cat', 'a blue tit', 'a naked mole rat', 'a grape', 'a classic car', 'the bass player', 'a cocktail', 'a white cat', 'shiitake'])('welcomes "%s"', (prompt) => expect(refusal(prompt)).toBeUndefined());
});
