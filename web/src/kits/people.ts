// People and faces from the front, what they wear and hold, and flags.
import type { Vec3 } from '../shape.ts';
import { WINGS } from './birds.ts';
import { star } from './places.ts';
import { ball, box, cone, hex, isColor, panel, ring, shade, swing, toward, tube, type Model, type Piece, type Point } from './pen.ts';
import { RecipeError } from './sketch.ts';

const flat = (points: readonly (readonly [number, number])[], z = 0): Point[] => points.map(([x, y]) => [x, y, z]);

/** Hats sit on a head of this size, with their middle at its top. */
export const HATS: Record<string, (color: string) => Piece[]> = {
  crown: (c) => [panel('crown', c || 'gold', flat([[-0.5, 0], [-0.56, 0.62], [-0.28, 0.32], [0, 0.74], [0.28, 0.32], [0.56, 0.62], [0.5, 0]], 0.1), { weight: 1.7 }), ball('jewels', 'red', [-0.3, 0.13, 0.2], [0.15, 0.15, 0.08], 0, { copies: { count: 3, step: [0.3, 0, 0] }, weight: 2.4 })],
  'top hat': (c) => [panel('hat', c || 'indigo', flat([[-0.4, 0.04], [-0.44, 0.92], [0.44, 0.92], [0.4, 0.04]], 0.05), { weight: 1.5 }), ball('brim', c || 'indigo', [0, 0.02, 0.1], [1.5, 0.16, 0.9], 0, { weight: 1.5 }), panel('band', 'red', flat([[-0.41, 0.14], [-0.42, 0.34], [0.42, 0.34], [0.41, 0.14]], 0.12), { weight: 1.8 })],
  'party hat': (c) => [cone('hat', c || 'magenta', [0, -0.04], [0, 1.15], 0.44, { weight: 1.5 }), ball('pompom', 'yellow', [0, 1.18], [0.28, 0.28, 0.2], 0, { weight: 1.8 }), ball('dots', 'cyan', [-0.12, 0.28, 0.42], [0.15, 0.15, 0.08], 0, { copies: { count: 2, step: [0.24, 0.24, -0.1] }, weight: 2.2 })],
  'santa hat': () => [panel('hat', 'red', flat([[-0.52, 0.06], [-0.3, 0.66], [0.14, 0.92], [0.62, 0.66], [0.72, 0.36], [0.44, 0.44], [0.5, 0.06]], 0.05), { smooth: true, weight: 1.5 }), tube('fur', 'white', [[-0.56, 0.04], [0, 0.12], [0.56, 0.04]], 0.13, 0.13, { weight: 1.6 }), ball('pompom', 'white', [0.78, 0.26], [0.3, 0.3, 0.22], 0, { weight: 1.8 })],
  'wizard hat': (c) => [panel('hat', c || 'purple', flat([[-0.5, 0], [-0.2, 0.86], [0.24, 1.5], [0.2, 0.86], [0.5, 0]], 0.05), { weight: 1.5 }), ball('brim', c || 'purple', [0, 0, 0.1], [1.65, 0.2, 0.9], 0, { weight: 1.5 }), star('star', 'gold', [0, 0.42, 0.14], 0.22)],
  'witch hat': () => [panel('hat', 'indigo', flat([[-0.48, 0], [-0.26, 0.8], [0.3, 1.34], [0.16, 0.76], [0.48, 0]], 0.05), { weight: 1.5 }), ball('brim', 'indigo', [0, 0, 0.1], [1.8, 0.2, 0.9], 0, { weight: 1.5 }), panel('band', 'orange', flat([[-0.45, 0.1], [-0.4, 0.28], [0.4, 0.28], [0.45, 0.1]], 0.14), { weight: 1.8 })],
  'cowboy hat': (c) => [panel('hat', c || 'tan', flat([[-0.44, 0.04], [-0.4, 0.6], [-0.18, 0.76], [0, 0.6], [0.18, 0.76], [0.4, 0.6], [0.44, 0.04]], 0.05), { smooth: true, weight: 1.5 }), panel('brim', c || 'tan', flat([[-1.0, 0.3], [-0.6, -0.04], [0, -0.1], [0.6, -0.04], [1.0, 0.3], [0.6, 0.12], [0, 0.08], [-0.6, 0.12]], 0.12), { smooth: true, weight: 1.6 })],
  'chef hat': () => [panel('band', 'white', flat([[-0.42, 0], [-0.44, 0.42], [0.44, 0.42], [0.42, 0]], 0.05), { weight: 1.5 }), ball('puff', 'white', [-0.3, 0.7], [0.6, 0.56, 0.4], 0, { weight: 1.3 }), ball('puff', 'white', [0.3, 0.7], [0.6, 0.56, 0.4], 0, { weight: 1.3 }), ball('puff', 'white', [0, 0.84], [0.66, 0.6, 0.45], 0, { weight: 1.3 })],
  'graduation cap': () => [panel('board', 'indigo', flat([[-0.95, 0.34], [0, 0.66], [0.95, 0.34], [0, 0.04]], 0.1), { weight: 1.6 }), panel('cap', 'indigo', flat([[-0.45, 0.16], [-0.44, -0.12], [0.44, -0.12], [0.45, 0.16], [0, 0.0]], 0.05), { weight: 1.4 }), tube('tassel', 'gold', [[0, 0.36, 0.16], [0.72, 0.26, 0.16], [0.76, -0.24, 0.16]], 0.04, 0.05, { weight: 2 })],
  helmet: (c) => [panel('helmet', c || 'orange', flat([[-0.62, -0.12], [-0.6, 0.24], [-0.32, 0.56], [0, 0.62], [0.32, 0.56], [0.6, 0.24], [0.62, -0.12]], 0.1), { smooth: false, weight: 1.6 }), tube('stripe', 'white', [[0, -0.06, 0.18], [0, 0.6, 0.18]], 0.05, 0.05, { weight: 2 })],
  beanie: (c) => [ball('beanie', c || 'cyan', [0, 0.16], [1.1, 0.74, 0.8], 0, { weight: 1.5 }), tube('fold', 'white', [[-0.56, 0], [0, -0.04], [0.56, 0]], 0.12, 0.12, { weight: 1.6 }), ball('pompom', 'white', [0, 0.62], [0.34, 0.34, 0.26], 0, { weight: 1.8 })],
  'pirate hat': () => [panel('hat', 'indigo', flat([[-0.95, 0.1], [-0.6, 0.52], [-0.24, 0.6], [0, 0.86], [0.24, 0.6], [0.6, 0.52], [0.95, 0.1], [0, 0.0]], 0.1), { weight: 1.6 }), ball('skull', 'white', [0, 0.44, 0.18], [0.28, 0.28, 0.08], 0, { weight: 2.4 }), tube('bones', 'white', [[-0.26, 0.16, 0.18], [0.26, 0.3, 0.18]], 0.03, 0.03, { weight: 2.4 })],
  'flower crown': () => [0, 1, 2, 3, 4].map((k) => ball('flower', ['pink', 'yellow', 'white', 'violet', 'rose'][k]!, toward([0, -0.36], 30 + k * 30, 0.56, 0.1), [0.32, 0.3, 0.2], 0, { weight: 1.8 })),
  'baseball cap': (c) => [panel('cap', c || 'red', flat([[-0.54, 0], [-0.5, 0.34], [-0.2, 0.56], [0.2, 0.56], [0.5, 0.34], [0.54, 0]], 0.05), { smooth: true, weight: 1.5 }), panel('visor', c || 'red', flat([[0.2, 0.08], [1.0, 0.02], [1.02, -0.1], [0.24, -0.08]], 0.12), { weight: 1.7 })],
  sombrero: () => [ball('brim', 'gold', [0, 0.06, 0.1], [2.5, 0.34, 1.2], 0, { weight: 1.4 }), cone('hat', 'amber', [0, 0.08], [0, 0.95], 0.44, { weight: 1.4 }), tube('band', 'red', [[-0.4, 0.2, 0.3], [0.4, 0.2, 0.3]], 0.06, 0.06, { weight: 2 })],
  turban: (c) => [ball('turban', c || 'white', [0, 0.14], [1.24, 0.84, 0.8], 0, { weight: 1.5 }), tube('fold', c ? shade(c, 0.7) : 'silver', [[-0.56, 0.02, 0.36], [0.02, 0.44, 0.44], [0.54, 0.0, 0.36]], 0.04, 0.04, { weight: 1.9 }), ball('jewel', 'red', [0, 0.18, 0.46], [0.22, 0.26, 0.1], 0, { weight: 2.2 })],
  beret: (c) => [ball('beret', c || 'red', [-0.14, 0.2], [1.36, 0.46, 0.8], 12, { weight: 1.5 }), ball('stalk', c || 'red', [-0.1, 0.48], [0.14, 0.18, 0.1], 0, { weight: 1.8 })],
  'viking helmet': () => [panel('helmet', 'silver', flat([[-0.54, -0.06], [-0.5, 0.32], [-0.22, 0.6], [0.22, 0.6], [0.5, 0.32], [0.54, -0.06]], 0.08), { weight: 1.6 }), tube('horns', 'cream', [[0.46, 0.2, 0.1], [0.92, 0.36, 0.1], [0.94, 0.9, 0.1]], 0.16, 0.03, { mirror: 'x', weight: 1.6 }), tube('rim', 'gold', [[-0.54, 0, 0.2], [0.54, 0, 0.2]], 0.06, 0.06, { weight: 1.9 })],
  'straw hat': (c) => [panel('hat', c || 'tan', flat([[-1.1, -0.06], [-0.2, 0.62], [0, 0.7], [0.2, 0.62], [1.1, -0.06], [0, 0.04]], 0.1), { weight: 1.6 })],
  headscarf: (c) => [ring('scarf', c || 'red', [0, -0.42, 0.02], 0.5, 0.2, { arc: [-50, 230], weight: 1.6 }), panel('knot', c || 'red', flat([[-0.1, -0.88], [-0.36, -1.2], [0, -1.02], [0.36, -1.2], [0.1, -0.88]], 0.2), { weight: 1.8 })],
  'fur hat': (c) => [ball('fur', c || 'brown', [0, 0.2], [1.3, 0.72, 0.8], 0, { weight: 1.5 }), ball('flaps', c || 'brown', [0.52, -0.32], [0.34, 0.72, 0.4], 0, { mirror: 'x', weight: 1.5 }), ball('front', 'cream', [0, 0.12, 0.4], [0.7, 0.36, 0.16], 0, { weight: 1.7 })],
  headphones: (c) => [ring('band', c || 'cyan', [0, -0.42], 0.62, 0.12, { arc: [0, 180], weight: 1.8 }), ball('ear cups', c || 'cyan', [0.62, -0.46, 0.1], [0.3, 0.52, 0.4], 0, { mirror: 'x', weight: 1.8 })],
  halo: () => [ring('halo', 'gold', [0, 0.42], 0.52, 0.08, { axis: [0, 1, 0.35], weight: 2.2 })],
  sunglasses: () => [ball('lenses', 'blue', [0.26, -0.36, 0.5], [0.44, 0.34, 0.08], 0, { mirror: 'x', weight: 2.2 }), tube('bridge', 'white', [[-0.5, -0.3, 0.5], [0.5, -0.3, 0.5]], 0, 0, { weight: 2.4 })],
};

