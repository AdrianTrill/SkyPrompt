import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { change } from '../../training/changes';
import { readChanges, readShapes } from '../../training/read_changes';
import { readExamples } from '../../training/read';
import { spell } from '../src/designer/answer';
import { cook } from '../src/kits/recipe';
import { followUp, inDetail, inOne, isRemark, readable } from '../src/match/change';
import { changes } from '../src/match/ideas';
import { simply } from '../src/match/simply';
import { Library } from '../src/match/library';

const HEART = 'panel heart red smooth: 0,-1.9 -1.6,-.1 -1.9,.9 -1.4,1.7 -.6,1.7 0,1 .6,1.7 1.4,1.7 1.9,.9 1.6,-.1;ball dot white: 0,0 .4,.4';
const library = Library.from([
  [['cat'], 'Animals', 'beast legs .5 .14 tail up color orange'],
  [['heart', 'red heart'], 'Signs and symbols', HEART],
  [['teddy bear'], 'Things', 'cub color brown'],
  [['king'], 'People', 'person outfit robe color red;wears crown;holds staff gold'],
  [['two friends'], 'Stories', 'person, waving, red shirt\nright person, blue shirt, facing left'],
]);

describe('suggested changes', () => {
  it.each(['cat', 'heart', 'teddy bear', 'two friends', 'king'])('all work for a %s', (name) => {
    const { recipe } = library.named(name)!;
    const found = changes(name, recipe, library);
    expect(found.length).toBeGreaterThan(1);
    for (const change of found) expect(followUp(change, recipe), change).toBe('change'); // or the page would take it for a new wish
    expect(found.join()).not.toMatch(new RegExp(name.split(' ').at(-1)!)); // no hearts around a heart
    if (name === 'king') expect(found.filter((change) => change.startsWith('give'))).toEqual([]); // he has all he needs
  });
});

describe('talking about what is in the sky', () => {
  it.each([
    'make it blue', 'now make it blue please', 'blue', 'in red', 'a green one', 'give him a crown', 'Add a moon above it!', 'put it on a skateboard', 'without the hat', 'remove the moon',
    'with longer legs', 'bigger ears', 'the hat should be red', 'he should dance', 'turn it upside down', 'write anna above it', 'a bear instead of the cat', 'three of them', 'add another one',
    'make it rain', 'at night', 'on the beach', 'let her smile', 'can it breathe fire', 'and a small dog next to him', 'how about a top hat',
  ])('"%s" is a change', (wish) => expect(followUp(wish)).toBe('change'));

  it.each([
    'a cat', 'make me a cat', 'can you make a dragon', 'a snail with a tent instead of a shell', 'a muffin with blueberries in it', 'a black and white cat', 'happy birthday anna', 'in love', 'just married',
    'a red car', 'no smoking', 'the end', 'the lion king of the jungle', 'a man on the moon', 'write a letter', 'under construction', 'a peach', 'three ducks in a row', 'a ship with a ghost over it',
  ])('"%s" is a new wish', (wish) => expect(followUp(wish)).toBeUndefined());

  it('knows how to go back, and when somebody wants another idea', () => {
    expect(['undo', 'go back', 'Undo that please'].map((wish) => followUp(wish))).toEqual(['back', 'back', 'back']);
    expect(['try again', 'another idea', 'something else', 'again!'].map((wish) => followUp(wish))).toEqual(['again', 'again', 'again', 'again']);
  });

  it('takes "red shoes" as a change only if somebody wears shoes', () => {
    expect(followUp('red shoes', 'person, waving, blue shirt, white shoes')).toBe('change');
    expect(followUp('red shoes', 'the cat')).toBeUndefined();
  });

  it.each([
    ['cat', 'make it red', 'red cat'],
    ['orange cat', 'blue please', 'blue cat'],
    ['cat', 'give it a crown', 'cat with a crown'],
    ['cat', 'put a top hat on its head', 'cat with a top hat'],
    ['cat', 'let it ride on a skateboard', 'cat on a skateboard'],
    ['cat', 'make it look sad', undefined],
  ])('%s, %s: %s', (title, wish, whole) => expect(inOne(title, wish)).toBe(whole));

  it.each([
    ['cat with a crown', 'beast legs .5 .14 tail up color orange;wears crown red;on skateboard', /^animal, orange body, .*wearing red crown\non skateboard$/],
    ['heart', HEART, /^the heart$/],
    ['blue heart', HEART.replace('red', 'blue'), /^the heart, blue$/],
    ['teddy bear and a cat', 'cub color brown;with beast legs .5 .14 tail up color orange', /^cub, brown body.*\nright animal, orange body/],
    ['two friends', 'person, waving, red shirt\nright person, blue shirt, facing left', /^person, waving, red shirt\nright person, blue shirt, facing left$/],
    ['sold', 'person, waving, grey suit\nabove two big yellow text SOLD\non skateboard', /^person, waving, grey suit\nabove two big yellow text SOLD\non skateboard$/],
  ])('says %s in phrases', (title, recipe, said) => {
    const phrases = readable(title, recipe, library)!;
    expect(phrases).toMatch(said);
    expect(cook('x', phrases, library.known).parts.length).toBeGreaterThan(0);
  });
});

