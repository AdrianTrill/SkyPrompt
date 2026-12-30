import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readLibrary } from '../library/read';
import { cook } from '../src/kits/recipe';
import { chooseExamples, kindOf, question } from '../src/match/examples';
import { Library, typos } from '../src/match/library';
import { siteAddress } from '../src/match/meaning';
import { plain } from '../src/match/words';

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

  it('asks the small model with one example of every kind, the closest one last', () => {
    expect(['running horse', 'white horse', 'golden horse', 'sea horse'].map(kindOf)).toEqual(['horse', 'horse', 'horse', 'sea horse']);
    const row = (name: string, recipe: string, category = 'Animals') => ({ names: [name], category, recipe });
    const examples = chooseExamples([row('running fox', 'beast tail bushy color orange'), row('fox', 'beast'), row('fox with a hat', 'beast;wears top hat', 'Odd combinations'), row('map', 'x'.repeat(601)), row('wolf cub', 'cub color grey;wears beanie')]);
    expect(question('a wolf', examples)).toBe('a wolf\n\nwolf cub:\ncub color grey\nwears beanie\n\nfox:\nbeast tail bushy color orange');
    expect(question('a wolf', [])).toBe('a wolf');
  });
});
