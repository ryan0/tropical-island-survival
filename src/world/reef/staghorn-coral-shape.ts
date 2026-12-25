import type { BufferGeometry } from 'three';
import { FULL_TURN, goldenTurn, mix, type Triple } from '../../core/maths';
import { within, type Random, type Range } from '../../core/random';
import { mixed, times, towards } from '../../core/triples';
import { addBranch, createMouldedMesh, type BranchStop } from '../moulded-mesh';
import { finishedCoral, GROWING_TIP, type Surface } from './coral-mesh';

// Staghorn coral (Acropora): a thicket of long slim branches, about a metre across at size 1.
// (reference-photos/coral: staghorn-acropora-clump-on-sand.)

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
    const angle = goldenTurn(stem) + random() * 0.7;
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
      return mixed(from, to, along);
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
        const nubFoot = mixed(from, sideTip, nub.from);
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
