import type { Speaker } from '../../../content/clips';
/** Hand registered drawing coordinates in each original cel. */
type Eye = [x: number, y: number, width: number, height: number, angle: number];
export interface Actor {
  id: string;
  skin: string;
  mouth: [x: number, y: number, angle: number, scale: number];
  eyes: [Eye, Eye];
}
export const actors: Record<'cafe' | 'metro' | 'classroom', Actor[]> = {
  cafe: [
    {
      id: 'waiter',
      skin: '#ffc787',
      mouth: [403, 312, -11, 0.75],
      eyes: [
        [363, 257, 17, 19, -13],
        [424, 242, 10, 17, -9],
      ],
    },
    {
      id: 'ming',
      skin: '#f7a853',
      mouth: [769, 277, -7, 0.89],
      eyes: [
        [726, 209, 10, 16, -16],
        [798, 207, 22, 18, 7],
      ],
    },
  ],
  metro: [
    {
      id: 'mark',
      skin: '#f0aa47',
      mouth: [392, 271, 14, 1.33],
      eyes: [
        [377, 185, 23, 15, -5],
        [450, 201, 13, 15, 18],
      ],
    },
    {
      id: 'li',
      skin: '#ffca72',
      mouth: [808, 395, 6, 1.06],
      eyes: [
        [776, 320, 14, 17, -7],
        [856, 325, 24, 18, 18],
      ],
    },
  ],
  classroom: [
    {
      id: 'mark',
      skin: '#edaf65',
      mouth: [383, 271, 9, 1.13],
      eyes: [
        [359, 197, 21, 17, -12],
        [427, 204, 13, 16, 3],
      ],
    },
    {
      id: 'teacher',
      skin: '#efb367',
      mouth: [817, 315, 0, 1.4],
      eyes: [
        [780, 240, 15, 11, -8],
        [852, 239, 17, 12, 9],
      ],
    },
  ],
};

/** Portrait coordinates stay in source pixels. Mirroring the whole rig lets a
 * returning character change sides without shifting their facial features. */
