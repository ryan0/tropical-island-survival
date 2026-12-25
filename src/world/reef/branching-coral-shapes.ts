import type { BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, type Triple } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import {
  addBall,
  addBranch,
  createMouldedMesh,
  times,
  waysAllRound,
  type BranchStop,
} from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';
import { lumpyField } from './lumpy-field';

// The corals made of branches: bushy and staghorn Acropora. Each model is about a metre across at
// size 1. (reference-photos/coral: staghorn-acropora-clump-on-sand, porites-lobata-dome-on-sand-side.)

/** An Acropora grows at its tips, which have no colour of their own yet: near white, a little violet. */
const GROWING_TIP: Triple = [1.5, 1.42, 1.56];

function towards(from: Triple, way: Triple, length: number): Triple {
  const size = lengthOfSides(...way);
  return [
    from[0] + (way[0] / size) * length,
    from[1] + (way[1] / size) * length,
    from[2] + (way[2] / size) * length,
  ];
}

/**
 * How finely a cushion of branches is laid. Of those in a stand of coral only the nearest are
 * worth all their corners (a stand of a hundred and fifty was 125 thousand triangles).
 */
export interface CushionDetail {
  sides: number;
  /** Every how many of its branches one is laid, and how much thicker it is for those left out. */
  oneIn: number;
  thicker: number;
  /** Whether a branch has its foot, deep in the cushion, and its rounding over; or, on a bush, its bend and its buds. */
  isWhole: boolean;
}
export const BUSH_NEAR: CushionDetail = { sides: 5, oneIn: 1, thicker: 1, isWhole: true };
export const BUSH_FURTHER: CushionDetail = { sides: 3, oneIn: 3, thicker: 1.6, isWhole: false };

// ---- Bushy coral ----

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
  { sides, oneIn, thicker, isWhole }: CushionDetail,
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

// ---- Staghorn coral ----

const STAGHORN = {
  stems: 20,
  lengths: [0.5, 0.8] as Range,
  /** How far from upright a stem leans, as its way out for each step up: the middle ones and the outer. */
  leans: [0.1, 1.15] as Range,
  radius: { foot: 0.025, tip: 0.0155 },
  /** Where along a stem its side branches spring, and how long they are. */
  sideBranches: [0.34, 0.5, 0.64, 0.78, 0.9],
  sideLengths: [0.13, 0.27] as Range,
  /** The share of side branches that fork again; how far up them, how long and how thick, as a share of the branch, the nubs are. */
  forks: 0.8,
  nubsFrom: [0.6, 0.9],
  nubLengths: [0.035, 0.075] as Range,
  nubsThick: 0.8,
};

/** How finely a staghorn is laid: near the eye, and from further off, where its nubs are left out and its branches a little thicker for it. */
export interface StaghornDetail {
  sides: number;
  hasNubs: boolean;
  isBent: boolean;
  thicker: number;
  /** Or every third stem is left out, and every other side branch. */
  isEveryBranchLaid: boolean;
}
export const STAGHORN_NEAR: StaghornDetail = {
  sides: 5,
  hasNubs: true,
  isBent: true,
  thicker: 1,
  isEveryBranchLaid: true,
};
export const STAGHORN_FURTHER: StaghornDetail = {
  sides: 3,
  hasNubs: false,
  isBent: false,
  thicker: 1.45,
  isEveryBranchLaid: false,
};

/**
 * Staghorn coral (Acropora): a thicket of long slim branches, forking at wide angles, blunt and
 * pale at the tips. Given a like stream of chance, each detail lays the same thicket.
 */