/** More things to hold, as sketches. A color replaces the first one. "barbell" and "banner" need both hands. */
export const SKETCHED_PROPS: Readonly<Record<string, string>> = {
  spoon: 'tube handle silver .06 *1.6: 0,-.5 0,.7;ball bowl silver *1.6: 0,1 .44,.62,.14',
  'frying pan': 'tube handle brown .07 *1.5: 0,-.2 0,.6;ball pan indigo *1.4: 0,1.2 1.2,1.2,.14;ball egg white *1.6: 0,1.2,.12 .7,.62,.06;ball yolk gold *2: .06,1.2,.18 .26,.26,.06',
  cup: 'panel cup red *1.5: -.3,.5 -.26,-.2 .26,-.2 .3,.5;ring handle red .1 arc -90 90 *1.6: .28,.16 .17;tube steam white 0 *1.6: -.08,.62 .06,.84 -.08,1.06',
  key: 'ring bow gold .13 *1.6: 0,.9 .26;tube shaft gold .06 *1.6: 0,.64 0,-.3;box tooth gold *1.6: .15,-.24 .26,.1,.08;box tooth gold *1.6: .13,-.02 .2,.1,.08',
  lollipop: 'tube stick white .04 *1.6: 0,-.4 0,.6;ball candy magenta *1.5: 0,1 .86,.86,.24;ring swirl white 0 *1.8 z .16: 0,1 .24',
  brush: 'tube handle brown .05 *1.6: 0,-.5 0,.6;box band silver *1.6: 0,.68 .2,.16,.1;panel paint cyan *1.7: -.12,.76 -.14,1.06 0,1.26 .14,1.06 .12,.76',
  camera: 'box body indigo *1.4: 0,.1 1,.66,.3;ball lens silver *1.7: 0,.08,.2 .46,.46,.1;ball glass cyan *1.8: 0,.08,.28 .26,.26,.06;box button red *1.9: .32,.48 .16,.1,.1',
  laptop: 'panel screen blue *1.4: -.55,.1 -.55,.85 .55,.85 .55,.1;panel base silver *1.5 z .1: -.7,-.14 -.55,.08 .55,.08 .7,-.14',
  pizza: 'panel slice yellow *1.5: 0,-.5 -.46,.55 .46,.55;tube crust amber .1 *1.4: -.5,.62 0,.7 .5,.62;ball salami red *1.9: -.12,.3,.1 .2,.2,.05;ball salami red *1.9: .16,.12,.1 .18,.18,.05',
  fish: 'ball body cyan turn 90 *1.5: 0,-.3 1,.5,.2;panel tail cyan *1.5: 0,.2 -.26,.56 .26,.56;ball eye white *2: .1,-.6,.12 .1,.1,.05',
  bone: 'tube shaft white .07 turn 30 *1.6: 0,-.4 0,.5;ball ends white *1.6 turn 30@0,.05: -.11,.55 .22,.22;ball ends white *1.6 turn 30@0,.05: .11,.55 .22,.22;ball ends white *1.6 turn 30@0,.05: -.11,-.45 .22,.22;ball ends white *1.6 turn 30@0,.05: .11,-.45 .22,.22',
  banana: 'panel banana yellow smooth *1.6: -.15,-.5 .3,-.3 .5,.2 .4,.66 .28,.64 .28,.2 .1,-.16 -.2,-.36;ball tip brown *1.8: .34,.7 .14,.14',
  candle: 'tube candle cream .1 *1.5: 0,-.3 0,.6;ball flame orange pulse .14 *1.8: 0,.84 .22,.4',
  guitar: 'ball body red turn -40 *1.4: -.5,-.25 .8,.7,.2;ball body red *1.4: -.16,0 .56,.56,.2;tube neck brown .06 *1.6: 0,.14 .9,.95;box head indigo turn 42 *1.6: 1,1.05 .32,.2,.1;ball hole black *1.8: -.26,-.08,.12 .24,.24,.05',
  trumpet: 'tube pipe gold .05 *1.6: -.5,.2 .5,.44;cone bell gold .3 *1.6: 1,.56 .4,.42;tube valves silver .05 x3+.13,.03 *1.7: -.16,.06 -.16,.4',
  violin: 'ball body rust turn 30 *1.4: -.1,.1 .7,.5,.2;ball body rust *1.4: .28,.32 .5,.42,.2;tube neck indigo .05 *1.6: .4,.4 1.1,.8;tube bow tan .03 *1.8 z .2: -.3,.9 .7,-.3',
  racket: 'tube handle red .06 *1.6: 0,-.3 0,.4;ring head red .1 *1.6: 0,.98 .54;tube strings white 0 x3+.26,0 *1.5: -.26,.6 -.26,1.36;tube strings white 0 x3+0,.26 *1.5: -.44,.72 .44,.72',
  'magnifying glass': 'tube handle brown .07 *1.6: 0,-.4 0,.4;ring frame silver .12 *1.6: 0,.9 .46;ball glass cyan *1.1: 0,.9 .76,.76,.05',
  broom: 'tube stick brown .05 *1.5: 0,1.6 0,-.7;panel bristles gold *1.5: -.14,-.7 -.36,-1.3 .36,-1.3 .14,-.7;tube band red .05 *1.8: -.16,-.7 .16,-.7',
  snowflake: 'tube arms cyan .04 x6@0,.6 *1.7: 0,.6 0,1.2;tube tips white .03 x6@0,.6 *1.7: -.14,1.12 0,.96 .14,1.12',
  barbell: 'tube bar silver .05 *1.6: -1.9,.1 1.9,.1;ball plates red mirror *1.4: 1.5,.1 .24,1.2,.9;ball plates yellow mirror *1.4: 1.78,.1 .2,.8,.6',
  banner: 'panel banner yellow *1.3: -1.7,.1 -1.7,.9 1.7,.9 1.7,.1;tube stripe red .05 *1.7 z .1: -1.5,.5 1.5,.5',
};
export const BOTH_HANDS: ReadonlySet<string> = new Set(['barbell', 'banner']);

