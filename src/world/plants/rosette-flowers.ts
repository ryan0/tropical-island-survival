import { FULL_TURN, type Triple } from '../../core/maths';
import { addPlain } from './plain-patch';
import type { Gathered } from './rosette-leaf';

// What a rosette bears beside its leaves (leaf-rosettes.ts): berries and flowers.

/**
 * A berry as it is seen from a step away: five sides, a top and a bottom, lit as a ball is and
 * darker underneath. (Of eight flat faces, a white one was a square in the air.) `isOpenBelow`
 * leaves out its bottom, for a bud among others.
 */
export function addBerry(
  gathered: Gathered,
  [x, y, z]: Triple,
  radius: number,
  colour: Triple,
  readAt: readonly [u: number, v: number],
  isOpenBelow = false,
): void {
  const RINGS = [
    [1, 0],
    [0.45, 0.89],
    [-0.45, 0.89],
    [-1, 0],
  ] as const;
  const SIDES = 5;
  const corner = (ring: number, side: number): readonly [Triple, Triple] => {
    const [up, out] = RINGS[ring];
    const round = ((side + (ring === 2 ? 0.5 : 0)) / SIDES) * FULL_TURN;
    const lit = 0.72 + 0.28 * up;
    return [
      [x + Math.cos(round) * out * radius, y + up * radius, z + Math.sin(round) * out * radius],
      [colour[0] * lit, colour[1] * lit, colour[2] * lit],
    ];
  };
  // (each corner faces out from the middle, so that the light goes round it: a face at a time,
  // a berry at arm's length was a cut stone)
  const face = (...corners: readonly (readonly [Triple, Triple])[]) => {
    for (const lit of corners) {
      const [[cornerX, cornerY, cornerZ]] = lit;
      addPlain(gathered, [lit], [cornerX - x, cornerY - y, cornerZ - z], readAt);
    }
  };
  for (let side = 0; side < SIDES; side++) {
    face(corner(0, 0), corner(1, side + 1), corner(1, side));
    face(corner(1, side), corner(1, side + 1), corner(2, side));
    face(corner(1, side + 1), corner(2, side + 1), corner(2, side));
    if (!isOpenBelow) face(corner(2, side), corner(2, side + 1), corner(3, 0));
  }
}

/** A flower's petals: how many, each so long and so wide, fanned over so many radians, coloured from its throat to its petals' ends. */
export interface Petals {
  petals: number;
  long: number;
  wide: number;
  fansOver: number;
  petal: Triple;
  throat: Triple;
  /** For a trumpet: how far its petals' ends stand out of the fan's plane, as a share of their length. Flat if left out. */
  flares?: number;
  /** How wide a petal's end is, as a share of its greatest width: a point if left out. */
  blunt?: number;
}

/**
 * A fan of petals about `centre`, in the plane of `across` and `along` and spread about `along`:
 * a half-flower's if it fans over half a turn, a whole flower's if over a whole one.
 */
export function addPetals(
  gathered: Gathered,
  flower: Petals,
  centre: Triple,
  across: Triple,
  along: Triple,
  normal: Triple,
  readAt: readonly [u: number, v: number],
): void {
  const reach = (angle: number, far: number, aside: number): Triple => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      centre[0] + (across[0] * c + along[0] * s) * far + (across[0] * -s + along[0] * c) * aside,
      centre[1] + (across[1] * c + along[1] * s) * far + (across[1] * -s + along[1] * c) * aside,
      centre[2] + (across[2] * c + along[2] * s) * far + (across[2] * -s + along[2] * c) * aside,
    ];
  };
  for (let petal = 0; petal < flower.petals; petal++) {
    const angle = Math.PI / 2 + ((petal + 0.5) / flower.petals - 0.5) * flower.fansOver;
    const raised = (point: Triple, share: number): Triple => {
      const by = (flower.flares ?? 0) * flower.long * share;
      return [point[0] + normal[0] * by, point[1] + normal[1] * by, point[2] + normal[2] * by];
    };
    const left = raised(reach(angle, flower.long * 0.62, flower.wide), 0.7);
    const right = raised(reach(angle, flower.long * 0.62, -flower.wide), 0.7);
    const endsWide = flower.wide * (flower.blunt ?? 0);
    const tipLeft = raised(reach(angle, flower.long, endsWide), 1);
    const tipRight = raised(reach(angle, flower.long, -endsWide), 1);
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [left, flower.petal],
        [tipLeft, flower.petal],
      ],
      normal,
      readAt,
    );
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [tipRight, flower.petal],
        [right, flower.petal],
      ],
      normal,
      readAt,
    );
    if (endsWide === 0) continue;
    addPlain(
      gathered,
      [
        [centre, flower.throat],
        [tipLeft, flower.petal],
        [tipRight, flower.petal],
      ],
      normal,
      readAt,
    );
  }
}
