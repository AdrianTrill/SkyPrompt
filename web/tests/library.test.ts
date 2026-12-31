import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readLibrary } from '../library/read';
import { cook } from '../src/kits/recipe';
import { Library, typos } from '../src/match/library';
import { PROGRAMME, programme } from '../src/show/programme';
import { siteAddress } from '../src/match/meaning';
import { knownIn, plainName, question } from '../src/match/question';
import { isForeign, plain } from '../src/match/words';

const folder = new URL('../library/', import.meta.url);
const written = readdirSync(folder).filter((file) => file.endsWith('.txt')).flatMap((file) => readLibrary(readFileSync(new URL(file, folder), 'utf8')));
const library = Library.from(written.map(({ names, category, recipe }) => [names, category, recipe]));

describe('finding a shape', () => {
  it.each([
    ['Horses!', 'horse'],
    ['draw me a running horse, please', 'running horse'],
    ['a horse that is running', 'running horse'],
    ['firetruck', 'fire engine'],
    ['a big fluffy dog', 'dog'],
    ['two red cats', 'two red cats'],
    ['three foxes', 'three foxes'],
    ['a cat with a crown on a skateboard', 'cat with a crown on a skateboard'],
    ['a frog in a teacup holding a red umbrella', 'frog in a teacup with a red umbrella'],
    ['a surfing lion', 'lion on a surfboard'],
    ['an astronaut riding a horse', 'astronaut on a horse'],
    ['a teddy bear and a robot', 'teddy bear and a robot'],
    ['a cat in the sky', 'cat'],
  ])('%s: %s', (prompt, title) => {
    const answer = library.answer(prompt);
    expect(answer).toMatchObject({ title, exact: true });
    expect(cook('x', answer!.recipe).parts.length).toBeGreaterThan(0);
  });

  it('knows who does something to whom, and lets the exact name win', () => {
    const zoo = Library.from(['dog walking a man', 'man walking his dog', 'cat chasing a mouse', 'heart', 'hearts', 'santa stuck in a chimney'].map((name) => [[name], 'Stories', 'person']));
    const shown = (wish: string) => zoo.named(wish)?.names[0];
    expect(['a man walking a dog', 'the dog walking a man', 'hearts', 'a heart', 'a stuck santa in the chimney'].map(shown)).toEqual(['man walking his dog', 'dog walking a man', 'hearts', 'heart', 'santa stuck in a chimney']);
    expect(shown('a mouse chasing a cat')).toBeUndefined();
  });

  it('does what was asked for', () => {
    const { recipe } = library.answer('a black cat wearing a blue top hat, holding a balloon, on a surfboard')!;
    expect(recipe.split(';').slice(1)).toEqual(['wears top hat blue', 'holds balloon', 'on surfboard']);
    expect(recipe).toMatch(/^beast .*color black.*pose stand/);
  });

  it('knows when it only guesses who the prompt is about', () => {
    expect(library.answer('a dragon flapping its wings')).toEqual({ ...library.answer('dragon')!, exact: false });
    expect(library.answer('a grumpy dwarf')).toMatchObject({ title: 'garden gnome', unsure: true });
    expect(library.answer('a cupcake with rocket engines')?.unsure).toBeUndefined();
  });

  it.each([
    ['motorcylce', 'motorcycle'], // a typo
    ['a cupcake with rocket engines', 'cupcake'], // it has no engines
    ['a knight on a hoverboard', 'knight'],
  ])('admits that %s is only close to %s', (prompt, title) => expect(library.answer(prompt)).toMatchObject({ title, exact: false }));

  it.each(['', '???', 'quantum physics', 'ship of Theseus paradox', 'beech'])('has no answer for "%s"', (prompt) => expect(library.answer(prompt)?.exact).not.toBe(true));

  it('suggests what fits, the simplest first', () => {
    expect(library.suggest('drag', 3).map((entry) => entry.names[0])).toContain('dragon');
    expect(library.suggest('running hor', 3)[0]!.names[0]).toBe('running horse');
    expect(library.suggest('', 3)).toEqual([]);
  });

  it('counts typos', () => {
    expect([typos('cat', 'cat'), typos('cat', 'cut'), typos('form', 'from'), typos('dragon', 'dragn'), typos('cat', 'elephant')]).toEqual([0, 1, 1, 1, 3]);
    expect(plain('The CATS, on Skateboards!')).toBe('cat on skateboard');
  });

  it('finds its files at home and in a folder of GitHub Pages', () => {
    expect(siteAddress('', 'http://localhost:3000')).toBe('http://localhost:3000/');
    expect(siteAddress('/SkyPrompt', 'https://name.github.io')).toBe('https://name.github.io/SkyPrompt/');
  });

  it('tells the small model which known shapes could help', () => {
    expect(knownIn(library, 'A black CAT, riding a skateboard!')).toEqual(['cat', 'skateboard']);
    expect(knownIn(library, 'my teddy bear on an orange horse')).toEqual(['teddy bear', 'horse']); // no bear, and no fruit
    expect(knownIn(Library.from([[['thumbs up', 'like'], 'Signs', 'face'], [['mop'], 'Things', 'face']]), 'a dog that looks like a mop')).toEqual(['mop']);
    expect(plainName(library, library.named('running horse'))).toBe('horse');
    expect(question('A wolf & 3 pigs?!', ['wolf', 'pig'], ['wolf'])).toBe('a wolf & 3 pigs?!\nknown: wolf, pig');
    expect(question('a gizmo', [])).toBe('a gizmo');
  });
});

describe('the language of a wish', () => {
  it.each(['un câine care doarme', 'ein hund im regen', 'le chat', 'une maison bleue', 'el perro con sombrero', 'il gatto', 'o casa pe deal', 'pisică'])('"%s" is not English', (wish) => expect(isForeign(wish)).toBe(true));
  it.each(['a kettledrum', 'dingo', 'crème brûlée on a plate', 'the café', 'two dogs playing', 'happy new year', 'a cat in la'])('"%s" is English, or nobody can tell', (wish) => expect(isForeign(wish)).toBe(false));
});

describe('the programme', () => {
  it('shows something special on special days, right after the first shape', () => {
    expect(programme(new Date(2026, 11, 31)).slice(0, 2)).toEqual(['dragon', 'happy new year']);
    expect(programme(new Date(2027, 0, 6)).slice(0, 2)).toEqual(['dragon', 'happy new year']);
    expect(programme(new Date(2027, 0, 7))).toEqual(PROGRAMME);
  });
});