/** Things to hold. The hand is at 0,0. */
export const PROPS: Record<string, (color: string) => Piece[]> = {
  balloon: (c) => [tube('string', 'white', [[0, 0], [0.12, 0.7], [0, 1.3]], 0, 0, { weight: 1.6 }), ball('balloon', c || 'red', [0, 1.9], [1.0, 1.25, 0.7], 0, { weight: 1.3, move: swing([0, 0], 4) })],
  balloons: () => ([['red', -0.55, 1.8], ['yellow', 0.05, 2.15], ['cyan', 0.6, 1.75], ['magenta', 0.02, 1.45]] as const).flatMap(([c, x, y]) => [tube('string', 'white', [[0, 0], [x, y - 0.4]], 0, 0, { weight: 1.3 }), ball('balloon', c, [x, y], [0.62, 0.76, 0.5], 0, { weight: 1.3 })]),
  umbrella: (c) => [tube('stick', 'white', [[0, -0.5], [0, 1.6]], 0.03, 0.03, { weight: 1.6 }), panel('umbrella', c || 'magenta', flat([[-1.35, 1.1], [-1.1, 1.62], [-0.55, 1.98], [0, 2.1], [0.55, 1.98], [1.1, 1.62], [1.35, 1.1], [0.9, 1.24], [0.45, 1.08], [0, 1.24], [-0.45, 1.08], [-0.9, 1.24]], 0.05), { weight: 1.2 }), tube('ribs', 'white', [[0, 2.06, 0.12], [0.45, 1.1, 0.12]], 0, 0, { mirror: 'x', weight: 1.8 })],
  sword: (c) => [panel('blade', c || 'silver', flat([[-0.1, 0.2], [-0.1, 1.7], [0, 2.0], [0.1, 1.7], [0.1, 0.2]]), { weight: 1.8 }), box('guard', 'gold', [0, 0.16], [0.6, 0.12, 0.1], 0, { weight: 1.8 }), tube('grip', 'brown', [[0, 0.1], [0, -0.3]], 0.07, 0.07, { weight: 1.6 })],
  flag: (c) => [tube('pole', 'white', [[0, -0.6], [0, 1.9]], 0.03, 0.03, { weight: 1.6 }), panel('flag', c || 'red', flat([[0.04, 1.88], [1.25, 1.78], [1.25, 1.02], [0.04, 1.1]]), { weight: 1.3, move: swing([0, 1.5], 5) })],
  flower: (c) => [tube('stem', 'green', [[0, -0.2], [0, 0.6]], 0.04, 0.04, { weight: 1.6 }), ball('petals', c || 'red', [0, 0.98, 0], [0.24, 0.36, 0.1], 0, { copies: { count: 6, center: [0, 0.74, 0], angle: 360 }, weight: 1.6 }), ball('middle', 'yellow', [0, 0.74, 0.1], [0.24, 0.24, 0.1], 0, { weight: 2 })],
  bouquet: () => [panel('paper', 'white', flat([[0, -0.4], [-0.45, 0.45], [0.45, 0.45]], 0.05), { weight: 1.3 }), ...[[-0.34, 0.6, 'red'], [0, 0.72, 'pink'], [0.34, 0.6, 'yellow'], [-0.17, 0.92, 'violet'], [0.18, 0.95, 'rose']].map(([x, y, c]) => ball('flower', c as string, [x as number, y as number, 0.1], [0.36, 0.34, 0.2], 0, { weight: 1.6 }))],
  wand: () => [tube('wand', 'white', [[0, -0.1], [0.3, 0.9]], 0.04, 0.03, { weight: 1.8 }), star('star', 'gold', [0.36, 1.1, 0.1], 0.32)],
  staff: (c) => [tube('staff', 'brown', [[0, -1.4], [0, 1.4]], 0.06, 0.06, { weight: 1.4 }), ball('orb', c || 'cyan', [0, 1.62], [0.46, 0.46, 0.34], 0, { weight: 1.8, move: { type: 'pulse', growth: 0.14 } })],
  trident: () => [tube('shaft', 'gold', [[0, -1.4], [0, 1.8]], 0.05, 0.05, { weight: 1.5 }), tube('prongs', 'gold', [[0, 0.9], [0.38, 1.0], [0.38, 1.7]], 0.05, 0.03, { mirror: 'x', weight: 1.7 })],
  spear: () => [tube('shaft', 'brown', [[0, -1.4], [0, 1.6]], 0.05, 0.05, { weight: 1.4 }), panel('tip', 'silver', flat([[-0.16, 1.55], [0, 2.1], [0.16, 1.55]]), { weight: 1.9 })],
  'fishing rod': () => [tube('rod', 'tan', [[0, -0.2], [0.8, 1.3], [1.7, 1.9]], 0.04, 0.03, { weight: 1.7 }), tube('line', 'white', [[1.7, 1.9], [1.75, -0.6]], 0, 0, { weight: 1.5 }), ball('fish', 'cyan', [1.75, -0.85], [0.3, 0.56, 0.16], 0, { weight: 1.7 })],
  'ice cream': () => [cone('cone', 'amber', [0, 0.5], [0, -0.25], 0.24, { weight: 1.6 }), ball('scoop', 'pink', [0, 0.66], [0.56, 0.5, 0.4], 0, { weight: 1.7 }), ball('scoop', 'cream', [0, 1.02], [0.46, 0.42, 0.34], 0, { weight: 1.7 })],
  torch: () => [tube('handle', 'brown', [[0, -0.5], [0, 0.6]], 0.07, 0.11, { weight: 1.5 }), ball('fire', 'orange', [0, 0.96], [0.46, 0.8, 0.3], 0, { weight: 1.6, move: { type: 'pulse', growth: 0.16 } }), ball('fire', 'yellow', [0, 0.86, 0.12], [0.24, 0.44, 0.2], 0, { weight: 1.8 })],
  lantern: () => [ring('ring', 'white', [0, 0.02], 0.14, 0.04, { weight: 1.8 }), box('lantern', 'gold', [0, -0.46], [0.5, 0.66, 0.36], 0, { weight: 1.5 }), ball('light', 'yellow', [0, -0.46, 0.24], [0.26, 0.38, 0.1], 0, { weight: 2 })],
  axe: () => [tube('handle', 'brown', [[0, -0.9], [0, 1.2]], 0.06, 0.06, { weight: 1.5 }), panel('blade', 'silver', flat([[0.04, 0.7], [0.5, 0.5], [0.62, 0.9], [0.5, 1.3], [0.04, 1.1]]), { weight: 1.7 })],
  hammer: () => [tube('handle', 'brown', [[0, -0.6], [0, 0.9]], 0.06, 0.06, { weight: 1.5 }), box('head', 'silver', [0, 1.0], [0.8, 0.34, 0.3], 0, { weight: 1.6 })],
  book: (c) => [panel('pages', 'white', flat([[0, -0.1], [-0.6, 0.05], [-0.6, 0.72], [0, 0.56], [0.6, 0.72], [0.6, 0.05]], 0.1), { weight: 1.5 }), panel('cover', c || 'red', flat([[0, -0.22], [-0.7, -0.04], [-0.7, 0.8], [0, 0.6], [0.7, 0.8], [0.7, -0.04]]), { weight: 1.2 })],
  gift: (c) => [box('box', c || 'red', [0, 0.35, 0.1], [0.9, 0.8, 0.4], 0, { weight: 1.3 }), box('ribbon', 'gold', [0, 0.35, 0.34], [0.16, 0.82, 0.06], 0, { weight: 1.8 }), ball('bow', 'gold', [0.2, 0.86, 0.1], [0.42, 0.26, 0.16], 24, { mirror: 'x', weight: 1.8 })],
  heart: (c) => [panel('heart', c || 'red', flat([[0, -0.1], [-0.52, 0.5], [-0.5, 0.86], [-0.24, 0.98], [0, 0.74], [0.24, 0.98], [0.5, 0.86], [0.52, 0.5]], 0.1), { smooth: true, weight: 1.5, move: { type: 'pulse', growth: 0.1 } })],
  star: (c) => [star('star', c || 'gold', [0, 0.5, 0.1], 0.6)],
  carrot: () => [cone('carrot', 'orange', [0, 0.35], [0, -0.7], 0.2, { weight: 1.7 }), ball('leaves', 'green', [0, 0.6], [0.4, 0.5, 0.2], 0, { weight: 1.7 })],
  shield: (c) => [panel('shield', c || 'blue', flat([[0, -0.8], [-0.6, -0.2], [-0.62, 0.62], [0, 0.78], [0.62, 0.62], [0.6, -0.2]], 0.1), { weight: 1.4 }), box('cross', 'gold', [0, 0.05, 0.18], [0.14, 1.2, 0.06], 0, { weight: 1.8 }), box('cross', 'gold', [0, 0.2, 0.18], [1.0, 0.14, 0.06], 0, { weight: 1.8 })],
  bow: () => [tube('bow', 'brown', [[0.1, -1.1], [0.5, -0.5], [0.56, 0], [0.5, 0.5], [0.1, 1.1]], 0.06, 0.06, { weight: 1.7 }), tube('string', 'white', [[0.1, -1.1], [0.1, 1.1]], 0, 0, { weight: 1.7 }), tube('arrow', 'gold', [[-0.5, 0], [0.9, 0]], 0.03, 0.03, { weight: 1.9 })],
  microphone: () => [tube('handle', 'silver', [[0, -0.3], [0, 0.4]], 0.07, 0.1, { weight: 1.6 }), ball('head', 'white', [0, 0.58], [0.34, 0.38, 0.28], 0, { weight: 1.8 })],
  ball: (c) => [ball('ball', c || 'orange', [0, 0.1, 0.1], [0.8, 0.8, 0.6], 0, { weight: 1.4 })],
};

