import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import { addPlain, plainSpotOf } from './plain-patch';
import type { Gathered } from './rosette-leaf';
import { createRosette } from './leaf-rosettes';
import type { RosetteLeaf } from './rosette-leaf';

// Cordia's leaf and the spray it grows in (leaf-rosettes.ts builds them), with its flowers: at a
// shoot's end the leaves stand out one by one on long stalks, broad and heart-based, held flat;
// and at the very tip, above the last leaves, a few orange trumpets, a colour no other plant on
// the islet has.

const CORDIA_LEAF: RosetteLeaf = {
  name: 'a spray of cordia',
  // The leaf in the picture (pictures/cordia-leaf.webp, 512 by 256): the notch at its base at
  // the left, its tip at the right, its midrib low in the picture. The half above it is read.
  picture: { width: 512, height: 256, stalk: [72, 200], tip: [484, 230] },
  // (a fifth of its length is stalk; then a blade half as long again as it is wide, round or
  // a little heart-shaped at its base, widest two fifths of the way along it and drawn out to
  // a point. As wide as long, it was a sea grape's coin.)
  stalk: 0.2,
  outline: [
    [0.04, 0.02],
    [0.2, 0.02],
    [0.23, 0.13],
    [0.32, 0.235],
    [0.46, 0.27],
    [0.6, 0.245],
    [0.74, 0.18],
    [0.87, 0.095],
    [0.95, 0.04],
    [1, 0],
  ],
  readInside: { edge: 0.9, fromStalk: 0.02 },
  leaves: 7,
  // (one after another along the shoot's end, the young ones standing, the rest hanging at
  // every angle below it: held out level all round its tip, they were a parasol)
  rises: [0.55, -0.4],
  lengths: [0.62, 1],
  alongAShoot: { from: -0.55, to: 0.3, splay: 2.2, twig: [0.5, 0.5, 0.46] },
  bendsBack: [0.15, 0.8],
  shades: [1.1, 0.95],
  // (its crown's leaves all of one tone were folded paper: the older ones lie in the younger ones' shade)
  laidOpen: { rises: [0.3, 0.0], bendsBack: 0.25, narrower: 0.85, shades: [1.3, 0.55] },
  fold: 0.12,
  facesAcross: { atMidrib: -0.05, atEdge: 0.2 },
  differs: { sways: 0.1, rolls: 0.45, waves: 0.18 },
  yellowed: { share: 0.04, tint: [1.3, 1.05, 0.5] },
};

const PLAIN = plainSpotOf(CORDIA_LEAF.picture);
/** One shape of spray in four is in flower. */
const IN_FLOWER = 2;
// (lengths as shares of the longest leaf's, stalk and all: a flower is a quarter of a leaf
// across, a crinkled trumpet; a spray in flower has one, at its shoot's tip, standing so far
// above it)
const FLOWER = {
  count: 1,
  lobes: 6,
  long: 0.15,
  /** How far its mouth stands out from its throat, and its tube goes back from it, as shares of its reach. */
  flares: 0.45,
  tube: 0.95,
  /** Where its throat opens into its mouth, how far in the notches between its lobes are, and how far its edge is crinkled up and down. */
  throatWide: 0.3,
  notches: 0.76,
  crinkled: 0.13,
  // (no brighter than white: a spray's picture is drawn no lighter than its lightest corner,
  // and with petals lighter than that, every spray in flower was a dark one)
  // (apricot, not vermilion)
  edge: [1, 0.6, 0.17],
  crease: [0.95, 0.44, 0.08],
  throat: [0.74, 0.27, 0.05],
  stamen: [1, 0.88, 0.58],
  calyx: [0.6, 0.62, 0.3],
  up: [0.1, 0.2],
} as const;

/**
 * One flower: a crinkled trumpet of six lobes run together, its throat dark and with a few pale
 * stamens, on a tube that narrows to the green it stands in. (Six flat petals in one plane, all
 * one colour, were "a flat orange hexagon".)
 */
