import type { BufferGeometry } from 'three';
import { FULL_TURN, mix, type Triple } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { times, towards } from '../../core/triples';
import { waysAllRound } from '../lobes';
import { addBall, addBranch, createMouldedMesh } from '../moulded-mesh';
import { finishedCoral, GROWING_TIP, type Surface } from './coral-mesh';
import { lumpyField } from './lumpy-field';

// Bushy coral (corymbose Acropora): a cushion of short blunt fingers, about a metre across at size 1.
// (reference-photos/coral: porites-lobata-dome-on-sand-side.)

/**
 * How finely a bush is laid. Of those in a stand of coral only the nearest are worth all their
 * corners (a stand of a hundred and fifty was 125 thousand triangles).
 */
export interface BushDetail {
  sides: number;
  /** Every how many of its fingers one is laid, and how much thicker it is for those left out. */
  oneIn: number;
  thicker: number;
  /** Whether a finger has its bend and its buds. */
  isWhole: boolean;
}
export const BUSH_NEAR: BushDetail = { sides: 5, oneIn: 1, thicker: 1, isWhole: true };
export const BUSH_FURTHER: BushDetail = { sides: 3, oneIn: 3, thicker: 1.6, isWhole: false };

const BUSH = {
  fingers: 135,
  /** How wide and how high its fingers' tips reach, and how much shorter some are. */
  reach: 0.47,
  height: 0.42,
  lengths: [0.82, 1.06] as Range,
  /**
   * The crusted base they stand on: how wide, how high, and how far it goes down below its foot (a bush on
   * the side of a head stood on the tips of its outermost fingers).
   */
  base: { width: 0.37, height: 0.16, down: 0.1, shade: 0.36 },
  /** Its fingers spring from under their own tips, this share of the way out, and stand up. */
  springsFrom: 0.66,
  radius: { foot: 0.024, tip: 0.0165 },
  /** A finger near the eye has some buds on its upper half: so many, so long, so thick. */
  buds: { most: 1, lengths: [0.026, 0.046] as Range, radius: 0.0125 },
};

/** Bushy coral (corymbose Acropora): a cushion of short blunt fingers, pale at the tips. */
export function bushyCoral(
  random: Random,
  surface: Surface,
  { sides, oneIn, thicker, isWhole }: BushDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  const { base } = BUSH;
  addBall(mesh, 3, -0.3, (x, y, z) => ({
    place: [x * base.width, y < 0 ? -base.down : y * base.height, z * base.width],
    paint: times([1, 0.95, 0.88], base.shade * (0.75 + 0.5 * Math.max(0, y))),
  }));
  const growing = times(GROWING_TIP, 1.12);
  for (const [index, [x, y, z]] of waysAllRound(random, BUSH.fingers * 2, 0.45).entries()) {
    if (y < -0.04) continue;
    const length = within(random, BUSH.lengths);
    const shade = 0.86 + 0.24 * random();
    const thick = thicker * (0.85 + 0.3 * random());
    const buds = Array.from({ length: BUSH.buds.most }, () => ({
      around: random() * FULL_TURN,
      from: 0.5 + 0.35 * random(),
      length: within(random, BUSH.buds.lengths),
      isThere: random() < 0.75,
    }));
    if (index % oneIn !== 0) continue;

    // (they bend up as they grow: a finger at the edge leans out and does not lie flat)
    const tip: Triple = [
      x * BUSH.reach * length,
      (0.26 + 0.74 * Math.max(0, y)) * BUSH.height * length,
      z * BUSH.reach * length,
    ];
    const foot: Triple = [
      tip[0] * BUSH.springsFrom,
      tip[1] * 0.25 - 0.02,
      tip[2] * BUSH.springsFrom,
    ];
    const upAlong = (share: number, bent = 0): Triple => [
      mix(foot[0], tip[0], share + bent),
      mix(foot[1], tip[1], share),
      mix(foot[2], tip[2], share + bent),
    ];
    const radiusAt = (share: number) => mix(BUSH.radius.foot, BUSH.radius.tip, share) * thick;
    const own = times([1.04, 0.99, 0.96], shade);
    const footStop = { at: foot, radius: radiusAt(0), paint: times(own, 0.45) };
    const stops = isWhole
      ? [
          footStop,
          { at: upAlong(0.6, 0.12), radius: radiusAt(0.6), paint: times(own, 0.9) },
          { at: tip, radius: radiusAt(1), paint: times(own, 1.22) },
        ]
      : [
          footStop,
          { at: upAlong(0.9), radius: radiusAt(1), paint: times(own, 1.1) },
          // (rounded over: cut square, a finger of three sides was a post)
          { at: tip, radius: 0.68 * radiusAt(1), paint: times(own, 1.2) },
        ];
    addBranch(mesh, stops, sides, isWhole ? 0.9 : 0.5, growing);
    if (!isWhole) continue;

    for (const bud of buds) {
      if (!bud.isThere) continue;
      const from = upAlong(bud.from, 0.1);
      const way: Triple = [Math.cos(bud.around), 1.1, Math.sin(bud.around)];
      addBranch(
        mesh,
        [
          { at: from, radius: BUSH.buds.radius * thick, paint: own },
          {
            at: towards(from, way, bud.length),
            radius: 0.7 * BUSH.buds.radius * thick,
            paint: times(own, 1.2),
          },
        ],
        3,
        0.9,
        growing,
      );
    }
  }
  return finishedCoral(mesh, surface);
}

/** Bushy coral seen from far off: a rough cushion, mottled as its tips and the dark between them make it. */
export function simpleBushyCoral(random: Random, surface: Surface, cuts: number): BufferGeometry {
  const mesh = createMouldedMesh();
  const mottling = lumpyField(random, 2);
  addBall(mesh, cuts, -0.15, (x, y, z) => {
    const rough = mottling(x * 6, y * 6, z * 6);
    const k = 0.94 + 0.12 * rough;
    return {
      place: [x * BUSH.reach * k, Math.max(-0.05, y) * BUSH.height * k, z * BUSH.reach * k],
      paint: times([1, 0.97, 0.98], 0.7 + 0.28 * y + 0.34 * rough),
    };
  });
  return finishedCoral(mesh, surface);
}