export function staghornCoral(
  random: Random,
  surface: Surface,
  detail: StaghornDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  const { sides, hasNubs, isBent, thicker, isEveryBranchLaid } = detail;
  const { foot, tip } = STAGHORN.radius;
  for (let stem = 0; stem < STAGHORN.stems; stem++) {
    const isLaid = isEveryBranchLaid || stem % 3 !== 1;
    const angle = stem * FULL_TURN * 0.382 + random() * 0.7;
    const outwards = Math.sqrt((stem + 0.5) / STAGHORN.stems);
    const lean = mix(STAGHORN.leans[0], STAGHORN.leans[1], outwards);
    const length = within(random, STAGHORN.lengths);
    const root: Triple = [
      Math.cos(angle) * 0.09 * outwards,
      -0.05,
      Math.sin(angle) * 0.09 * outwards,
    ];
    // (it leans out and turns up again towards the light)
    const middle = towards(
      root,
      [Math.cos(angle) * lean, 0.8, Math.sin(angle) * lean],
      length * 0.5,
    );
    const end = towards(
      middle,
      [Math.cos(angle) * lean * 0.6, 1, Math.sin(angle) * lean * 0.6],
      length * 0.5,
    );
    const at = (share: number): Triple => {
      const [from, to, along] =
        share < 0.5 ? [root, middle, share * 2] : [middle, end, share * 2 - 1];
      return [mix(from[0], to[0], along), mix(from[1], to[1], along), mix(from[2], to[2], along)];
    };
    const stops: BranchStop[] = [
      { at: root, radius: foot * thicker, paint: times([1, 0.95, 0.9], 0.45) },
      ...(isBent
        ? [
            {
              at: middle,
              radius: mix(foot, tip, 0.45) * thicker,
              paint: times([1, 0.97, 0.94], 0.8),
            },
          ]
        : []),
      { at: at(0.9), radius: tip * thicker, paint: times([1, 0.98, 0.98], 0.98) },
      { at: end, radius: tip * 0.75 * thicker, paint: GROWING_TIP },
    ];
    addBranch(mesh, stops, sides, 0.8);

    STAGHORN.sideBranches.forEach((share, which) => {
      const around = random() * FULL_TURN;
      const sideLength = within(random, STAGHORN.sideLengths) * (1.15 - 0.5 * share);
      const isForked = random() < STAGHORN.forks;
      const nubs = STAGHORN.nubsFrom.map((from) => ({
        from,
        around: random() * FULL_TURN,
        length: within(random, STAGHORN.nubLengths),
      }));
      if (!isLaid || (!isEveryBranchLaid && which % 2 === 1)) return;

      const from = at(share);
      const way: Triple = [
        Math.cos(around) + Math.cos(angle) * lean * 0.4,
        0.62 + 0.3 * share,
        Math.sin(around) + Math.sin(angle) * lean * 0.4,
      ];
      const sideTip = towards(from, way, sideLength);
      const radius = tip * 0.92 * thicker;
      addBranch(
        mesh,
        [
          { at: from, radius, paint: times([1, 0.97, 0.94], 0.62 + 0.26 * share) },
          { at: sideTip, radius: radius * 0.72, paint: GROWING_TIP },
        ],
        sides,
        0.8,
      );
      if (!hasNubs || !isForked) return;
      for (const nub of nubs) {
        const nubFoot: Triple = [
          mix(from[0], sideTip[0], nub.from),
          mix(from[1], sideTip[1], nub.from),
          mix(from[2], sideTip[2], nub.from),
        ];
        const nubWay: Triple = [
          Math.cos(nub.around) + way[0] * 0.5,
          0.7,
          Math.sin(nub.around) + way[2] * 0.5,
        ];
        addBranch(
          mesh,
          [
            {
              at: nubFoot,
              radius: radius * STAGHORN.nubsThick,
              paint: times([1, 0.98, 0.97], 0.92),
            },
            {
              at: towards(nubFoot, nubWay, nub.length),
              radius: radius * 0.75 * STAGHORN.nubsThick,
              paint: GROWING_TIP,
            },
          ],
          3,
          0.8,
        );
      }
    });
  }
  return finishedCoral(mesh, surface);
}
