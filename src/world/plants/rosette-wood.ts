import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { BARK_STRIP_IS_LONG } from './leaf-atlas';
import type { SprigPlace } from './leaf-masses';
import type { PlantShape } from './plant-shape';

// The wood that carries rosettes of leaves: for the shrubs whose every twig ends in one
// (leafy-plants.ts) and for the crowns of the trees that grow so (rosette-trees.ts).

/** Where a limb ends, and the size of the mass of leaves it carries. */
export type Limb = readonly [x: number, y: number, z: number, size: number];

/** A twig's last stretch, this share of its length, runs along its rosette's stalk. */
const TWIG_TURNS_UP_OVER = 0.38;
/**
 * A shrub's twig goes on through the middle of its rosette, this far (m) or this share of its
 * length, whichever is less, and ends there in a point among the youngest leaves, as a bud does.
 * (Ended a centimetre short of the middle, where the near leaves all begin, it was "a flat cut
 * disc" with the sky between it and a rosette that hovered over it.)
 */
const TWIG_GOES_THROUGH = { by: 0.034, ofItsLength: 0.2 };
/**
 * It keeps its thickness, and the colour of old wood, for this share of its way and more, up to
 * so far (m) from its end; from there it draws in to its point and goes green.
 */
const TWIG_DRAWS_IN = { fromAtLeast: 0.64, over: 0.12 };
/**
 * A tree's twig, which comes to its rosette aslant, goes this far through it (m) and ends there in
 * a point: a twig keeps its thickness to its knee and draws in from there. (A point is a triangle
 * less to each side, and a tree has some hundreds of twigs.)
 */
const A_TREES_TWIG_GOES_THROUGH = 0.02;
/**
 * A shrub's wood that runs up more steeply from its foot than this, as a share of straight up, is
 * under its roof of leaves: what shows of a bush's wood is what stands under its skirts.
 */
const UNDER_THE_ROOF_ABOVE = 0.3;
/** And a tree's twigs that climb more steeply than this from the end of their limb are above the rest of its crown. */
const UNDER_A_CROWNS_TOP_ABOVE = 0.28;
/** How much darker a shrub's wood is on the side turned in and down, and how far down that side faces (as against in). */
const DARK_UNDERNEATH = { by: 0.62, down: 0.7 };
/** A shrub's stems and branches have so many sides, seen at arm's length; its twigs, and a tree's, three. */
const SIDES_OF_A_BOWED_STEM = 5;
/**
 * And near to, the wood of a tree's crown bends in so many lengths, a stem's in one more, and is
 * round from this thickness on (m): with every branch of every crown as round as its stems, a
 * grove was 26 thousand triangles more to a frame.
 */
const A_CROWNS_WOOD = { lengths: 2, isRoundFrom: 0.034 };
export interface Wood {
  twigGroups: { round: number; up: number };
  branchGroups: number;
  forksAt: { branch: number; twig: number };
  /** How thick each length is (its radius, m); `tip` is a tree's twig's end, and where a shrub's begins to draw in. */
  thick: { stem: number; branch: number; twig: number; tip: number };
  /** Its colour, as a multiple of the atlas's bark, which is a tan. */
  shade: Triple;
  /** And that of the last stretch of a twig, still green under the leaves it carries. As the rest if left out. */
  youngShade?: Triple;
  /**
   * And that of a tree's crown wood where it leaves its limb, which wears bark of its own
   * picture: in one grey from there on, a brown limb ended in "angular grey pipes".
   */
  shadeAtLimb?: Triple;
  /**
   * For a bush whose leaves close over its wood: its colour in there, where little light comes.
   * Its branches and twigs have it, but for a twig's last stretch, and a stem goes over to it on
   * its way up. As the rest if left out.
   */
  underItsLeaves?: Triple;
  /** A stem enters the ground this far below it, and this share of the way in towards the mound's foot. */
  rootedBelow: number;
  footInwards: number;
  /** Whether a twig turns up into its rosette along the rosette's stalk: a shrub's at arm's length; a tree's crown is not seen so near, and is spared the triangles. */
  twigsTurnUp: boolean;
  /**
   * Whether its branches are there from afar, as its stems are, and not only close up. A
   * tree's crown is looked up into from metres off: with its branches there only close up, its
   * rosettes hung in the sky.
   */
  branchesFromAfar?: boolean;
  /** Whether its stems are drawn from afar: for a bush whose heads stand clear of the ground on bare wood. */
  stemsShowFromAfar?: boolean;
  /**
   * For a crown looked up into from underneath, where straight twigs from one point were the
   * spokes of an umbrella: each twig has a knee, this share of its length off the straight
   * line, and a fork's twigs leave their branch one after another over this share of its end.
   * Its branches, where they are there from afar, have a knee likewise.
   */
  twigsCrook?: { by: number; leaveOver: number };
  /**
   * For a shrub's wood, seen at arm's length: each length of it, from stem to twig, runs along a
   * curve, its middle this share of its length off the straight line at most, and a twig's curve
   * brings it up into its rosette. (Straight, with one sharp knee to a twig, a bush's wood was "a
   * cage of wire".)
   */
  bows?: number;
}

