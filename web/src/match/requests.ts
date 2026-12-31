// How people ask for a change of what is in the sky, and what it means in a recipe. IT stands for "it", "him", "her" or "them",
// and ITS for "its", "his" or "her". The page understands these by itself, and the training data of the small model is made
// with them too (training/changes.ts).

/** Where something new can be, and how to say that. */
export const PLACES: Readonly<Record<string, readonly [ask: readonly string[], now: string]>> = {
  above: [['above IT', 'over IT', 'in the sky', 'above', 'on top'], 'above IT'],
  right: [['next to IT', 'on the right', 'beside IT', 'to the right', 'right of IT'], 'next to IT'],
  left: [['on the left', 'to the left of IT', 'on ITS left', 'left of IT'], 'to the left'],
  behind: [['behind IT', 'in the background', 'in the back'], 'behind IT'],
  front: [['in front of IT', 'at ITS feet', 'in the front'], 'in front of IT'],
  below: [['under IT', 'below IT', 'underneath', 'at the bottom'], 'below IT'],
  around: [['around IT', 'all around IT', 'everywhere'], 'all around IT'],
};

/** What somebody can stand on or sit in. */
export const WAYS: Readonly<Record<string, readonly [says: readonly string[], now: string]>> = {
  'on skateboard': [['on a skateboard', 'put IT on a skateboard', 'let IT ride a skateboard'], 'on a skateboard'], 'on surfboard': [['on a surfboard', 'put IT on a surfboard', 'let IT surf'], 'on a surfboard'],
  'on skis': [['put IT on skis', 'let IT ski'], 'on skis'], 'on sled': [['put IT on a sled'], 'on a sled'], 'on cloud': [['put IT on a cloud', 'let IT stand on a cloud'], 'on a cloud'],
  'on moon': [['put IT on the moon', 'let IT sit on the moon'], 'on the moon'], 'on swing': [['put IT on a swing', 'let IT swing'], 'on a swing'], 'on rocket': [['put IT on a rocket', 'let IT ride a rocket'], 'on a rocket'],
  'on ball': [['put IT on a ball', 'let IT balance on a ball'], 'on a ball'], 'on magic carpet': [['put IT on a flying carpet', 'let IT fly on a magic carpet'], 'on a flying carpet'], 'on broom': [['put IT on a broom', 'let IT ride a broom'], 'on a broom'],
  'in hot air balloon': [['put IT in a hot air balloon'], 'in a hot air balloon'], 'in bathtub': [['put IT in a bathtub', 'let IT take a bath'], 'in a bathtub'], 'in teacup': [['put IT in a teacup', 'put IT in a cup'], 'in a teacup'],
  'in boat': [['put IT in a boat'], 'in a boat'], 'in shopping cart': [['put IT in a shopping cart'], 'in a shopping cart'], 'in box': [['put IT in a box'], 'in a box'], 'in bucket': [['put IT in a bucket'], 'in a bucket'],
};