export interface Portrait extends Actor {
  height: number;
  width: number;
  facing: 1 | -1;
}
const portraits: Portrait[] = [
  {
    id: 'rover',
    height: 522,
    width: 480,
    facing: 1,
    skin: '#f0b885',
    mouth: [307, 277, -3, 0.75],
    eyes: [
      [265, 220, 20, 17, -6],
      [331, 221, 11, 18, 9],
    ],
  },
  {
    id: 'merchant',
    height: 522,
    width: 480,
    facing: -1,
    skin: '#54a686',
    mouth: [163, 286, -7, 1.4],
    eyes: [
      [127, 231, 12, 24, -2],
      [207, 228, 26, 27, 1],
    ],
  },
  {
    id: 'captain',
    height: 480,
    width: 480,
    facing: 1,
    skin: '#d78e53',
    mouth: [316, 261, -5, 1.05],
    eyes: [
      [276, 177, 16, 12, -6],
      [341, 182, 12, 12, 5],
    ],
  },
  {
    id: 'princess',
    height: 480,
    width: 480,
    facing: -1,
    skin: '#fba9b5',
    mouth: [154, 267, 3, 0.86],
    eyes: [
      [135, 205, 11, 21, 0],
      [210, 204, 24, 22, 7],
    ],
  },
  {
    id: 'willow',
    height: 510,
    width: 480,
    facing: 1,
    skin: '#fac78d',
    mouth: [326, 284, -9, 0.64],
    eyes: [
      [279, 234, 20, 21, -10],
      [344, 226, 10, 20, 2],
    ],
  },
  {
    id: 'scholar',
    height: 510,
    width: 480,
    facing: -1,
    skin: '#fbcf99',
    mouth: [147, 273, 8, 0.63],
    eyes: [
      [132, 214, 8, 16, 0],
      [192, 219, 17, 17, 7],
    ],
  },
  {
    id: 'gardener',
    height: 509,
    width: 480,
    facing: 1,
    skin: '#f5bf86',
    mouth: [324, 224, -3, 1.1],
    eyes: [
      [296, 159, 16, 13, -8],
      [349, 153, 9, 12, 3],
    ],
  },
  {
    id: 'child',
    height: 509,
    width: 480,
    facing: -1,
    skin: '#fdce9a',
    mouth: [167, 240, -4, 0.73],
    eyes: [
      [141, 181, 10, 19, 0],
      [203, 183, 19, 21, 7],
    ],
  },
  {
    id: 'signal',
    height: 522,
    width: 480,
    facing: 1,
    skin: '#d5a38f',
    mouth: [305, 261, 14, 0.94],
    eyes: [
      [279, 190, 25, 10, 14],
      [343, 216, 12, 10, 13],
    ],
  },
  {
    id: 'android',
    height: 522,
    width: 480,
    facing: -1,
    skin: '#38312f',
    mouth: [164, 259, -11, 1],
    eyes: [
      [132, 208, 9, 9, -18],
      [191, 180, 18, 10, -19],
    ],
  },
  {
    id: 'rival',
    height: 521,
    width: 480,
    facing: 1,
    skin: '#aa6949',
    mouth: [301, 246, 11, 1.3],
    eyes: [
      [283, 158, 20, 7, 8],
      [348, 176, 12, 8, 13],
    ],
  },
  {
    id: 'coder',
    height: 521,
    width: 480,
    facing: -1,
    skin: '#f3b180',
    mouth: [160, 263, -13, 0.9],
    eyes: [
      [123, 212, 9, 12, -14],
      [188, 188, 21, 12, -15],
    ],
  },
  {
    id: 'driver',
    height: 477,
    width: 520,
    facing: 1,
    skin: '#eca752',
    mouth: [304, 269, -6, 0.96],
    eyes: [
      [263, 196, 16, 21, -9],
      [324, 192, 11, 20, 0],
    ],
  },
  {
    id: 'li',
    height: 477,
    width: 440,
    facing: -1,
    skin: '#fac77c',
    mouth: [117, 285, -6, 0.82],
    eyes: [
      [100, 230, 9, 21, 0],
      [161, 231, 18, 22, 5],
    ],
  },
  {
    id: 'wang',
    height: 529,
    width: 484,
    facing: 1,
    skin: '#f6b96c',
    mouth: [294, 276, -6, 0.85],
    eyes: [
      [246, 220, 20, 22, -9],
      [319, 210, 13, 20, 1],
    ],
  },
  {
    id: 'boss',
    height: 529,
    width: 476,
    facing: -1,
    skin: '#f4b465',
    mouth: [160, 255, -4, 1],
    eyes: [
      [131, 190, 8, 16, -6],
      [191, 190, 15, 18, 2],
    ],
  },
  {
    id: 'ming',
    height: 509,
    width: 480,
    facing: 1,
    skin: '#fab771',
    mouth: [320, 281, -6, 0.9],
    eyes: [
      [277, 225, 18, 22, -10],
      [348, 214, 12, 21, 0],
    ],
  },
  {
    id: 'waiter',
    height: 509,
    width: 480,
    facing: -1,
    skin: '#fbbc7b',
    mouth: [154, 291, 5, 0.78],
    eyes: [
      [134, 225, 8, 21, 0],
      [200, 237, 17, 23, 8],
    ],
  },
  {
    id: 'hong',
    height: 469,
    width: 480,
    facing: 1,
    skin: '#fbce8f',
    mouth: [312, 284, -6, 0.75],
    eyes: [
      [259, 230, 19, 22, -9],
      [334, 217, 12, 22, 4],
    ],
  },
  {
    id: 'david',
    height: 469,
    width: 480,
    facing: -1,
    skin: '#e3a154',
    mouth: [179, 287, 2, 1],
    eyes: [
      [153, 217, 12, 22, 1],
      [228, 229, 18, 22, 9],
    ],
  },
  {
    id: 'mary',
    height: 482,
    width: 480,
    facing: 1,
    skin: '#fac181',
    mouth: [310, 269, -5, 0.78],
    eyes: [
      [262, 222, 18, 23, -8],
      [333, 209, 12, 22, 4],
    ],
  },
  {
    id: 'zhang',
    height: 482,
    width: 480,
    facing: -1,
    skin: '#fabc79',
    mouth: [159, 264, 4, 0.82],
    eyes: [
      [140, 200, 8, 20, 0],
      [202, 207, 16, 23, 6],
    ],
  },
  {
    id: 'lin',
    height: 510,
    width: 506,
    facing: 1,
    skin: '#f7be78',
    mouth: [287, 299, -4, 0.81],
    eyes: [
      [235, 226, 21, 23, -10],
      [319, 219, 13, 22, 1],
    ],
  },
  {
    id: 'mum',
    height: 510,
    width: 454,
    facing: -1,
    skin: '#f9c98a',
    mouth: [147, 297, 4, 0.79],
    eyes: [
      [123, 221, 11, 22, 0],
      [199, 230, 19, 23, 8],
    ],
  },
  {
    id: 'anna',
    height: 505,
    width: 480,
    facing: 1,
    skin: '#ffd595',
    mouth: [313, 261, 0, 0.8],
    eyes: [
      [264, 208, 19, 24, -8],
      [336, 202, 11, 21, 0],
    ],
  },
  {
    id: 'auntie',
    height: 505,
    width: 480,
    facing: -1,
    skin: '#ffd595',
    mouth: [183, 272, -3, 0.8],
    eyes: [
      [157, 214, 11, 22, 0],
      [225, 214, 20, 24, 7],
    ],
  },
  {
    id: 'doctor',
    height: 535,
    width: 480,
    facing: 1,
    skin: '#ffc87f',
    mouth: [314, 229, 0, 0.87],
    eyes: [
      [283, 163, 15, 15, -5],
      [339, 163, 8, 16, 0],
    ],
  },
  {
    id: 'clerk',
    height: 535,
    width: 480,
    facing: -1,
    skin: '#ffcf91',
    mouth: [175, 257, -3, 0.78],
    eyes: [
      [157, 203, 9, 21, 0],
      [215, 206, 17, 22, 8],
    ],
  },
];
export const cast = new Map(portraits.map((actor) => [actor.id, actor]));
export function hasPortraits(speakers: readonly Speaker[]): boolean {
  return speakers.length > 0 && speakers.every((person) => cast.has(person.id));
}