/** A number from 0 to 1 that is a point's own: the same wherever it is asked, and no stream's. */
function ofItsOwn([x, y, z]: Triple, which: number): number {
  const mixed = Math.sin(x * 12.9898 + y * 51.431 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/** Which stretch of the strip of bark a length of wood shows: as much of it as it is long, from a place of its own. */
function barkOf(from: Triple, to: Triple): { barkStart: number; barkSpan: number } {
  const long = lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const barkSpan = Math.min(0.95, long / BARK_STRIP_IS_LONG);
  return { barkStart: ofItsOwn(from, 12) * (1 - barkSpan), barkSpan };
}

/** And of a twig's last length: the strip's own end, where its rings are fainter (leaf-atlas.ts). */
function barkOfATip(from: Triple, to: Triple): { barkStart: number; barkSpan: number } {
  const { barkSpan } = barkOf(from, to);
  return { barkStart: 1 - barkSpan, barkSpan };
}

const midway = (a: Triple, b: Triple, share: number): Triple => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];

/** A point so far along the curve from `from` to `to` that is drawn towards `towards` on its way. */
function onACurve(from: Triple, towards: Triple, to: Triple, share: number): Triple {
  const a = (1 - share) * (1 - share);
  const b = 2 * (1 - share) * share;
  const c = share * share;
  return [
    a * from[0] + b * towards[0] + c * to[0],
    a * from[1] + b * towards[1] + c * to[1],
    a * from[2] + b * towards[2] + c * to[2],
  ];
}

function meanOf(points: readonly Triple[]): Triple {
  const sum: [number, number, number] = [0, 0, 0];
  for (const [x, y, z] of points) {
    sum[0] += x;
    sum[1] += y;
    sum[2] += z;
  }
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
}

/** The things gathered by a key, in the order the keys were first met. */
function gathered<Thing>(things: readonly Thing[], keyOf: (thing: Thing) => number): Thing[][] {
  const groups = new Map<number, Thing[]>();
  for (const thing of things) {
    const key = keyOf(thing);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [thing]);
    else group.push(thing);
  }
  return [...groups.values()];
}

/**
 * The wood that carries a mound's rosettes: from each, a twig back to a fork it shares with its
 * neighbours; from each fork, a branch back to one of a few stems; and each stem down into the
 * ground by the mound's foot (or, for a tree's crown, back to the end of the limb that is its foot).
 * Twigs are there only close up, and grow out of the rosettes they carry as the eye comes near. The
 * stems are in the nearer shapes; so are the branches, every one close up and from a few steps the
 * lowest, each one straight length, which is what shows under a crown. From afar a bush whose heads
 * stand clear of the ground has each stem as one plain length into its head. (Until 7 December 2026
 * the branches too came only close up and from afar there was no wood: a bush with nothing behind
 * it was a crown in the air over stubs of stem, "the leaves look to be floating".)
 */
