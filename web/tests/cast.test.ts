import { describe, expect, it } from 'vitest';
import { cast, dressed, hero } from '../src/match/cast';
import { Library } from '../src/match/library';

// The library isn't built when the tests run, so this is a small one of its own.
const things: [string[], string, string][] = [
  [['lion'], 'Animals', 'beast mane lion ears round tail tuft color amber second rust'],
  [['dragon'], 'Dinosaurs and legends', 'flyer wings dragon face horns color green second crimson'],
  [['koala'], 'Animals', 'cub color grey second silver ears big nose big'],
  [['king'], 'People', 'person outfit robe color crimson;wears crown;holds staff'],
  [['wizard'], 'People', 'person outfit robe haircut bigbeard hair silver color purple;wears wizard hat'],
  [['knight'], 'People', 'person outfit armor look visor color silver'],
  [['man'], 'People', 'person look smile'],
  [['girl'], 'People', 'person outfit dress look smile hair yellow color magenta'],
  [['turtle'], 'Animals', 'beast extra shell ears none color lime'],
  [['newspaper'], 'Things', 'panel paper white: -1,-1 -1,1 1,1 1,-1'],
  [['snowman'], 'Nature', 'ball body white: 0,0 2,2;ball head white: 0,1.4 1,1'],
  [['house'], 'Buildings', 'building block 0 2 2 gable red'],
  [['tree'], 'Nature', 'tree color green'],
  [['kid on a trampoline', 'trampoline'], 'Toys', 'person, jumping laughing child, yellow shirt\nbelow big object, wide blue oval, three black legs'],
  [['girl in a hammock between trees'], 'People', 'person, lying smiling\non object, long red bowl\nright tree, green round crown'],
  [['koala on a cushion'], 'Animals', 'cub color grey\non small object, wide purple pillow'],
];
const library = Library.from(things);

describe('the actors of the library', () => {
  it('play whoever a wish is about, and keep the pose, the hat and everybody else', () => {
    expect(cast('animal, running, amber body, round ears, wearing red baseball cap\nright the tree', 'a lion runs to a tree', 'a lion running to a tree', library)).toBe('the lion, running, wearing red baseball cap\nright the tree');
    expect(cast('the knight\nclose animal, green body, wings, facing left', 'a knight hugs it', 'a knight hugging a dragon', library)).toBe('the knight\nclose the dragon, facing left');
  });

  it('stop walking if they have nowhere to go', () => {
    expect(cast('animal, walking, silver body', 'a raccoon with a hat', 'a raccoon with a hat', library)).toBe('animal, silver body');
    expect(cast('animal, running, silver body', 'a raccoon runs', 'a raccoon in a race', library)).toBe('animal, running, silver body');
  });

  it('have a paw free to read a newspaper, and carry only what they are asked to carry', () => {
    expect(cast('animal, walking, amber body\ncarrying the newspaper', 'a lion with a newspaper', 'a lion reading a newspaper', library)).toBe('the lion, holding the newspaper');
    expect(cast('animal, walking, amber body\ncarrying the house', 'a lion with a house', 'a lion carrying a house', library)).toContain('\ncarrying the house');
  });

  it('feel something if the wish says so, and change what they wear', () => {
    expect(cast('cub, silver body, sleepy face', 'a sleepy koala', 'a koala sleeping', library)).toMatch(/^cub, .*big ears.*, sleepy face$/);
    expect(cast('person, red robe, wearing red baseball cap', 'a king with a cap', 'a king with a cap', library)).toMatch(/^person, .*crimson robe.*, wearing red baseball cap$/);
  });

  it('step back if the wish says how somebody looks, or if everybody can look like that', () => {
    const recipe = 'animal, amber body, white wings';
    expect(cast(recipe, 'a lion with wings', 'a lion with wings', library)).toBe(recipe);
    expect(hero('a man waiting for the bus', library)).toBeUndefined();
    expect(hero('a lion king', library)).toBeUndefined();
    expect(hero('please draw a sleepy lion in the grass', library)?.names[0]).toBe('lion');
  });

  it('bring what the model forgot, but not what is only a place', () => {
    expect(cast('person, child cheering, red coat', 'a child cheers', 'a child building a snowman', library)).toBe('person, child cheering, red coat\nright the snowman');
    expect(cast('cub, silver body', 'a koala on a branch', 'a koala in a tree', library)).toBe('the koala');
  });
});

describe('looks', () => {
  const answer = (wish: string) => dressed(library.answer(wish), library)!;
  it('need no language model if only a color is new', () => {
    expect(answer('a wizard with a pink beard')).toMatchObject({ exact: true, recipe: expect.stringMatching(/pink beard/) as string });
    expect(answer('a girl with a yellow dress').recipe).toMatch(/yellow dress/);
  });
  it('are nothing that stands next to somebody', () => {
    const { exact, recipe } = answer('a girl with a wonderful dress');
    expect([exact, recipe.includes('with')]).toEqual([false, false]);
  });
  it('leave nobody out, and give lovers a heart', () => {
    expect(answer('two lions building a snowman').recipe.match(/mane lion/g)).toHaveLength(2);
    expect(answer('two lions in love')).toMatchObject({ exact: true, title: 'two lions in love', recipe: expect.stringMatching(/;above small object, red heart$/) as string });
  });
  it('know where somebody else sits or stands, and leave them out', () => {
    expect(answer('a lion on a trampoline')).toMatchObject({ exact: true, title: 'lion on a trampoline', recipe: expect.stringMatching(/;on big object, wide blue oval, three black legs$/) as string });
    expect(answer('a lion on a cushion').recipe).toMatch(/;on small object, wide purple pillow$/);
    expect(answer('a trampoline').title).toBe('kid on a trampoline');
    expect(answer('a lion on a hammock').exact).toBe(false); // no scene is called like that
  });
  it('put a glass ball on the head of an animal in a spacesuit', () => {
    expect(answer('a lion in a spacesuit').recipe).toMatch(/;wears space helmet$/);
    expect(answer('a girl in a spacesuit').exact).toBe(false); // people have a whole suit
  });
  it('do not stop a turtle from carrying a house', () => expect(answer('a turtle carrying a house')).toMatchObject({ exact: true, title: 'turtle carrying a house', recipe: expect.stringContaining(';carrying building') as string }));
});
