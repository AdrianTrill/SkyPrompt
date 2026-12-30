import { describe, expect, it } from 'vitest';
import { cook } from '../src/kits/recipe';
import { greeting } from '../src/match/greetings';

describe('greetings', () => {
  it.each([
    ['happy birthday anna', 'pink text HAPPY BIRTHDAY ANNA'],
    ['Happy Birthday, Mom!', 'pink text HAPPY BIRTHDAY MOM!'],
    ['la mulți ani maria', 'pink text LA MULTI ANI MARIA'],
    ['Te iubesc', 'red text TE IUBESC'],
    ['happy new year 2027', 'gold text HAPPY NEW YEAR 2027'],
    ['joyeux anniversaire léa', 'pink text JOYEUX ANNIVERSAIRE LEA'],
    ['alles gute zum geburtstag', undefined], // 25 letters don't fit
    ['welcome home', 'white text WELCOME HOME'],
    ['thank you for the music in my life', undefined],
    ['good night story with a dragon and a knight', undefined],
    ['happy dog', undefined],
    ['a birthday cake', undefined],
  ])('%s', (wish, letters) => {
    const recipe = greeting(wish);
    expect(recipe?.split('\n')[0]).toBe(letters);
    if (recipe) expect(cook('x', recipe, () => 'cub').parts.length).toBeGreaterThan(3);
  });
});
