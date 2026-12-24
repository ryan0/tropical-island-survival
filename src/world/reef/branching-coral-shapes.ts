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
  type MouldedMesh,
} from '../moulded-mesh';
import { finishedCoral, type Surface } from './coral-mesh';
import { lumpyField } from './lumpy-field';

// The corals made of branches: bushy and staghorn Acropora, and cauliflower coral. Each model is
// about a metre across at size 1. (reference-photos/coral: staghorn-acropora-clump-on-sand,
// porites-lobata-dome-on-sand-side, pocillopora-cauliflower-coral.)

/** An Acropora grows at its tips, which have no colour of their own yet: near white, a little violet. */
const GROWING_TIP: Triple = [1.5, 1.42, 1.56];
/** Deep between the branches there is little light and old bare coral. */
const DEEP_INSIDE = 0.4;

function towards(from: Triple, way: Triple, length: number): Triple {
  const size = lengthOfSides(...way);
  return [
    from[0] + (way[0] / size) * length,
    from[1] + (way[1] / size) * length,
    from[2] + (way[2] / size) * length,
  ];
}

/** A dark ball in the heart of a bunch of branches, so that no light shows through it. */
function addHeart(mesh: MouldedMesh, width: number, height: number, shade = DEEP_INSIDE): void {
  addBall(mesh, 2, -0.3, (x, y, z) => ({
    place: [x * width, Math.max(-0.05, y) * height, z * width],
    paint: times([1, 0.96, 0.9], shade),
  }));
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
  /** Whether a branch has its foot, deep in the cushion, and its rounding over. */
  isWhole: boolean;
}
export const BUSH_NEAR: CushionDetail = { sides: 5, oneIn: 1, thicker: 1, isWhole: true };
export const BUSH_FURTHER: CushionDetail = { sides: 3, oneIn: 2, thicker: 1.25, isWhole: false };
export const CAULIFLOWER_NEAR: CushionDetail = { sides: 7, oneIn: 1, thicker: 1, isWhole: true };
export const CAULIFLOWER_FURTHER: CushionDetail = {
  sides: 4,
  oneIn: 1,
  thicker: 1.12,
  isWhole: false,
};

// ---- Bushy coral ----

const BUSH = {
  fingers: 112,
  /** How wide and how high its fingers' tips reach, and how much shorter some are. */
  reach: 0.46,
  height: 0.4,
  lengths: [0.84, 1.04] as Range,
  /** The share of a finger, from the middle of the bush, that is hidden and not laid. */
  hidden: 0.55,
  /** Its fingers spring from under their own tips, this share of the way out, and stand up. */
  springsFrom: 0.8,
  radius: { foot: 0.031, tip: 0.02 },
};