export const personDefaults = {
  pose: 'stand', // wave, dance, run, jump, sit, yoga, kick, cheer, walk, bow, hero, swim, hold, kneel, lie, fly, point, think, climb, punch, pray, lift, ride, push, salute, embrace
  build: [1, 1], // width and height
  outfit: 'plain', // dress, gown, suit, robe, armor, coat, apron, tutu, shorts, spacesuit, cape, tail, skirt, kimono, bones
  haircut: 'short', // long, bun, ponytail, bald, afro, curly, beard, bigbeard
  wings: 'none', // angel, bat, butterfly, dragon
  feathers: 'white', // color of the wings
  look: 'plain', // smile, mask, skull, visor, clown, zombie, ghost, sad, angry, surprised, laugh, cry, love, asleep
  skin: 'skin',
  hair: 'brown',
  color: 'blue', // top
  second: 'navy', // trousers
  accent: 'white', // shoes, details
};
export type Person = typeof personDefaults;

// Angles of upper and lower arm and of upper and lower leg, right then left. 0 is right, -90 hangs down.
const POSES: Record<string, { arms: readonly (readonly [number, number])[]; legs: readonly (readonly [number, number])[]; lean?: number; lift?: number }> = {
  stand: { arms: [[-68, -80], [-112, -100]], legs: [[-82, -88], [-98, -92]] },
  wave: { arms: [[36, 78], [-114, -98]], legs: [[-82, -88], [-98, -92]] },
  hold: { arms: [[-52, 34], [-112, -100]], legs: [[-82, -88], [-98, -92]] },
  cheer: { arms: [[48, 74], [132, 106]], legs: [[-74, -84], [-106, -96]] },
  hero: { arms: [[-46, -138], [-134, -42]], legs: [[-70, -80], [-110, -100]] },
  dance: { arms: [[20, 70], [-160, -100]], legs: [[-52, -112], [-100, -92]], lean: -6 },
  walk: { arms: [[-58, -30], [-126, -104]], legs: [[-66, -84], [-108, -126]], lean: -4 },
  run: { arms: [[-34, 46], [-152, -76]], legs: [[-36, -96], [-122, -168]], lean: -12 },
  jump: { arms: [[44, 66], [136, 114]], legs: [[-48, -120], [-132, -60]], lift: 0.5 },
  kick: { arms: [[8, 40], [-164, 160]], legs: [[-8, 6], [-98, -94]], lean: 12 },
  sit: { arms: [[-60, -30], [-120, -150]], legs: [[-26, -92], [-154, -88]] },
  yoga: { arms: [[58, 112], [122, 68]], legs: [[-20, -168], [-160, -12]] },
  bow: { arms: [[4, 0], [176, 160]], legs: [[-70, -84], [-110, -96]] },
  swim: { arms: [[60, 60], [120, 120]], legs: [[-80, -86], [-100, -94]] },
  kneel: { arms: [[-16, 14], [-118, -96]], legs: [[-8, -92], [-94, -176]], lift: -0.5 },
  lie: { arms: [[-14, -4], [168, 176]], legs: [[-4, -2], [4, 2]], lean: 88, lift: -1.2 },
  fly: { arms: [[12, 10], [196, 188]], legs: [[192, 188], [176, 180]], lean: -74 },
  point: { arms: [[6, 4], [-126, -50]], legs: [[-78, -86], [-102, -94]] },
  think: { arms: [[-58, 128], [-120, -14]], legs: [[-82, -88], [-98, -92]] },
  climb: { arms: [[62, 84], [128, 98]], legs: [[-22, -104], [-104, -90]], lean: -6 },
  punch: { arms: [[2, 0], [-140, 36]], legs: [[-52, -84], [-124, -104]], lean: -8 },
  pray: { arms: [[-62, 142], [-118, 38]], legs: [[-84, -88], [-96, -92]] },
  lift: { arms: [[58, 96], [122, 84]], legs: [[-70, -84], [-110, -96]] },
  ride: { arms: [[-34, 4], [-70, -10]], legs: [[-24, -98], [-46, -112]], lean: -10 },
  push: { arms: [[-6, 2], [-34, 2]], legs: [[-58, -96], [-128, -116]], lean: -18 },
  salute: { arms: [[22, 148], [-112, -98]], legs: [[-84, -88], [-96, -92]] },
  embrace: { arms: [[-12, 14], [-52, -4]], legs: [[-82, -88], [-98, -92]], lean: -5 },
};