describe('remarks', () => {
  const sky = 'a knight\nperson, silver armor, long red plume, holding sword\nright the bear';

  it.each([
    'he looks sad today', "isn't he cold?", 'Her eyes are green', 'mine has a blue roof', 'it drives through the snow', "it's for Tom", 'way too big', 'not scary enough',
    'the sword is ugly', 'why is the plume so long?', 'nobody needs the bear', 'I have a green plume', 'our team plays in green', 'red is my favourite color',
  ])('notices that "%s" is about what is in the sky', (wish) => expect(isRemark(wish, sky)).toBe(true)); // prettier-ignore

  it.each([
    'a dog that lost its ball', 'a boy and his dog', 'they lived happily ever after', "it's raining cats and dogs", 'the hat is ugly', 'mine cart', 'ours polaire', 'a rose', 'too many cooks', 'looks can be deceiving', 'I have a green car', 'the bear',
  ])('takes "%s" for a new wish', (wish) => expect(isRemark(wish, sky)).toBe(false)); // prettier-ignore
});

describe('a shape that is only there by its name', () => {
  const clinic = Library.from([
    [['dentist'], 'People', 'person, smiling, sky shirt, long black hair, holding red heart\nright small object, white tooth'],
    [['squirrel'], 'Animals', 'animal, sitting, rust body, plumed tail'],
    [['robot'], 'Things', 'panel body silver: -1,-1 -1,1 1,1 1,-1'],
  ]);
  const changed = (recipe: string, wish: string) => simply(inDetail(recipe, wish, clinic), wish, clinic);

  it.each([
    ['the dentist, holding balloon', 'he has red hair', 'person, smiling, sky shirt, long red hair, holding balloon\nright small object, white tooth'],
    ['the squirrel, grey\nabove the robot', 'she looks sad', 'animal, sitting, grey body, plumed tail, sad face\nabove the robot'],
  ])('%s, "%s"', (recipe, wish, after) => expect(changed(recipe, wish)).toBe(after));

  it.each([['the dentist', 'put him on the moon'], ['the robot', 'he looks sad'], ['person, red shirt\nright the dentist', 'he has red hair']])('stays as it is for %s, "%s"', (recipe, wish) => expect(inDetail(recipe, wish, clinic)).toBe(recipe));
});

describe('changes that need no AI', () => {
  const CAT = 'animal, sitting, orange body, pointed ears, wearing gold crown';
  it.each([
    ['make it blue', 'animal, sitting, blue body, pointed ears, wearing gold crown'],
    ['the crown should be red please', 'animal, sitting, orange body, pointed ears, wearing red crown'],
    ['without the crown', 'animal, sitting, orange body, pointed ears'],
    ['give him a red balloon', `${CAT}, holding red balloon`],
    ['add a moon above it', `${CAT}\nabove small object, gold moon`],
    ['now add a red heart on the left', `${CAT}\nleft the heart`],
    ['make it rain', `${CAT}\nabove object, grey cloud, cyan drops`],
    ['put her on a skateboard', `${CAT}\non skateboard`],
    ['two of them', `two ${CAT}`],
    ['let it sleep', CAT.replace('sitting', 'sleeping')],
    ['turn it around', `${CAT}, facing left`],
    ['write hello anna above it', `${CAT}\nabove gold text HELLO ANNA`],
    ['make it blue and add a moon', `${CAT.replace('orange', 'blue')}\nabove small object, gold moon`],
    ['with longer legs', `${CAT}, long legs`],
    ['a teddy bear instead of the cat', 'the teddy bear, wearing gold crown'],
    ['mine is blue', 'animal, sitting, blue body, pointed ears, wearing gold crown'],
    ['Red is my favourite color!', 'animal, sitting, red body, pointed ears, wearing gold crown'],
    ['in the book his crown is red', 'animal, sitting, orange body, pointed ears, wearing red crown'],
    ['my cat has a silver crown', 'animal, sitting, orange body, pointed ears, wearing silver crown'],
    ['she looks sad today', `${CAT}, sad face`],
  ])('%s', (wish, after) => expect(simply(CAT, wish, library, 'cat')).toBe(after));

  it.each(['he looks too happy', 'i don\'t like blue', 'she has a red balloon', 'make it more festive', 'make it orange', 'remove the hat', 'replace the dog with a cat', 'in red and green', 'something for my grandma', 'add a flux capacitor'])('leaves "%s" to the AI', (wish) => expect(simply(CAT, wish, library, 'cat with a dog')).toBeUndefined());
});