/** Bushy coral (corymbose Acropora): a cushion of short blunt fingers, pale at the tips. */
export function bushyCoral(
  random: Random,
  surface: Surface,
  { sides, oneIn, thicker }: CushionDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  addHeart(mesh, BUSH.reach * 0.84, BUSH.height * 0.62, 0.5);
  for (const [index, [x, y, z]] of waysAllRound(random, BUSH.fingers * 2, 0.4).entries()) {
    if (y < -0.12) continue;
    const length = within(random, BUSH.lengths);
    const shade = 0.88 + 0.2 * random();
    if (index % oneIn !== 0) continue;

    // (they bend up as they grow: a finger at the edge leans out and does not lie flat)
    const tip: Triple = [
      x * BUSH.reach * length,
      (0.16 + 0.84 * Math.max(0, y)) * BUSH.height * length,
      z * BUSH.reach * length,
    ];
    const foot = times(tip, BUSH.hidden);
    addBranch(
      mesh,
      [
        {
          at: [tip[0] * BUSH.springsFrom, foot[1] * 0.5, tip[2] * BUSH.springsFrom],
          radius: BUSH.radius.foot * thicker,
          paint: [0.62, 0.59, 0.56],
        },
        { at: tip, radius: BUSH.radius.tip * thicker, paint: times([1.06, 1, 0.98], shade) },
      ],
      sides,
      1.1,
      times(GROWING_TIP, 1.12),
    );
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

// ---- Cauliflower coral ----

const CAULIFLOWER = {
  branches: 40,
  reach: 0.4,
  height: 0.38,
  lengths: [0.86, 1.06] as Range,
  /** How thick a branch is at its foot, at its thick head, and where that rounds over to its end. */
  radius: { foot: 0.045, head: 0.086, over: 0.076, end: 0.046 },
  /** A branch's head is a blade, this many times wider than round, the least and the most. */
  flattened: [1.3, 1.85] as Range,
  /** Its edge, where it grows, is paler. */
  edge: [1.62, 1.5, 1.6] as Triple,
};

/**
 * Cauliflower coral (Pocillopora): stout branches packed close, each ending in a thick warty blade
 * with a pale edge, turned any way (reference-photos/coral/pocillopora-verrucosa-on-rubble-maldives.jpg).
 * Round-headed, it was a heap of potatoes.
 */
export function cauliflowerCoral(
  random: Random,
  surface: Surface,
  { sides, thicker, isWhole }: CushionDetail,
): BufferGeometry {
  const mesh = createMouldedMesh();
  addHeart(mesh, CAULIFLOWER.reach * 0.6, CAULIFLOWER.height * 0.6);
  for (const [x, y, z] of waysAllRound(random, CAULIFLOWER.branches, 0.36)) {
    if (y < -0.05) continue;
    const length = within(random, CAULIFLOWER.lengths);
    const end: Triple = [
      x * CAULIFLOWER.reach * length,
      (0.14 + 0.86 * Math.max(0, y)) * CAULIFLOWER.height * length,
      z * CAULIFLOWER.reach * length,
    ];
    const thick = (0.85 + 0.35 * random()) * thicker;
    const shade = 0.92 + 0.16 * random();
    const { foot, head, over, end: last } = CAULIFLOWER.radius;
    const flattened = within(random, CAULIFLOWER.flattened);
    const turned = random() * FULL_TURN;
    const broadside: Triple = [Math.cos(turned), 0.35 * Math.sin(turned * 3), Math.sin(turned)];
    const deep = {
      at: times(end, 0.35),
      radius: foot * thick,
      paint: times([1, 0.94, 0.94], 0.4),
    };
    const thickest = {
      at: times(end, 0.74),
      radius: head * thick,
      paint: times([1, 0.98, 0.98], 0.8 * shade),
      flattened: mix(1, flattened, 0.7),
    };
    const roundingOver = {
      at: times(end, 0.92),
      radius: over * thick,
      paint: times([1.04, 1.02, 1.04], 1.02 * shade),
      flattened,
    };
    const blunt = {
      at: end,
      radius: last * thick,
      paint: times(CAULIFLOWER.edge, shade),
      flattened,
    };
    const stops = isWhole ? [deep, thickest, roundingOver, blunt] : [deep, roundingOver];
    addBranch(mesh, stops, sides, isWhole ? 0.3 : 0.7, blunt.paint, broadside);
  }
  return finishedCoral(mesh, surface);
}

// ---- Staghorn coral ----

const STAGHORN = {
  stems: 14,
  lengths: [0.52, 0.8] as Range,
  /** How far from upright a stem leans, as its way out for each step up: the middle ones and the outer. */
  leans: [0.1, 1.15] as Range,
  radius: { foot: 0.031, tip: 0.02 },
  /** Where along a stem its side branches spring, and how long they are. */
  sideBranches: [0.34, 0.5, 0.64, 0.78, 0.9],
  sideLengths: [0.13, 0.27] as Range,
  /** The share of side branches that fork again, and how long the nubs are. */
  forks: 0.62,
  nubLengths: [0.045, 0.085] as Range,
};

/** How finely a staghorn is laid: near the eye, and from further off, where its nubs are left out and its branches a little thicker for it. */
export interface StaghornDetail {
  sides: number;
  hasNubs: boolean;
  isBent: boolean;
  thicker: number;
  everySideBranch: boolean;
}
export const STAGHORN_NEAR: StaghornDetail = {
  sides: 4,
  hasNubs: true,
  isBent: true,
  thicker: 1,
  everySideBranch: true,
};
export const STAGHORN_FURTHER: StaghornDetail = {
  sides: 3,
  hasNubs: false,
  isBent: false,
  thicker: 1.3,
  everySideBranch: false,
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
  const { sides, hasNubs, isBent, thicker, everySideBranch } = detail;
  const { foot, tip } = STAGHORN.radius;
  for (let stem = 0; stem < STAGHORN.stems; stem++) {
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
      const nubs = [0, 1].map(() => ({
        around: random() * FULL_TURN,
        length: within(random, STAGHORN.nubLengths),
      }));
      if (!everySideBranch && which % 2 === 1) return;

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
          mix(from[0], sideTip[0], 0.66),
          mix(from[1], sideTip[1], 0.66),
          mix(from[2], sideTip[2], 0.66),
        ];
        const nubWay: Triple = [
          Math.cos(nub.around) + way[0] * 0.5,
          0.7,
          Math.sin(nub.around) + way[2] * 0.5,
        ];
        addBranch(
          mesh,
          [
            { at: nubFoot, radius: radius * 0.8, paint: times([1, 0.98, 0.97], 0.92) },
            {
              at: towards(nubFoot, nubWay, nub.length),
              radius: radius * 0.6,
              paint: GROWING_TIP,
            },
          ],
          sides,
          0.8,
        );
      }
    });
  }
  return finishedCoral(mesh, surface);
}