/** Weather, places and decoration, which have a recipe of their own. */
export const SETTINGS: readonly (readonly [says: readonly string[], now: string, line: string])[] = [
  [['add a moon', 'put a moon above IT', 'at night', 'make it night', 'with a moon in the sky'], 'a golden moon shines above IT', 'above small object, gold moon'],
  [['add some stars', 'add stars', 'with stars above IT', 'put three stars above IT'], 'three golden stars shine above IT', 'above three tiny object, gold star'],
  [['add stars around IT', 'stars all around', 'surround IT with stars'], 'white stars shine all around IT', 'around eight tiny object, white star'],
  [['add a rainbow', 'with a rainbow', 'put a rainbow over IT'], 'a big rainbow stands above IT', 'above huge object, rainbow'],
  [['make it rain', 'add rain', 'in the rain', 'add a rain cloud', 'let it rain on IT'], 'it rains on IT from a grey cloud', 'above object, grey cloud, cyan drops'],
  [['add snow', 'make it snow', 'with snowflakes around IT'], 'white snowflakes fall all around IT', 'around eight tiny object, white disc'],
  [['add a sun', 'put the sun above IT', 'make it sunny', 'with sunshine'], 'a yellow sun shines above IT', 'above small object, yellow ball, rays'],
  [['at sunset', 'put a sunset behind IT', 'with a big sun behind IT'], 'a big orange sun goes down behind IT', 'behind object, orange disc'],
  [['put IT on the beach', 'at the beach', 'on sand'], 'IT stands on golden sand', 'below sand'],
  [['put IT in the snow', 'on snow', 'on the snow'], 'IT stands on white snow', 'below snow'],
  [['put IT on grass', 'on a meadow', 'add some grass'], 'IT stands on green grass', 'below grass'],
  [['put IT on a road', 'on the street', 'add a road'], 'IT stands on a grey road', 'below road'],
  [['put IT in the sea', 'on the water', 'on the ocean', 'add waves', 'add water'], 'blue waves roll below IT', 'below sea'],
  [['in the city', 'put a city behind IT', 'add a skyline'], 'tall buildings with yellow windows stand behind IT', 'behind building, tall blue block, left narrow towering indigo block, right narrow tall purple block, yellow windows'],
  [['put mountains behind IT', 'in the mountains', 'add a mountain'], 'a mountain with a white top stands behind IT', 'behind object, wide mountain'],
  [['add a tree', 'put a tree next to IT', 'with a tree'], 'a green tree stands next to IT', 'right tree, green round crown'],
  [['in the forest', 'add trees', 'put IT in a forest'], 'green fir trees stand on both sides', 'left tree, green pine crown\nright tree, forest pine crown'],
  [['add hearts', 'with hearts around IT', 'put hearts around IT', 'make it romantic', 'more love'], 'red hearts float all around IT', 'around six tiny object, red heart'],
  [['add a heart', 'put a heart above IT', 'with a heart over IT'], 'a red heart floats above IT', 'above small object, red heart'],
  [['add balloons', 'with balloons', 'add some balloons'], 'colorful balloons float next to IT', 'left small object, red balloon\nright small object, blue balloon'],
  [['add fireworks', 'with fireworks', 'put fireworks in the sky'], 'golden fireworks burst above IT', 'above object, gold firework'],
  [['add a birthday cake', 'with a birthday cake', 'put a cake next to IT'], 'a birthday cake with candles stands next to IT', 'right small object, wide cream box, pink icing, three thin red pole top, three tiny yellow flame top of pole'],
  [['add a christmas tree', 'make it christmas', 'more christmas'], 'a christmas tree with lights stands next to IT', 'right tree, green pine crown, lights'],
  [['add lightning', 'with a thunderstorm', 'make it stormy'], 'a dark cloud with a yellow bolt hangs above IT', 'above object, grey cloud, yellow bolt bottom'],
];

export const VERBS: Readonly<Record<string, string>> = { running: 'run', walking: 'walk', jumping: 'jump', sitting: 'sit', sleeping: 'sleep', lying: 'lie down', standing: 'stand', howling: 'howl', rearing: 'rear up', waving: 'wave', dancing: 'dance', cheering: 'cheer', kneeling: 'kneel', kicking: 'kick', meditating: 'meditate', pointing: 'point', swimming: 'swim', flying: 'fly', climbing: 'climb', bowing: 'bow', saluting: 'salute', praying: 'pray', thinking: 'think', hugging: 'hug' };
export const MOODS: Readonly<Record<string, readonly string[]>> = { smiling: ['smile', 'happy'], sad: ['sad', 'look sad'], angry: ['angry', 'look angry'], surprised: ['surprised', 'look surprised'], crying: ['cry'], laughing: ['laugh'], loving: ['fall in love', 'look in love'], asleep: ['fall asleep'], tired: ['tired', 'look tired'] };