function addTrumpet(
  gathered: Gathered,
  centre: Triple,
  across: Triple,
  along: Triple,
  facing: Triple,
): void {
  const { long, lobes } = FLOWER;
  const at = (round: number, out: number, forward: number): Triple => {
    const a = Math.cos(round) * out * long;
    const b = Math.sin(round) * out * long;
    return [0, 1, 2].map(
      (axis) => centre[axis] + across[axis] * a + along[axis] * b + facing[axis] * forward * long,
    ) as unknown as Triple;
  };
  /** A triangle lit half by where it faces itself and half as the whole flower does. */
  const face = (...corners: readonly (readonly [Triple, Triple])[]): void => {
    const [[p], [q], [r]] = corners;
    const [ux, uy, uz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const [vx, vy, vz] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const own: Triple = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = lengthOfSides(...own) || 1;
    const side = own[0] * facing[0] + own[1] * facing[1] + own[2] * facing[2] < 0 ? -1 : 1;
    const normal: Triple = [
      (own[0] / length) * side + facing[0],
      (own[1] / length) * side + facing[1],
      (own[2] / length) * side + facing[2],
    ];
    const all = lengthOfSides(...normal) || 1;
    addPlain(gathered, corners, [normal[0] / all, normal[1] / all, normal[2] / all], PLAIN);
  };
  const sides = lobes * 4;
  // (from the notch between two lobes round to the next: the crinkles are out of step with the lobes)
  const mouth = (side: number): readonly [Triple, Triple] => {
    const round = (side / sides) * FULL_TURN;
    const inLobe = Math.abs(Math.sin((round * lobes) / 2));
    const out = FLOWER.notches + (1 - FLOWER.notches) * Math.sqrt(inLobe);
    const isCrest = side % 2 === 0;
    return [
      at(round, out, FLOWER.flares + (isCrest ? 1 : -1) * FLOWER.crinkled),
      isCrest ? FLOWER.edge : FLOWER.crease,
    ];
  };
  const throat = (side: number): readonly [Triple, Triple] => [
    at((side / sides) * FULL_TURN, FLOWER.throatWide, FLOWER.flares * 0.45),
    FLOWER.crease,
  ];
  const deep = [at(0, 0, -0.1), FLOWER.throat] as const;
  const calyx = [at(0, 0, -FLOWER.tube), FLOWER.calyx] as const;
  for (let side = 0; side < sides; side += 2) {
    face(deep, throat(side), throat(side + 2));
    face(calyx, throat(side), throat(side + 2));
    face(throat(side), mouth(side), mouth(side + 1));
    face(throat(side), mouth(side + 1), throat(side + 2));
    face(throat(side + 2), mouth(side + 1), mouth(side + 2));
  }
  for (let stamen = 0; stamen < 5; stamen++) {
    const round = ((stamen + 0.3) / 5) * FULL_TURN;
    const tip = at(round, 0.17, FLOWER.flares * 0.9);
    const wide = 0.028 * long;
    face(
      deep,
      [
        [tip[0] + across[0] * wide, tip[1] + across[1] * wide, tip[2] + across[2] * wide],
        FLOWER.stamen,
      ],
      [
        [tip[0] - across[0] * wide, tip[1] - across[1] * wide, tip[2] - across[2] * wide],
        FLOWER.stamen,
      ],
    );
  }
}

/** What a spray of Cordia bears beside its leaves: on one shape in four, its orange flowers at the shoot's tip. */
function adorn(gathered: Gathered, which: number, random: Random): void {
  if (which !== IN_FLOWER) return;
  const tip = CORDIA_LEAF.alongAShoot?.to ?? 0;
  for (let flower = 0; flower < FLOWER.count; flower++) {
    const round = random() * FULL_TURN;
    const up = FLOWER.up[0] + (FLOWER.up[1] - FLOWER.up[0]) * random();
    const centre: Triple = [tip + 0.1 * Math.cos(round), up, 0.14 * Math.sin(round)];
    // A trumpet looked into from above: its mouth tipped outwards, away from the shoot's tip.
    const across: Triple = [-Math.sin(round), 0, Math.cos(round)];
    const along: Triple = [Math.cos(round) * 0.9, -0.44, Math.sin(round) * 0.9];
    const normal: Triple = [Math.cos(round) * 0.44, 0.9, Math.sin(round) * 0.44];
    addTrumpet(gathered, centre, across, along, normal);
  }
}

/** One of Cordia's four shapes of spray; `isLaidOpen` for its picture on a card. */
export function createCordiaSpray(which: number, isLaidOpen = false): BufferGeometry {
  return createRosette(CORDIA_LEAF, which, isLaidOpen, adorn);
}
