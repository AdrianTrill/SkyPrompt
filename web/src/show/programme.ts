/** What flies until somebody asks for something. The page opens with the first one. The library builder checks that all exist. */
export const PROGRAMME: readonly string[] = ['dragon', 'pirate ship', 'butterfly', 'astronaut', 'castle', 'motorcycle', 'octopus', 'running unicorn', 'hot air balloon', 'eagle', 'elephant', 'rose', 'dancing skeleton', 'cat on a skateboard', 'peacock', 'fireworks', 'tyrannosaurus', 'bicycle', 'penguin', 'jellyfish', 'ferris wheel', 'wizard', 'clownfish', 'moon rocket', 'snowman'];

/** What comes second on special days, from the first day to the last. Months count from 1. */
export const FEASTS: readonly (readonly [from: readonly [month: number, day: number], to: readonly [month: number, day: number], name: string])[] = [
  [[12, 29], [12, 31], 'happy new year'], [[1, 1], [1, 6], 'happy new year'], [[2, 12], [2, 14], 'heart with an arrow'], [[3, 16], [3, 17], 'clover'], [[10, 25], [10, 31], "jack-o'-lantern"], [[12, 6], [12, 26], 'christmas tree'],
];
export function programme(today = new Date()): readonly string[] {
  const now = 100 * (today.getMonth() + 1) + today.getDate();
  const feast = FEASTS.find(([[m, d], [n, e]]) => now >= 100 * m + d && now <= 100 * n + e)?.[2];
  return feast ? [PROGRAMME[0]!, feast, ...PROGRAMME.slice(1)] : PROGRAMME;
}

/** What the gallery opens with. */
export const HIGHLIGHTS: readonly string[] = [
  'dragon', 'bee', 'castle', 'elephant', 'astronaut', 'butterfly', 'rose', 'penguin', 'motorcycle', 'eagle', 'king', 'hot air balloon', 'football', 'octopus', 'ice cream', 'mermaid', 'pirate ship', 'peacock', 'lion', 'guitar',
  'santa claus', 'snowman', 'lighthouse', 'bicycle', 'avocado', 'squid', 'ferris wheel', 'parrot', 'tulip', 'moon', 'tyrannosaurus', 'wizard', 'hamburger', 'christmas tree', 'giraffe', 'skull', 'eiffel tower', 'turtle', 'umbrella',
  'jellyfish', 'cat on a skateboard', 'saturn', 'earth', 'knight', 'fairy tale castle', 'dancing skeleton', 'flamingo', 'watermelon', 'howling wolf', 'queen', 'alarm clock', 'helicopter', 'swan', 'sunflower', 'teddy bear', 'ufo',
  'lotus', 'witch', 'rooster', 'unicorn', 'birthday cake', 'robot', 'owl', 'crab', 'taxi', 'monkey', 'moon rocket', 'clown', 'snowy tree', 'goldfish', 'ninja', 'campfire', 'dove', 'shark', 'coffee cup', 'sitting cat', 'rainbow', 'princess',
  'steam engine', 'kangaroo', 'pineapple', 'jumping dolphin', 'zebra', 'diamond', 'masked hero', 'ladybug', 'cactus', 'old spanish sailing ship', 'snail', 'daisy', 'squirrel', 'pizza', 'trophy', 'heart with wings', 'viking', 'phoenix', 'tiger',
  'sheep', 'chinese dragon', 'gorilla', 'vampire', 'hummingbird', 'triceratops', 'centaur', 'crocodile', 'griffin', 'sloth', 'pufferfish', 'medusa', 'poodle', 'astronaut riding a horse', 'factory', 'zeppelin', 'raccoon', 'mummy', 'pharaoh', 'waterfall', 'wild boar',
  'camera', 'panda on a scooter', 'sea turtle', 'cute mouse', 'snowflake', 'yellow rose', 'light bulb', 'laptop', 'crown', 'camel', 'volcano',
]; // prettier-ignore