export function person(o: Person): Model {
  const [wide, tall] = o.build as [number, number];
  const pose = POSES[o.pose] ?? POSES.stand!;
  const lift = pose.lift ?? 0;
  const lean = pose.lean ?? 0;
  const pieces: Piece[] = [];
  const bones = o.outfit === 'bones';
  const space = o.outfit === 'spacesuit';
  const long = o.outfit === 'gown' || o.outfit === 'robe' || o.outfit === 'kimono';
  const hip: Point = [0, lift];
  const neck = toward(hip, 90 + lean, 1.15 * tall);
  const side = (from: Point, across: number, up: number, z = 0): Vec3 => toward(toward(from, lean, across), 90 + lean, up, z);
  const headAt = side(neck, 0, 0.5);
  const top = bones ? 'white' : o.color;
  const sleeve = o.outfit === 'armor' ? 'silver' : ['tutu', 'dress', 'shorts', 'tail'].includes(o.outfit) ? o.skin : top;
  const trouser = ['dress', 'tutu', 'shorts', 'skirt'].includes(o.outfit) ? o.skin : bones ? 'white' : o.second;
  if (o.wings !== 'none') {
    const outline = o.wings === 'butterfly' ? [[0.06, 0.1], [0.3, 0.9], [0.86, 1.15], [1, 0.6], [0.62, 0.08], [0.94, -0.3], [0.66, -0.86], [0.24, -0.5]] as const : WINGS[o.wings]!;
    const back = side(neck, 0, -0.42);
    const feathers = outline.map(([x, y]): Point => [back[0] + 0.1 + x * 1.62, back[1] + y * 1.05, -0.3]);
    const other = feathers.map(([x, y]): Point => [2 * back[0] - x, y, -0.3]);
    pieces.push(panel('wing', o.feathers, feathers, { smooth: o.wings === 'butterfly', move: swing([back[0], back[1], -0.3], 7) }), panel('wing', o.feathers, other, { smooth: o.wings === 'butterfly', move: swing([back[0], back[1], -0.3], -7) }));
  }
  if (o.outfit === 'cape' || o.outfit === 'coat') pieces.push(panel('cape', o.outfit === 'cape' ? o.accent : shade(top, 0.8), [side(neck, -0.4 * wide, -0.05, -0.2), side(neck, 0.4 * wide, -0.05, -0.2), side(hip, 1.0 * wide, -1.1, -0.25), side(hip, 0.3 * wide, -0.95, -0.25), side(hip, -0.3 * wide, -1.05, -0.25), side(hip, -1.0 * wide, -0.95, -0.25)], { weight: 0.9, move: swing([neck[0], neck[1], -0.2], 3) }));
  const limb = (name: string, color: string, from: Vec3, [a, b]: readonly [number, number], upper: number, lower: number, r: number, end: string): Vec3 => {
    const joint = toward(from, a, upper);
    const tip = toward(joint, b, lower);
    pieces.push(tube(name, color, [from, joint, tip], r, r * 0.74, { weight: 1.15 }));
    if (bones) pieces.push(ball('joint', color, joint, [r * 3, r * 3, r * 2], 0, { weight: 1.2 }));
    if (end) pieces.push(ball(name === 'arm' ? 'hand' : 'foot', end, name === 'arm' ? toward(tip, b, 0.08) : [tip[0] + Math.sign(tip[0] - hip[0] || 1) * 0.09, tip[1] - 0.03, tip[2] + 0.05], name === 'arm' ? [0.25, 0.25, 0.2] : [0.42, 0.2, 0.3], 0, { weight: 1.5 }));
    return tip;
  };
  const thin = bones ? 0.07 : space ? 0.2 : 0.14;
  if (o.outfit === 'tail') pieces.push(tube('fish tail', o.second, [side(hip, 0, 0.15), [0.12, lift - 0.7], [-0.1, lift - 1.3], [0.3, lift - 1.75]], 0.42 * wide, 0.13, { weight: 1.2 }), panel('tail fin', o.accent, flat([[0.3, lift - 1.68], [-0.32, lift - 2.1], [0.24, lift - 1.98], [0.95, lift - 2.02]].map(([x, y]) => [x!, y!] as const), 0.05), { smooth: true, weight: 1.4 }));
  else if (!long) for (const [k, s] of [[0, 1], [1, -1]] as const) limb('leg', trouser, side(hip, s * 0.19 * wide, 0.02), pose.legs[k]!, 0.72 * tall, 0.72 * tall, thin * 1.2 * Math.sqrt(wide), o.accent);
  if (o.outfit === 'shorts' && !long) for (const [k, s] of [[0, 1], [1, -1]] as const) {
    const top = side(hip, s * 0.19 * wide, 0.04, 0.03);
    pieces.push(tube('shorts', o.second, [top, toward(top, pose.legs[k]![0], 0.44 * tall)], thin * 1.75 * Math.sqrt(wide), thin * 1.75 * Math.sqrt(wide), { weight: 1.3 }));
  }
  // The body
  if (bones) pieces.push(tube('spine', 'white', [side(hip, 0, 0), side(neck, 0, 0.1)], 0.06, 0.06, { weight: 1.4 }), ...[0.3, 0.52, 0.74, 0.96].map((y, i) => tube('rib', 'white', [side(hip, -0.36 + Math.abs(i - 2) * 0.05, y, 0.1), side(hip, 0, y + 0.1, 0.16), side(hip, 0.36 - Math.abs(i - 2) * 0.05, y, 0.1)], 0.05, 0.05, { weight: 1.5 })), ball('hips', 'white', side(hip, 0, 0.04), [0.62, 0.26, 0.24], 0, { weight: 1.3 }));
  else if (long) pieces.push(panel('robe', top, [side(neck, -0.36 * wide, 0), side(neck, 0.36 * wide, 0), side(hip, 0.36 * wide, 0.3), side(hip, 0.92 * wide, -1.42 * tall), side(hip, 0, -1.5 * tall), side(hip, -0.92 * wide, -1.42 * tall), side(hip, -0.36 * wide, 0.3)], { weight: 1.1 }), panel('belt', o.accent, [side(hip, -0.37 * wide, 0.2, 0.08), side(hip, -0.37 * wide, 0.36, 0.08), side(hip, 0.37 * wide, 0.36, 0.08), side(hip, 0.37 * wide, 0.2, 0.08)], { weight: 1.6 }));
  else pieces.push(panel('body', top, [side(neck, -0.42 * wide, -0.02), side(neck, 0.42 * wide, -0.02), side(neck, 0.44 * wide, -0.34), side(hip, 0.34 * wide, -0.02), side(hip, -0.34 * wide, -0.02), side(neck, -0.44 * wide, -0.34)], { weight: 1.2 }));
  if (wide > 1.45 && !bones) pieces.push(ball('round belly', top, side(hip, 0, 0.42, 0.12), [0.94 * wide, 1.05, 0.7], lean, { weight: 1.2 }));
  if (o.outfit === 'dress' || o.outfit === 'skirt') pieces.push(panel('skirt', o.outfit === 'skirt' ? o.second : top, [side(hip, -0.32 * wide, 0.3, 0.05), side(hip, 0.32 * wide, 0.3, 0.05), side(hip, 0.8 * wide, -0.62, 0.05), side(hip, 0, -0.7, 0.05), side(hip, -0.8 * wide, -0.62, 0.05)], { weight: 1.2 }));
  if (o.outfit === 'tutu') pieces.push(ball('tutu', o.accent, side(hip, 0, 0.06, 0.05), [2.1 * wide, 0.44, 0.9], lean, { weight: 1.2 }));
  if (o.outfit === 'suit') pieces.push(panel('shirt', 'white', [side(neck, -0.14, -0.02, 0.08), side(neck, 0.14, -0.02, 0.08), side(neck, 0, -0.62, 0.08)], { weight: 1.7 }), panel('tie', o.accent, [side(neck, -0.04, -0.06, 0.14), side(neck, 0.04, -0.06, 0.14), side(neck, 0.07, -0.42, 0.14), side(neck, 0, -0.56, 0.14), side(neck, -0.07, -0.42, 0.14)], { weight: 2.4 }));
  if (o.outfit === 'apron') pieces.push(panel('apron', o.accent, [side(neck, -0.2, -0.2, 0.1), side(neck, 0.2, -0.2, 0.1), side(hip, 0.4, 0.3, 0.1), side(hip, 0.42, -0.45, 0.1), side(hip, -0.42, -0.45, 0.1), side(hip, -0.4, 0.3, 0.1)], { weight: 1.4 }));
  if (o.outfit === 'armor') pieces.push(panel('chest plate', o.accent, [side(neck, -0.3, -0.1, 0.1), side(neck, 0.3, -0.1, 0.1), side(neck, 0.26, -0.7, 0.1), side(neck, 0, -0.86, 0.1), side(neck, -0.26, -0.7, 0.1)], { weight: 1.4 }), ball('shoulders', 'silver', side(neck, 0.5 * wide, -0.08, 0.05), [0.42, 0.34, 0.36], 0, { weight: 1.4 }), ball('shoulders', 'silver', side(neck, -0.5 * wide, -0.08, 0.05), [0.42, 0.34, 0.36], 0, { weight: 1.4 }));
  if (o.outfit === 'cape') pieces.push(star('emblem', 'gold', side(neck, 0, -0.42, 0.1), 0.24));
  if (space) pieces.push(box('pack', shade(o.color, 0.7), side(neck, 0, -0.35, -0.3), [1.2, 1.1, 0.3], lean), box('controls', o.accent, side(neck, 0, -0.55, 0.12), [0.42, 0.28, 0.1], lean, { weight: 1.8 }));
  if (o.outfit === 'kimono') pieces.push(panel('collar', 'white', [side(neck, -0.2, 0, 0.1), side(neck, 0, -0.5, 0.1), side(neck, 0.2, 0, 0.1), side(neck, 0.08, 0, 0.1), side(neck, 0, -0.26, 0.1), side(neck, -0.08, 0, 0.1)], { weight: 2 }));
  const hands = ([[0, 1], [1, -1]] as const).map(([k, s]) => limb('arm', sleeve, side(neck, s * 0.42 * wide, -0.12, 0.08), pose.arms[k]!, 0.58 * tall, 0.56 * tall, thin * Math.sqrt(wide), bones ? 'white' : space ? o.accent : o.skin));
  // The head
  const face = o.look === 'zombie' ? 'lime' : bones || o.look === 'skull' || o.look === 'clown' || o.look === 'ghost' ? 'white' : o.skin;
  const hair = o.hair;
  if (!bones && !space) {
    if (o.haircut === 'long') pieces.push(panel('hair', hair, [side(headAt, -0.42, 0.24, -0.1), side(headAt, 0, 0.6, -0.1), side(headAt, 0.42, 0.24, -0.1), side(headAt, 0.52, -0.62, -0.1), side(headAt, 0.24, -0.74, -0.1), side(headAt, -0.24, -0.74, -0.1), side(headAt, -0.52, -0.62, -0.1)], { smooth: true, weight: 1.1 }));
    if (o.haircut === 'afro') pieces.push(ball('hair', hair, side(headAt, 0, 0.14, -0.1), [1.3, 1.24, 0.7]));
    if (o.haircut === 'curly') pieces.push(...[20, 55, 90, 125, 160].map((a) => ball('curl', hair, toward(headAt, a + lean, 0.42, -0.02), [0.4, 0.38, 0.3])));
    if (o.haircut === 'bun') pieces.push(ball('bun', hair, side(headAt, 0, 0.58, -0.05), [0.42, 0.38, 0.3], 0, { weight: 1.3 }));
    if (o.haircut === 'ponytail') pieces.push(tube('ponytail', hair, [side(headAt, 0.2, 0.36, -0.1), side(headAt, 0.66, 0.3, -0.1), side(headAt, 0.72, -0.4, -0.1)], 0.14, 0.08, { weight: 1.3 }));
  }
  pieces.push(ball('head', face, headAt, bones || o.look === 'skull' ? [0.78, 0.8, 0.6] : [0.76, 0.86, 0.66], lean, { weight: 1.4 }));
  if (space) pieces.push(ball('helmet', o.color, headAt, [1.16, 1.12, 0.6], lean, { weight: 1.1 }), ball('visor', o.accent === 'white' ? 'gold' : o.accent, side(headAt, 0.02, 0, 0.34), [0.8, 0.62, 0.2], lean, { weight: 1.7 }));
  else {
    if (!bones && !['bald', 'bigbeard'].includes(o.haircut) && o.look !== 'ghost' && o.look !== 'skull') pieces.push(panel('hair', o.look === 'clown' ? 'red' : hair, [side(headAt, -0.42, 0.08, 0.34), side(headAt, -0.4, 0.38, 0.3), side(headAt, 0, 0.55, 0.26), side(headAt, 0.4, 0.38, 0.3), side(headAt, 0.42, 0.08, 0.34), side(headAt, 0.26, 0.24, 0.36), side(headAt, -0.1, 0.27, 0.36)], { smooth: true, weight: 1.4 }));
    if (o.haircut === 'beard' || o.haircut === 'bigbeard') pieces.push(panel('beard', hair, [side(headAt, -0.36, -0.04, 0.36), side(headAt, -0.1, -0.14, 0.4), side(headAt, 0.1, -0.14, 0.4), side(headAt, 0.36, -0.04, 0.36), side(headAt, 0.3, o.haircut === 'beard' ? -0.4 : -0.72, 0.36), side(headAt, 0, o.haircut === 'beard' ? -0.56 : -1.1, 0.36), side(headAt, -0.3, o.haircut === 'beard' ? -0.4 : -0.72, 0.36)], { smooth: true, weight: 1.4 }));
    if (o.look === 'mask') pieces.push(panel('mask', o.accent, [side(headAt, -0.4, 0.14, 0.37), side(headAt, 0.4, 0.14, 0.37), side(headAt, 0.34, -0.14, 0.37), side(headAt, 0.05, -0.05, 0.39), side(headAt, -0.05, -0.05, 0.39), side(headAt, -0.34, -0.14, 0.37)], { weight: 1.7 }));
    const eye = o.look === 'zombie' ? 'red' : o.look === 'mask' ? 'white' : 'blue';
    const big = bones || o.look === 'skull' || o.look === 'ghost';
    const shut = o.look === 'asleep' || o.look === 'laugh';
    for (const s of [-1, 1]) {
      if (shut) pieces.push(tube('eye', 'blue', [side(headAt, s * 0.16 - 0.08, -0.03, 0.42), side(headAt, s * 0.16, o.look === 'laugh' ? 0.05 : -0.08, 0.43), side(headAt, s * 0.16 + 0.08, -0.03, 0.42)], 0.03, 0.03, { weight: 2.4 }));
      else if (o.look === 'love') pieces.push(panel('heart eye', 'red', [[0, -0.12], [-0.12, 0.02], [-0.07, 0.1], [0, 0.05], [0.07, 0.1], [0.12, 0.02]].map(([x, y]) => side(headAt, s * 0.17 + x!, y!, 0.43)), { smooth: true, weight: 2.6 }));
      else pieces.push(ball('eye', big ? 'black' : eye, side(headAt, s * 0.16, big ? 0.04 : -0.02, 0.42), big ? [0.22, 0.24, 0.08] : o.look === 'surprised' ? [0.17, 0.2, 0.06] : [0.13, 0.15, 0.06], 0, { weight: big ? 2 : 2.6 }));
      if (o.look === 'angry' || o.look === 'sad' || o.look === 'cry') pieces.push(tube('brow', hair, [side(headAt, s * 0.06, o.look === 'angry' ? 0.06 : 0.16, 0.43), side(headAt, s * 0.27, o.look === 'angry' ? 0.17 : 0.07, 0.42)], 0.035, 0.035, { weight: 2.4 }));
      if (o.look === 'cry') pieces.push(tube('tears', 'cyan', [side(headAt, s * 0.18, -0.12, 0.44), side(headAt, s * 0.21, -0.36, 0.42)], 0.05, 0.06, { weight: 2.2 }));
    }
    if (o.look === 'sad' || o.look === 'cry' || o.look === 'angry') pieces.push(tube('mouth', 'red', [side(headAt, -0.15, -0.29, 0.4), side(headAt, 0, -0.2, 0.42), side(headAt, 0.15, -0.29, 0.4)], 0.03, 0.03, { weight: 2.4 }));
    if (o.look === 'surprised') pieces.push(ball('mouth', 'red', side(headAt, 0, -0.24, 0.42), [0.15, 0.2, 0.06], 0, { weight: 2.4 }));
    if (o.look === 'laugh') pieces.push(panel('mouth', 'red', [side(headAt, -0.2, -0.12, 0.42), side(headAt, 0.2, -0.12, 0.42), side(headAt, 0.12, -0.29, 0.42), side(headAt, -0.12, -0.29, 0.42)], { weight: 2.2 }));
    if (o.look === 'smile' || o.look === 'clown' || o.look === 'love' || o.look === 'asleep') pieces.push(tube('mouth', 'red', [side(headAt, -0.17, -0.18, 0.4), side(headAt, 0, -0.27, 0.42), side(headAt, 0.17, -0.16, 0.4)], 0.03, 0.03, { weight: 2.4 }));
    if (o.look === 'clown') pieces.push(ball('nose', 'red', side(headAt, 0, -0.06, 0.46), [0.2, 0.2, 0.14], 0, { weight: 2.4 }));
    if (big) pieces.push(tube('teeth', 'black', [side(headAt, -0.16, -0.24, 0.38), side(headAt, 0.16, -0.24, 0.38)], 0.03, 0.03, { weight: 2.4 }));
  }
  const lows: Record<string, number> = { sit: 0.75 * tall, ride: 0.9 * tall, yoga: 0.3, kneel: 0.86 * tall, lie: 0.34, fly: 0.4 };
  const low = lift - (lows[o.pose] ?? 1.48 * tall);
  return { pieces, head: { at: side(headAt, 0, 0.02), size: space ? 1.15 : 0.85 }, back: [0, lift, 0], hand: hands[0]!, ground: low };
}