export function growWoodUnder(
  shrub: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  wood: Wood,
): void {
  const inside = wood.underItsLeaves ?? wood.shade;
  const round = Math.round(wood.twigGroups.round * Math.sqrt(grown));
  const up = Math.round(wood.twigGroups.up * Math.sqrt(grown));
  const roundTheFoot = ([x, , z]: Triple) => Math.atan2(z - foot[2], x - foot[0]) / FULL_TURN + 0.5;
  const upFromTheFoot = ([x, y, z]: Triple) =>
    Math.atan2(y - foot[1], lengthOfSides(x - foot[0], z - foot[2])) / (FULL_TURN / 4);
  const stem = (from: Triple, to: Triple, fromRadius: number, toRadius: number) => {
    // (its rings square to its own way: level, a branch that ran nearly level was a flat ribbon)
    const runs: Triple = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    return {
      from,
      to,
      fromRadius,
      toRadius,
      ...barkOf(from, to),
      shade: wood.shade,
      sides: 3,
      runs: { atFoot: runs, atTop: runs },
    };
  };

  /** The way from a point of the bush's wood in to its middle, and down. */
  const inAndDown = ([x, , z]: Triple): Triple => {
    const inwards = lengthOfSides(foot[0] - x, foot[2] - z) || 1;
    const length = lengthOfSides(1, DARK_UNDERNEATH.down);
    return [
      (foot[0] - x) / inwards / length,
      -DARK_UNDERNEATH.down / length,
      (foot[2] - z) / inwards / length,
    ];
  };

  // Wood along a curve from `from` to `to`, drawn towards `towards` on its way, in pieces that
  // meet ring to ring: each ring so far along it, so thick, and of its own colour if it has one.
  type Ring = readonly [share: number, radius: number, shade?: Triple];
  const bowed = (
    from: Triple,
    towards: Triple,
    to: Triple,
    rings: readonly Ring[],
    also: Partial<Parameters<PlantShape['addStem']>[0]>,
    ends: Partial<Parameters<PlantShape['addStem']>[0]> = {},
  ) => {
    const at = (share: number) => onACurve(from, towards, to, share);
    const runsAt = (share: number): Triple => [
      (1 - share) * (towards[0] - from[0]) + share * (to[0] - towards[0]),
      (1 - share) * (towards[1] - from[1]) + share * (to[1] - towards[1]),
      (1 - share) * (towards[2] - from[2]) + share * (to[2] - towards[2]),
    ];
    for (let ring = 1; ring < rings.length; ring++) {
      const [begins, fromRadius, shade = wood.shade] = rings[ring - 1];
      const [stops, toRadius, shadeAtTop = wood.shade] = rings[ring];
      shrub.addStem({
        from: at(begins),
        to: at(stops),
        fromRadius,
        toRadius,
        ...barkOf(at(begins), at(stops)),
        shade,
        shadeAtTop,
        sides: 3,
        runs: { atFoot: runsAt(begins), atTop: runsAt(stops) },
        darkTowards: { way: inAndDown(at((begins + stops) / 2)), by: DARK_UNDERNEATH.by },
        ...also,
        ...(stops === 1 ? ends : {}),
      });
    }
  };
  /** Rings at even steps, from one thickness and one colour to another. */
  const evenly = (
    fromRadius: number,
    toRadius: number,
    pieces: number,
    fromShade = wood.shade,
    toShade = wood.shade,
  ): Ring[] =>
    Array.from({ length: pieces + 1 }, (_, ring) => [
      ring / pieces,
      fromRadius + (toRadius - fromRadius) * (ring / pieces),
      midway(fromShade, toShade, ring / pieces),
    ]);
  /** A point for a curve from `from` to `to` to be drawn towards: off their middle by the wood's bow, each its own way, and a little up. */
  const bowsTowards = (from: Triple, to: Triple, bows: number): Triple => {
    const length = lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const [x, y, z] = midway(from, to, 0.5);
    return [
      x + (ofItsOwn(to, 9) - 0.5) * 2 * bows * length,
      y + (0.3 + 0.7 * ofItsOwn(to, 10)) * bows * length,
      z + (ofItsOwn(to, 11) - 0.5) * 2 * bows * length,
    ];
  };

  const twigGroups = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre) * up))),
  );
  const forks = twigGroups.map((group) =>
    midway(foot, meanOf(group.map(({ centre }) => centre)), wood.forksAt.twig),
  );
  const branchGroups = gathered(forks, (fork) =>
    Math.min(wood.branchGroups - 1, Math.floor(roundTheFoot(fork) * wood.branchGroups)),
  );
  const branchForks = branchGroups.map((group) => midway(foot, meanOf(group), wood.forksAt.branch));
  /** The forks of the lowest twigs, whose branches show under the crown. */
  const lowest = new Set(
    forks.filter((_, which) => upFromTheFoot(twigGroups[which][0].centre) * up < 1),
  );
  const branchForkOf = new Map<Triple, Triple>();
  branchGroups.forEach((group, which) => {
    for (const twigFork of group) branchForkOf.set(twigFork, branchForks[which]);
  });

  twigGroups.forEach((group, which) => {
    const fork = forks[which];
    for (const { centre, faces } of group) {
      // (a twig ends a little behind its rosette's middle, in the cup)
      const tip: Triple = [
        centre[0] - faces[0] * 0.01,
        centre[1] - faces[1] * 0.01,
        centre[2] - faces[2] * 0.01,
      ];
      const atKnee = (wood.thick.twig + wood.thick.tip) / 2;
      const throughIt = (by: number): Triple => [
        centre[0] + faces[0] * by,
        centre[1] + faces[1] * by,
        centre[2] + faces[2] * by,
      ];
      if (!wood.twigsTurnUp) {
        const end = throughIt(A_TREES_TWIG_GOES_THROUGH);
        const crook = wood.twigsCrook;
        if (crook === undefined) {
          shrub.addStem({ ...stem(fork, end, wood.thick.twig, 0), opensFrom: tip });
          continue;
        }
        const leavesAt = midway(
          fork,
          branchForkOf.get(fork) ?? fork,
          crook.leaveOver * ofItsOwn(tip, 0),
        );
        const aside =
          lengthOfSides(tip[0] - leavesAt[0], tip[1] - leavesAt[1], tip[2] - leavesAt[2]) *
          crook.by *
          2;
        const straight = midway(leavesAt, tip, 0.35 + 0.3 * ofItsOwn(tip, 1));
        const knee: Triple = [
          straight[0] + (ofItsOwn(tip, 2) - 0.5) * aside,
          straight[1] + (ofItsOwn(tip, 3) - 0.5) * aside,
          straight[2] + (ofItsOwn(tip, 4) - 0.5) * aside,
        ];
        // (a twig that climbs to the crown's top has the crown between it and an eye underneath,
        // and is one straight length: a third of the twigs, and an eighth of a near crown's triangles)
        if (upFromTheFoot(centre) > UNDER_A_CROWNS_TOP_ABOVE) {
          shrub.addStem({
            ...stem(leavesAt, end, wood.thick.twig, 0),
            opensFrom: tip,
          });
          continue;
        }
        shrub.addStem({
          ...stem(leavesAt, knee, wood.thick.twig, wood.thick.twig),
          opensFrom: tip,
        });
        shrub.addStem({ ...stem(knee, end, wood.thick.twig, 0), opensFrom: tip });
        continue;
      }
      // It comes up into its rosette along the rosette's own stalk: straight from the fork, a
      // bush's twigs were "a bundle of skewers".
      const length = lengthOfSides(tip[0] - fork[0], tip[1] - fork[1], tip[2] - fork[2]);
      const knee: Triple = [
        tip[0] - faces[0] * length * TWIG_TURNS_UP_OVER,
        tip[1] - faces[1] * length * TWIG_TURNS_UP_OVER,
        tip[2] - faces[2] * length * TWIG_TURNS_UP_OVER,
      ];
      if (wood.bows !== undefined) {
        // (in two pieces: a twig is as thick as a pencil, and a third piece to each was a third
        // more of a bush's triangles near the eye, for a curve that could not be told from this)
        const through = Math.min(TWIG_GOES_THROUGH.by, TWIG_GOES_THROUGH.ofItsLength * length);
        const bud = throughIt(through);
        const young = wood.youngShade ?? wood.shade;
        const drawsInFrom = Math.max(TWIG_DRAWS_IN.fromAtLeast, 1 - TWIG_DRAWS_IN.over / length);
        const drawsIn = onACurve(fork, knee, bud, drawsInFrom);
        bowed(
          fork,
          knee,
          bud,
          [
            [0, wood.thick.twig, inside],
            [drawsInFrom, wood.thick.tip, midway(inside, young, 0.25)],
            [1, 0, young],
          ],
          { opensFrom: tip },
          barkOfATip(drawsIn, bud),
        );
        continue;
      }
      shrub.addStem({ ...stem(fork, knee, wood.thick.twig, atKnee), opensFrom: tip });
      shrub.addStem({ ...stem(knee, tip, atKnee, wood.thick.tip), opensFrom: tip });
    }
  });
  // A length of wood that is there from afar: straight, or with a knee of its own if the
  // crown's wood is crooked. Near to, that knee is a bend, and the wood round.
  const fromAfar = (
    from: Triple,
    to: Triple,
    fromRadius: number,
    toRadius: number,
    shade = wood.shade,
  ) => {
    const crook = wood.twigsCrook;
    if (crook === undefined) {
      shrub.addStem({
        ...stem(from, to, fromRadius, toRadius),
        shade,
        shadeAtTop: wood.shade,
        drawnIn: 'the nearer shapes',
      });
      return;
    }
    const aside = lengthOfSides(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * crook.by * 2;
    const straight = midway(from, to, 0.4 + 0.25 * ofItsOwn(to, 5));
    const knee: Triple = [
      straight[0] + (ofItsOwn(to, 6) - 0.5) * aside,
      straight[1] + (ofItsOwn(to, 7) - 0.5) * aside,
      straight[2] + (ofItsOwn(to, 8) - 0.5) * aside,
    ];
    const atKnee = (fromRadius + toRadius) / 2;
    const itsKnee = midway(shade, wood.shade, 0.5);
    shrub.addStem({
      ...stem(from, knee, fromRadius, atKnee),
      shade,
      shadeAtTop: itsKnee,
      drawnIn: 'the full shape',
    });
    shrub.addStem({
      ...stem(knee, to, atKnee, toRadius),
      shade: itsKnee,
      shadeAtTop: wood.shade,
      drawnIn: 'the full shape',
    });
    // (a curve passes half way between its middle and what it is drawn towards: through the knee,
    // so that the branch is where it is from further off)
    const middle = midway(from, to, 0.5);
    const isRound = fromRadius >= A_CROWNS_WOOD.isRoundFrom;
    bowed(
      from,
      [2 * knee[0] - middle[0], 2 * knee[1] - middle[1], 2 * knee[2] - middle[2]],
      to,
      evenly(fromRadius, toRadius, A_CROWNS_WOOD.lengths + (isRound ? 1 : 0), shade),
      {
        drawnIn: 'the close-up',
        sides: isRound ? SIDES_OF_A_BOWED_STEM : 3,
        darkTowards: undefined,
      },
    );
  };
  branchGroups.forEach((group, which) => {
    const fork = branchForks[which];
    for (const twigFork of group) {
      if (wood.branchesFromAfar === true) {
        fromAfar(fork, twigFork, wood.thick.branch, wood.thick.twig);
      } else {
        if (wood.bows !== undefined) {
          const towards = bowsTowards(fork, twigFork, wood.bows);
          const isUnderTheRoof = upFromTheFoot(twigFork) > UNDER_THE_ROOF_ABOVE;
          bowed(
            fork,
            towards,
            twigFork,
            evenly(wood.thick.branch, wood.thick.twig, isUnderTheRoof ? 1 : 2, inside, inside),
            { drawnIn: 'the close-up', sides: SIDES_OF_A_BOWED_STEM },
          );
        } else {
          shrub.addStem({
            ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig),
            drawnIn: 'the close-up',
          });
        }
        // (every branch, bowed, in the full shape too was 1,300 triangles more to each bush of the
        // hedge, and 80 thousand to a frame)
        if (lowest.has(twigFork)) {
          shrub.addStem({
            ...stem(fork, twigFork, wood.thick.branch, wood.thick.twig),
            shade: inside,
            drawnIn: 'the full shape',
          });
        }
      }
    }
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    if (wood.stemsShowFromAfar === true) {
      // From afar, a stem is one plain length to its fork and one on into the middle of its head.
      const intoItsHead = meanOf(group);
      for (const drawnIn of ['the simpler shape', 'the furthest shape'] as const) {
        shrub.addStem({
          ...stem(inTheGround, fork, wood.thick.stem, wood.thick.branch),
          shadeAtTop: inside,
          drawnIn,
        });
        shrub.addStem({
          ...stem(fork, intoItsHead, wood.thick.branch, wood.thick.twig),
          shade: inside,
          drawnIn,
        });
      }
    }
    if (wood.branchesFromAfar === true) {
      fromAfar(inTheGround, fork, wood.thick.stem, wood.thick.branch, wood.shadeAtLimb);
    } else if (wood.bows !== undefined) {
      // (a stem comes up out of the ground steeply and leans over to its fork)
      const upright: Triple = [
        inTheGround[0] + (fork[0] - inTheGround[0]) * 0.3,
        inTheGround[1] + (fork[1] - inTheGround[1]) * 0.75,
        inTheGround[2] + (fork[2] - inTheGround[2]) * 0.3,
      ];
      const aside = bowsTowards(inTheGround, fork, wood.bows);
      const middle = midway(inTheGround, fork, 0.5);
      const towards: Triple = [
        upright[0] + aside[0] - middle[0],
        upright[1],
        upright[2] + aside[2] - middle[2],
      ];
      bowed(
        inTheGround,
        towards,
        fork,
        evenly(wood.thick.stem, wood.thick.branch, 3, wood.shade, inside),
        {
          drawnIn: 'the nearer shapes',
          sides: SIDES_OF_A_BOWED_STEM,
        },
      );
    } else {
      shrub.addStem({
        ...stem(inTheGround, fork, wood.thick.stem, wood.thick.branch),
        drawnIn: 'the nearer shapes',
      });
    }
  });
}