describe('spelling', () => {
  it.each([
    ['pink text HAPPY ANNIHNEER', 'happy anniversary', 'pink text HAPPY ANNIVERSARY'],
    ['text CONGRATULATIONS ALEXENDRA', 'congratulations alexandra', 'text CONGRATULATIONS ALEXANDRA'],
    ['text THANK YOU', 'thanks for everything', 'text THANK YOU'],
    ['text GOOD LUCK', 'good night luca', 'text GOOD LUCK'],
    ['gold text WELCOME HOME', 'welcome home dad', 'gold text WELCOME HOME'],
  ])('%s', (written, asked, right) => expect(spell(written, asked)).toBe(right));
});

describe('examples of changes for the small model', () => {
  const folder = new URL('../../training/', import.meta.url);
  const text = (file: string) => readFileSync(new URL(file, folder), 'utf8');
  const files = (name: string) => readdirSync(new URL(name, folder)).filter((file) => file.endsWith('.txt'));

  it('can all be drawn, and the page notices nearly all of them', () => {
    let state = 1;
    const roll = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
    const sources = files('data').flatMap((file) => readExamples(text(`data/${file}`))).filter(({ recipe }) => !recipe.includes('the ')).map(({ prompts, recipe }) => ({ title: prompts[0]!, recipe }));
    const extras = [{ name: 'cat', line: 'the cat', group: 'animal' }, { name: 'heart', line: 'the heart', group: 'object' }];
    const made = Array.from({ length: 600 }, () => pick(sources)).flatMap((source) => { const one = change(source, { roll, pick, chance: (p) => roll() < p }, extras, 0); return one ? [{ ...one, title: source.title }] : []; });
    expect(made.length).toBeGreaterThan(300);
    const broken = made.filter(({ after }) => { try { cook('x', after, library.known); return false; } catch { return true; } });
    expect(broken.length).toBeLessThan(6);
    expect(made.filter(({ say, before }) => followUp(say, before) !== 'change').length).toBeLessThan(12);
    // Nearly all of them are simple enough for the rules, and those do the same.
    const same = (one: string, other: string) => { try { return JSON.stringify(cook('x', one, library.known).parts) === JSON.stringify(cook('x', other, library.known).parts); } catch { return false; } };
    const plainText = (recipe: string) => recipe.replace(/\S+ text/g, 'text'); // the color of the letters is a matter of taste
    const right = made.filter(({ say, before, after, title }) => { const got = simply(before, say, library, title); return got !== undefined && (same(got, after) || plainText(got) === plainText(after)); });
    expect(right.length / made.length).toBeGreaterThan(0.85);
  });

  it.each(files('changes'))('keeps what nobody wanted to change, in %s', (file) => {
    const changes = readChanges(text(`changes/${file}`), readShapes(text(`changes/shapes/${file}`)));
    expect(changes.length).toBeGreaterThan(300);
    for (const { before, idea, recipe, wishes } of changes) {
      expect(idea, wishes[0]).toMatch(/^now /);
      expect(recipe, wishes[0]).not.toBe(before.recipe);
    }
    const phrases = (recipe: string) => recipe.split(/, |\n/);
    const kept = changes.map(({ before, recipe }) => phrases(before.recipe).filter((phrase) => recipe.includes(phrase)).length / phrases(before.recipe).length);
    expect(kept.reduce((a, b) => a + b, 0) / kept.length).toBeGreaterThan(0.7);
  });
});