export const faceDefaults = {
  shape: [2.8, 2.8], // width and height
  ears: 'none', // cat, bear, bunny, dog, mouse, pig, horse, fox, elephant
  eyes: 'dot', // big, happy, sleepy, wink, heart, star, angry, cross, wide, sun
  mouth: 'smile', // grin, sad, open, flat, tongue, cat, beak, kiss, teeth, zigzag, none
  nose: 'none', // dot, pig, long, triangle, muzzle, trunk
  extra: 'none', // tears, blush, whiskers, mane, patches, stripes, horns, glasses, mustache, halo, teardrop, antlers, sweat, hearts, fire
  color: 'yellow',
  second: '', // ears, patches, muzzle
  accent: 'black', // eyes, nose
};
export type Face = typeof faceDefaults;

export function face(o: Face): Model {
  const [w, h] = o.shape as [number, number];
  const second = o.second || shade(o.color, 0.8);
  const pieces: Piece[] = [];
  const pair = { mirror: 'x' as const };
  if (o.extra === 'mane') pieces.push(ball('mane', second, [0, h * 0.56, -0.2], [w * 0.34, h * 0.44, 0.3], 0, { copies: { count: 14, center: [0, 0, -0.2], angle: 360 } }));
  switch (o.ears) {
    case 'cat': case 'fox': pieces.push(panel('ears', o.color, flat([[w * 0.14, h * 0.42], [w * 0.42, h * (o.ears === 'fox' ? 0.92 : 0.8)], [w * 0.5, h * 0.16]], -0.05), pair), panel('inner ears', second, flat([[w * 0.24, h * 0.44], [w * 0.39, h * 0.68], [w * 0.43, h * 0.3]], 0.02), { ...pair, weight: 1.2 })); break;
    case 'bear': case 'mouse': { const r = o.ears === 'mouse' ? 0.62 : 0.4; pieces.push(ball('ears', o.color, [w * (0.3 + r * 0.22), h * (0.3 + r * 0.22), -0.05], [w * r, h * r, 0.4], 0, pair), ball('inner ears', second, [w * (0.3 + r * 0.22), h * (0.3 + r * 0.22), 0.12], [w * r * 0.56, h * r * 0.56, 0.2], 0, { ...pair, weight: 1.2 })); break; }
    case 'bunny': pieces.push(ball('ears', o.color, [w * 0.2, h * 0.84, -0.05], [w * 0.24, h * 0.92, 0.3], -8, pair), ball('inner ears', second, [w * 0.2, h * 0.84, 0.1], [w * 0.11, h * 0.62, 0.2], -8, { ...pair, weight: 1.3 })); break;
    case 'dog': pieces.push(panel('ears', second, flat([[w * 0.28, h * 0.44], [w * 0.5, h * 0.4], [w * 0.66, h * 0.02], [w * 0.6, -h * 0.3], [w * 0.44, -h * 0.16], [w * 0.4, h * 0.16]], 0.3), { ...pair, smooth: true, weight: 1.2 })); break;
    case 'pig': pieces.push(panel('ears', second, flat([[w * 0.14, h * 0.46], [w * 0.46, h * 0.66], [w * 0.5, h * 0.3], [w * 0.36, h * 0.24]], 0.1), { ...pair, weight: 1.2 })); break;
    case 'horse': pieces.push(panel('ears', o.color, flat([[w * 0.18, h * 0.4], [w * 0.3, h * 0.72], [w * 0.44, h * 0.36]], 0), { ...pair, weight: 1.2 })); break;
    case 'elephant': pieces.push(panel('ears', second, flat([[w * 0.38, h * 0.36], [w * 0.7, h * 0.54], [w * 1.0, h * 0.28], [w * 0.98, -h * 0.16], [w * 0.7, -h * 0.4], [w * 0.44, -h * 0.2]], -0.1), { ...pair, smooth: true })); break;
  }
  if (o.extra === 'horns') pieces.push(tube('horns', 'red', [[w * 0.24, h * 0.42], [w * 0.4, h * 0.6], [w * 0.34, h * 0.8]], w * 0.07, 0.03, { ...pair, weight: 1.5 }));
  if (o.extra === 'antlers') pieces.push(tube('antlers', 'tan', [[w * 0.16, h * 0.44], [w * 0.3, h * 0.72], [w * 0.24, h * 1.02]], w * 0.04, 0.05, { ...pair, weight: 1.5 }), tube('tines', 'tan', [[w * 0.27, h * 0.66], [w * 0.5, h * 0.78], [w * 0.52, h * 0.98]], w * 0.035, 0.04, { ...pair, weight: 1.5 }));
  if (o.extra === 'fire') pieces.push(...[-0.3, 0, 0.3].map((k) => ball('fire', k ? 'orange' : 'red', [k * w, h * 0.56, -0.1], [w * 0.36, h * (0.6 - Math.abs(k) * 0.5), 0.3], 0, { move: { type: 'pulse', growth: 0.14 } })));
  pieces.push(ball('head', o.color, [0, 0], [w, h, Math.min(w, h) * 0.5]));
  const z = Math.min(w, h) * 0.27;
  if (o.extra === 'patches') pieces.push(ball('patches', second, [w * 0.2, h * 0.1, z - 0.08], [w * 0.26, h * 0.32, 0.12], -24, { ...pair, weight: 1.3 }));
  if (o.extra === 'stripes') pieces.push(...[[0, 0.38], [0.14, 0.34], [-0.14, 0.34]].map(([x, y]) => panel('stripe', second, flat([[x! * w - 0.08, y! * h + 0.12], [x! * w + 0.08, y! * h + 0.12], [x! * w * 0.8, y! * h - 0.36]], z), { weight: 1.6 })), panel('side stripes', second, flat([[w * 0.46, h * 0.1], [w * 0.24, h * 0.0], [w * 0.47, -h * 0.02]], z), { ...pair, weight: 1.6 }));
  if (o.nose === 'muzzle') pieces.push(ball('muzzle', second, [0, -h * 0.17, z + 0.02], [w * 0.46, h * 0.36, 0.3], 0, { weight: 1.2 }));
  const [ex, ey] = [w * 0.2, h * 0.1];
  const both = (piece: Piece) => pieces.push(piece);
  switch (o.eyes) {
    case 'big': case 'wide': both(ball('eyes', 'white', [ex, ey, z], [w * 0.26, h * 0.28, 0.12], 0, { ...pair, weight: 1.6 })), both(ball('pupils', o.accent === 'white' ? 'black' : o.accent, [ex, ey, z + 0.1], [w * (o.eyes === 'wide' ? 0.08 : 0.14), h * (o.eyes === 'wide' ? 0.09 : 0.17), 0.08], 0, { ...pair, weight: 2 })); break;
    case 'happy': both(tube('eyes', o.accent, [[ex - w * 0.09, ey - 0.02, z + 0.06], [ex, ey + h * 0.09, z + 0.06], [ex + w * 0.09, ey - 0.02, z + 0.06]], 0.08, 0.08, { ...pair, weight: 1.9 })); break;
    case 'sleepy': both(tube('eyes', o.accent, [[ex - w * 0.09, ey + 0.02, z + 0.06], [ex, ey - h * 0.05, z + 0.06], [ex + w * 0.09, ey + 0.02, z + 0.06]], 0.08, 0.08, { ...pair, weight: 1.9 })); break;
    case 'wink': both(ball('eye', o.accent, [-ex, ey, z], [w * 0.13, h * 0.18, 0.1], 0, { weight: 2 })), both(tube('wink', o.accent, [[ex - w * 0.09, ey, z + 0.06], [ex, ey + h * 0.05, z + 0.06], [ex + w * 0.1, ey, z + 0.06]], 0.08, 0.08, { weight: 1.9 })); break;
    case 'heart': both(panel('heart eyes', 'red', flat([[ex, ey - h * 0.13], [ex - w * 0.13, ey + h * 0.03], [ex - w * 0.09, ey + h * 0.12], [ex, ey + h * 0.06], [ex + w * 0.09, ey + h * 0.12], [ex + w * 0.13, ey + h * 0.03]], z + 0.08), { ...pair, weight: 1.8 })); break;
    case 'star': both({ ...star('star eyes', 'red', [ex, ey, z + 0.08], w * 0.15), mirror: 'x' } as Piece); break;
    case 'angry': both(ball('eyes', o.accent, [ex, ey - h * 0.02, z], [w * 0.13, h * 0.13, 0.1], 0, { ...pair, weight: 2 })), both(tube('brows', o.accent, [[ex - w * 0.12, ey + h * 0.06, z + 0.08], [ex + w * 0.13, ey + h * 0.17, z + 0.08]], 0.08, 0.08, { ...pair, weight: 1.9 })); break;
    case 'cross': for (const a of [45, 135]) both(tube('crossed eyes', o.accent, [toward([ex, ey], a, w * 0.1, z + 0.08), toward([ex, ey], a + 180, w * 0.1, z + 0.08)], 0.07, 0.07, { ...pair, weight: 1.9 })); break;
    case 'sun': both(ball('sunglasses', 'blue', [ex * 1.05, ey, z + 0.06], [w * 0.34, h * 0.24, 0.1], 0, { ...pair, weight: 1.8 })), both(tube('bridge', 'blue', [[-w * 0.46, ey + h * 0.08, z + 0.04], [w * 0.46, ey + h * 0.08, z + 0.04]], 0.05, 0.05, { weight: 1.8 })); break;
    default: both(ball('eyes', o.accent, [ex, ey, z], [w * 0.13, h * 0.17, 0.1], 0, { ...pair, weight: 2 }));
  }
  const my = o.nose === 'muzzle' ? -h * 0.24 : -h * 0.2;
  const zz = o.nose === 'muzzle' ? z + 0.18 : z + 0.05;
  const lips = (points: readonly (readonly [number, number])[], color = 'red', r = 0.08) => pieces.push(tube('mouth', color, points.map(([x, y]): Point => [x * w, my + y * h, zz]), r, r, { weight: 1.9 }));
  switch (o.mouth) {
    case 'smile': lips([[-0.23, 0.03], [-0.13, -0.07], [0, -0.1], [0.13, -0.07], [0.23, 0.03]]); break;
    case 'sad': lips([[-0.19, -0.13], [-0.1, -0.05], [0, -0.02], [0.1, -0.05], [0.19, -0.13]]); break;
    case 'flat': lips([[-0.18, -0.04], [0.18, -0.04]]); break;
    case 'zigzag': lips([[-0.22, -0.02], [-0.13, -0.09], [-0.04, -0.02], [0.05, -0.09], [0.14, -0.02], [0.22, -0.09]]); break;
    case 'cat': lips([[-0.13, -0.05], [-0.06, -0.1], [0, -0.03], [0.06, -0.1], [0.13, -0.05]], o.accent, 0.06); break;
    case 'open': pieces.push(ball('mouth', 'red', [0, my - h * 0.05, zz], [w * 0.2, h * 0.24, 0.1], 0, { weight: 1.7 })); break;
    case 'kiss': pieces.push(ball('mouth', 'red', [0, my - h * 0.03, zz], [w * 0.12, h * 0.13, 0.1], 0, { weight: 2 })); break;
    case 'beak': pieces.push(cone('beak', 'orange', [0, my + h * 0.1, zz - 0.05], [0, my - h * 0.1, zz + 0.35], w * 0.1, { weight: 1.8 })); break;
    case 'grin': case 'teeth': case 'tongue':
      pieces.push(panel('mouth', o.mouth === 'teeth' ? 'white' : 'red', flat([[-w * 0.27, my + h * 0.04], [w * 0.27, my + h * 0.04], [w * 0.2, my - h * 0.1], [0, my - h * 0.16], [-w * 0.2, my - h * 0.1]], zz), { weight: 1.7 }));
      if (o.mouth === 'grin') pieces.push(panel('teeth', 'white', flat([[-w * 0.25, my + h * 0.035], [w * 0.25, my + h * 0.035], [w * 0.23, my - h * 0.03], [-w * 0.23, my - h * 0.03]], zz + 0.06), { weight: 1.9 }));
      if (o.mouth === 'tongue') pieces.push(ball('tongue', 'pink', [0, my - h * 0.17, zz + 0.05], [w * 0.2, h * 0.2, 0.1], 0, { weight: 1.9 }));
  }
  switch (o.nose) {
    case 'dot': case 'muzzle': pieces.push(ball('nose', o.accent, [0, o.nose === 'muzzle' ? -h * 0.08 : -h * 0.05, z + 0.24], [w * 0.13, h * 0.1, 0.12], 0, { weight: 2 })); break;
    case 'triangle': pieces.push(panel('nose', o.accent, flat([[-w * 0.06, -h * 0.03], [w * 0.06, -h * 0.03], [0, -h * 0.1]], z + 0.12), { weight: 2.4 })); break;
    case 'pig': pieces.push(ball('snout', second, [0, -h * 0.08, z + 0.1], [w * 0.36, h * 0.26, 0.3], 0, { weight: 1.5 }), ball('nostrils', o.accent, [w * 0.07, -h * 0.08, z + 0.28], [w * 0.07, h * 0.1, 0.08], 0, { ...pair, weight: 2.4 })); break;
    case 'long': pieces.push(cone('nose', 'orange', [0, -h * 0.02, z], [w * 0.42, -h * 0.08, z + 0.3], w * 0.07, { weight: 1.9 })); break;
    case 'trunk': pieces.push(tube('trunk', o.color, [[0, -h * 0.02, z], [0, -h * 0.4, z + 0.2], [w * 0.06, -h * 0.76, z + 0.1], [w * 0.24, -h * 0.84, z + 0.1]], w * 0.13, w * 0.07, { weight: 1.4 })); break;
  }
  switch (o.extra) {
    case 'tears': pieces.push(panel('tears', 'cyan', flat([[ex - w * 0.05, ey - h * 0.09], [ex + w * 0.05, ey - h * 0.09], [ex + w * 0.08, -h * 0.4], [ex - w * 0.04, -h * 0.42]], z + 0.02), { ...pair, weight: 1.6 })); break;
    case 'teardrop': pieces.push(ball('tear', 'cyan', [ex, ey - h * 0.24, z + 0.06], [w * 0.1, h * 0.2, 0.1], 0, { weight: 2 })); break;
    case 'sweat': pieces.push(ball('sweat', 'cyan', [w * 0.4, h * 0.36, z * 0.6], [w * 0.12, h * 0.24, 0.1], -10, { weight: 1.8 })); break;
    case 'blush': pieces.push(ball('cheeks', 'pink', [w * 0.32, -h * 0.08, z - 0.06], [w * 0.17, h * 0.11, 0.1], 0, { ...pair, weight: 1.6 })); break;
    case 'whiskers': pieces.push(tube('whiskers', 'white', [[w * 0.2, -h * 0.12, z + 0.1], [w * 0.66, -h * 0.04, z]], 0, 0, { ...pair, copies: { count: 3, step: [0, -h * 0.07, 0] }, weight: 2 })); break;
    case 'glasses': pieces.push(ring('glasses', 'blue', [ex, ey, z + 0.12], w * 0.17, 0.07, { ...pair, weight: 1.8 }), tube('bridge', 'blue', [[-w * 0.04, ey, z + 0.12], [w * 0.04, ey, z + 0.12]], 0.04, 0.04, { weight: 2 })); break;
    case 'mustache': pieces.push(panel('mustache', o.accent, flat([[0, my + h * 0.08], [w * 0.16, my + h * 0.1], [w * 0.36, my + h * 0.04], [w * 0.3, my - h * 0.02], [w * 0.12, my - h * 0.0], [0, my + h * 0.03]], zz + 0.1), { ...pair, smooth: true, weight: 1.7 })); break;
    case 'halo': pieces.push(ring('halo', 'gold', [0, h * 0.68], w * 0.32, 0.12, { axis: [0, 1, 0.35], weight: 1.8 })); break;
    case 'hearts': for (const [x, y, s] of [[-0.56, 0.42, 0.2], [0.58, 0.32, 0.24], [0.44, 0.66, 0.16]] as const) pieces.push(panel('heart', 'red', flat([[x * w, (y - s * 0.6) * h], [(x - s * 0.55) * w, (y + s * 0.1) * h], [(x - s * 0.3) * w, (y + s * 0.5) * h], [x * w, (y + s * 0.2) * h], [(x + s * 0.3) * w, (y + s * 0.5) * h], [(x + s * 0.55) * w, (y + s * 0.1) * h]], 0.2), { smooth: true, weight: 1.6 })); break;
  }
  return { pieces, head: { at: [0, h * 0.48 - w * 0.42, 0], size: w, slim: 0.72 }, back: [0, h * 0.5, 0], hand: [w * 0.6, -h * 0.3, 0], ground: -h * 0.5 };
}

