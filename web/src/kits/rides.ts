// Things to stand or sit on, and to sit in, as sketches. The rider's place is the middle of the top.
/** Where a rider sits, if it isn't the middle of the top, and how large the rider is compared with the ride. */
export const SEATS: Readonly<Record<string, readonly [x: number, y: number, size: number]>> = {
  swing: [0, 0.02, 0.62],
  'magic carpet': [0, 0.22, 0.66],
  moon: [0.35, -1.12, 0.62],
  'hot air balloon': [0, 0.1, 0.36],
  bathtub: [0, 0.62, 0.8],
};

export const RIDES: Readonly<Record<string, string>> = {
  skateboard: 'panel deck magenta: -2.1,.34 -1.7,.06 1.7,.06 2.1,.34 2.02,.42 1.66,.2 -1.66,.2 -2.02,.42;ring wheel cyan .16: -1.2,-.2,.2 .2;ring wheel cyan .16: 1.2,-.2,.2 .2;ball hub white: -1.2,-.2,.25 .16,.16;ball hub white: 1.2,-.2,.25 .16,.16',
  surfboard: 'panel board cyan smooth: -2.3,.14 -1.4,0 .8,-.02 2.1,.3 2.4,.5 1.9,.42 .6,.2 -1.4,.18;tube stripe white 0: -2,.12,.1 .7,.1,.1;tube wave blue 0 slide .15,0: -2.9,-.34 -2.1,-.2 -1.3,-.36 -.5,-.2 .3,-.36 1.1,-.2 1.9,-.34 2.7,-.2;tube wave sky 0 slide -.15,0: -2.7,-.62 -1.9,-.48 -1.1,-.64 -.3,-.48 .5,-.64 1.3,-.48 2.1,-.62',
  skis: 'tube ski red .06 z .2: -2.1,0 1.5,0 2.1,.34;tube ski orange .06 z -.2: -1.8,.16 1.8,.16 2.4,.5;tube snow white 0: -2.6,-.2 2.6,-.2;tube snow silver 0: -2.2,-.4 2.2,-.4',
  snowboard: 'tube board lime .09: -2,.36 -1.6,.06 0,0 1.6,.06 2,.36;tube snow white 0: -2.6,-.24 2.6,-.24;tube snow silver 0: -2.2,-.44 2.2,-.44',
  sled: 'tube runner gold .06: -1.8,-.4 1.3,-.4 1.9,-.1 1.7,.3;box seat red: -.2,.1 3,.16,.7;tube post gold .05: -1.2,-.4 -1.2,.04;tube post gold .05: .8,-.4 .8,.04;tube snow white 0: -2.4,-.56 2.4,-.56',
  cloud: 'ball puff white: -1.2,-.1 1.7,1,.8;ball puff white: 1.2,-.1 1.7,1,.8;ball puff white: 0,.05 2,1.3,1;ball puff silver: -.5,-.4 1.9,.7,.8;ball puff silver: .7,-.4 1.8,.7,.8',
  moon: 'panel moon gold smooth: -1.7,.5 -1.5,-.7 -.7,-1.6 .4,-1.8 1.4,-1.3 1.9,-.4 1.2,-.9 .3,-1.1 -.6,-.8 -1.2,-.1;ball star white: 1.3,.9 .2,.2;ball star white: -2.1,1.2 .2,.2;ball star white: 2.2,.4 .16,.16',
  swing: 'tube ropes tan 0 x2+2,0: -1,0 -1,4;box seat red: 0,-.06 2.4,.16,.5;tube branch brown .14: -2,4.05 2,4.05',
  rocket: 'tube rocket white .42: -1.7,-.3 1.3,-.3;cone nose red .42: 1.3,-.3 2.2,-.3;panel fin red: -1.2,.05 -2.1,.75 -1.7,.05;panel fin red: -1.2,-.65 -2.1,-1.35 -1.7,-.65;ball window cyan: .6,-.3,.4 .4,.4,.1;ball fire orange pulse .15: -2.2,-.3 1.1,.6;ball fire yellow pulse .15: -2.05,-.3,.2 .6,.34',
  ball: 'ball ball red: 0,-1 2,2,1.6;ball stripe yellow: 0,-1,.1 .7,2.02,1.62;ball stripe cyan: 0,-1,.14 2.02,.36,1.64',
  'magic carpet': 'panel carpet purple smooth swing 3: -2.4,-.3 -1.6,-.12 -.8,-.36 0,-.52 .8,-.3 1.6,-.2 2.3,-.44 2,.1 1.6,.42 .8,.5 0,.26 -.8,.42 -1.6,.56 -2.1,.3;tube border gold 0 swing 3: -2.3,-.2 -1.6,-.02 -.8,-.26 0,-.42 .8,-.2 1.6,-.1 2.2,-.34;tube border gold 0 swing 3: -2,.24 -1.6,.46 -.8,.32 0,.16 .8,.4 1.6,.32 1.9,.06;panel pattern gold *1.3 swing 3: -.5,-.02 0,.1 .5,.06 0,-.26;panel pattern orange *1.3 mirror swing 3: 1.1,.1 1.4,.22 1.7,.08 1.4,-.02;tube tassel gold .04 x4+.09,.17 swing 3: -2.3,-.24 -2.62,-.3;tube tassel gold .04 x4+-.08,.15 swing 3: 2.26,-.36 2.6,-.44',
  broom: 'tube stick brown .06: -1.5,-.1 2.4,.3;panel bristles gold: -1.4,.1 -2.7,.34 -2.9,-.2 -2.7,-.7 -1.4,-.28;tube band red .1: -1.45,.1 -1.42,-.3',
  'lawn mower': 'panel body red: -1.3,-.3 -1.4,.4 .9,.4 1.6,.1 1.6,-.3;ring wheel silver .2: -.95,-.45,.2 .45;ring wheel silver .16: 1.1,-.6,.2 .3;tube wheel stick white .05: .5,.4 .2,1.2;box seat black: -.8,.5 .8,.2,.4',
  wave: 'panel wave blue smooth: -2.4,-1.2 -2.2,-.5 -1.2,-.2 .2,-.1 1.2,.5 2.2,.6 2.6,.1 2.2,.2 1.9,-.3 2.3,-.9 2.4,-1.2;tube foam white .08: 1.1,.52,.1 2,.66,.1 2.7,.2,.1 2.4,.05,.1;tube line cyan 0: -2.2,-.8,.1 -.6,-.5,.1 1,-.6,.1',
  iceberg: 'panel ice cyan: -2,-.4 -1.4,.0 1.2,.05 1.9,-.4;panel deep blue: -1.9,-.5 -1.2,-1.4 .1,-1.8 1.3,-1.2 1.8,-.5;tube sea sky 0: -2.8,-.45 2.8,-.45',
  // to sit in
  'hot air balloon': 'panel balloon red smooth: 0,5 -1.05,4.7 -1.75,3.8 -1.6,2.9 -.72,1.95 .72,1.95 1.6,2.9 1.75,3.8 1.05,4.7;panel stripe yellow smooth z .1: 0,4.98 -.42,4.4 -.52,3.6 -.26,1.97 .26,1.97 .52,3.6 .42,4.4;panel stripe orange smooth mirror z .1: 1.1,4.6 1.05,3.7 .62,2.05 .95,2.3 1.55,2.95 1.6,3.9;tube ropes white 0 mirror: .72,1.95 .98,.14;panel basket tan *1.4: -1.05,.12 -.86,-.95 .86,-.95 1.05,.12;tube rim white .07 *1.5: -1.1,.14,.1 1.1,.14,.1',
  bathtub: 'panel tub white: -2,.3 -1.7,-.8 -1.3,-1 1.3,-1 1.7,-.8 2,.3;tube rim silver .1: -2.1,.34 2.1,.34;ball foot gold: -1.2,-1.12 .36,.3;ball foot gold: 1.2,-1.12 .36,.3;ball bubble cyan x5+.7,0: -1.4,.5,.3 .5,.46;tube tap silver .07: 1.7,.4 1.7,1 1.3,1 1.3,.8',
  teacup: 'panel cup sky smooth: -1.4,.3 -1.3,-.6 -.7,-1.2 .7,-1.2 1.3,-.6 1.4,.3;tube rim white .08: -1.45,.32,.1 1.45,.32,.1;ring handle sky .2 arc -100 100: 1.35,-.35 .5;ball saucer white: 0,-1.3 3.4,.26,1;ball dot white x3+.8,0: -.8,-.4,.3 .3,.3',
  boat: 'panel hull red: -2.3,.3 -1.6,-.7 1.5,-.7 2.4,.4;tube rim white .07: -2.35,.32,.1 2.45,.42,.1;tube wave cyan 0 slide .15,0: -2.8,-.7 -2,-.55 -1.2,-.72 -.4,-.55 .4,-.72 1.2,-.55 2,-.72 2.8,-.55;tube wave blue 0 slide -.15,0: -2.5,-.98 -1.7,-.84 -.9,-1 -.1,-.84 .7,-1 1.5,-.84 2.3,-.98',
  'shopping cart': 'panel cart silver: -1.5,.5 -1.1,-.6 1.2,-.6 1.5,.5;tube grid cyan 0 x4+.6,0: -1,.46,.1 -.8,-.56,.1;tube grid cyan 0: -1.3,0,.1 1.36,0,.1;tube handle red .07: 1.5,.5 2.1,.8;ring wheel white .1: -.8,-1,.1 .2;ring wheel white .1: .9,-1,.1 .2;tube leg silver .05: -1,-.6 -.8,-1;tube leg silver .05: 1.1,-.6 .9,-1',
  box: 'panel box tan: -1.5,.2 -1.4,-1.2 1.4,-1.2 1.5,.2;panel flap amber: -1.5,.2 -2.2,.5 -2,.66 -1.4,.4;panel flap amber: 1.5,.2 2.2,.5 2,.66 1.4,.4;tube tape cream .06: 0,.18,.1 0,-1.2,.1',
  bucket: 'panel bucket cyan: -1.2,.2 -.9,-1.3 .9,-1.3 1.2,.2;tube rim white .08: -1.26,.22,.1 1.26,.22,.1;tube handle silver 0: -1.2,.2 -.9,1 0,1.4 .9,1 1.2,.2',
};