export const flagDefaults = {
  stripes: 'across', // down, cross, plain, bend
  colors: 'red white blue',
  sign: 'none', // disc, star, stars, moon, sun, leaf, triangle, corner, plus, ring
  mark: 'white', // color of the sign
};
export type Flag = typeof flagDefaults;

export function flag(o: Flag): Model {
  const colors = o.colors.split(' ');
  if (!colors.every(isColor) || !isColor(o.mark)) throw new RecipeError('a flag needs colors');
  const [w, h] = [3.3, 2.1];
  const pieces: Piece[] = [];
  const area = (name: string, color: string, x0: number, y0: number, x1: number, y1: number, z = 0, weight = 1) => pieces.push(panel(name, hex(color), flat([[x0, y0], [x0, y1], [x1, y1], [x1, y0]], z), { weight }));
  const n = colors.length;
  if (o.stripes === 'down') colors.forEach((c, i) => area('stripe', c, (i * w) / n, 0, ((i + 1) * w) / n, h));
  else if (o.stripes === 'across') colors.forEach((c, i) => area('stripe', c, 0, h - ((i + 1) * h) / n, w, h - (i * h) / n));
  else {
    area('cloth', colors[0]!, 0, 0, w, h);
    if (o.stripes === 'cross') colors.slice(1, 3).forEach((c, i) => {
      const t = (i ? 0.1 : 0.2) * (n > 2 ? 1 : 0.8);
      area('cross', c, w * 0.36 - t, 0, w * 0.36 + t, h, 0.08 + i * 0.08, 1.2), area('cross', c, 0, h / 2 - t, w, h / 2 + t, 0.08 + i * 0.08, 1.2);
    });
    if (o.stripes === 'bend' && colors[1]) pieces.push(panel('bend', colors[1], flat([[0, h * 0.0], [0, h * 0.24], [w * 0.88, h], [w, h], [w, h * 0.78], [w * 0.13, 0]], 0.08), { weight: 1.2 }));
  }
  const m = o.mark;
  const at: Point = [w / 2, h / 2, 0.16];
  switch (o.sign) {
    case 'disc': pieces.push(ball('disc', m, at, [h * 0.58, h * 0.58, 0.08], 0, { weight: 1.3 })); break;
    case 'star': pieces.push(star('star', m, at, h * 0.34)); break;
    case 'stars': for (const [x, y, r] of [[0.2, 0.66, 0.24], [0.4, 0.86, 0.1], [0.47, 0.7, 0.1], [0.47, 0.5, 0.1], [0.4, 0.34, 0.1]] as const) pieces.push(star('star', m, [x * w, y * h, 0.16], r * h)); break;
    case 'moon': pieces.push(ring('moon', m, [w * 0.42, h / 2, 0.16], h * 0.22, 0.17, { arc: [48, 312], weight: 1.6 }), star('star', m, [w * 0.6, h / 2, 0.16], h * 0.13)); break;
    case 'sun': pieces.push(ball('sun', m, at, [h * 0.36, h * 0.36, 0.08], 0, { weight: 1.4 }), panel('rays', m, [[at[0] - 0.09, at[1] + h * 0.22, 0.16], [at[0], at[1] + h * 0.38, 0.16], [at[0] + 0.09, at[1] + h * 0.22, 0.16]], { copies: { count: 10, center: [at[0], at[1], 0.16], angle: 360 }, weight: 1.6 })); break;
    case 'leaf': pieces.push(panel('leaf', m, flat([[0, -0.4], [0.05, -0.14], [0.4, -0.2], [0.3, -0.02], [0.44, 0.1], [0.2, 0.12], [0.2, 0.3], [0, 0.46], [-0.2, 0.3], [-0.2, 0.12], [-0.44, 0.1], [-0.3, -0.02], [-0.4, -0.2], [-0.05, -0.14]].map(([x, y]) => [w / 2 + x! * h * 0.8, h / 2 + y! * h * 0.8] as const), 0.16), { weight: 1.5 })); break;
    case 'triangle': pieces.push(panel('triangle', m, flat([[0, 0], [w * 0.42, h / 2], [0, h]], 0.1), { weight: 1.2 })); break;
    case 'corner': area('corner', m, 0, h * 0.46, w * 0.42, h, 0.1, 1.2), pieces.push(ball('stars', 'white', [w * 0.07, h * 0.56, 0.2], [0.15, 0.15, 0.06], 0, { copies: { count: 5, step: [w * 0.07, 0, 0] }, weight: 2.2 }), ball('stars', 'white', [w * 0.07, h * 0.73, 0.2], [0.15, 0.15, 0.06], 0, { copies: { count: 5, step: [w * 0.07, 0, 0] }, weight: 2.2 }), ball('stars', 'white', [w * 0.07, h * 0.9, 0.2], [0.15, 0.15, 0.06], 0, { copies: { count: 5, step: [w * 0.07, 0, 0] }, weight: 2.2 })); break;
    case 'plus': area('plus', m, at[0] - 0.2, h * 0.2, at[0] + 0.2, h * 0.8, 0.12, 1.4), area('plus', m, at[0] - h * 0.3, h / 2 - 0.2, at[0] + h * 0.3, h / 2 + 0.2, 0.18, 1.4); break;
    case 'ring': pieces.push(ball('stars', m, [w / 2, h / 2 + h * 0.3, 0.16], [0.2, 0.2, 0.08], 0, { copies: { count: 12, center: [w / 2, h / 2, 0.16], angle: 360 }, weight: 1.9 })); break;
  }
  pieces.push(tube('pole', 'silver', [[-0.1, -1.7], [-0.1, h + 0.2]], 0.07, 0.07, { weight: 1.1 }), ball('knob', 'gold', [-0.1, h + 0.3], [0.26, 0.26, 0.2], 0, { weight: 1.6 }));
  return { pieces, head: { at: [-0.1, h, 0], size: 0.6 }, back: [w / 2, h, 0], hand: [w, h / 2, 0], ground: -1.7 };
}
