import { FULL_TURN, lengthOfSides, type Triple } from '../../core/maths';
import { BARK_STRIP_IS_LONG } from './leaf-atlas';
import type { SprigPlace } from './leaf-masses';
import type { PlantShape, Stem } from './plant-shape';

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
interface WoodUnderRosettes {
  twigGroups: { round: number; up: number };
  branchGroups: number;
  forksAt: { branch: number; twig: number };
  /** Its colour, as a multiple of the atlas's bark, which is a tan. */
  shade: Triple;
}

/** The wood of a shrub, seen at arm's length: every length of it runs along a curve, and its twigs turn up into their rosettes along the rosettes' stalks. */
export interface ShrubsWood extends WoodUnderRosettes {
  /** How thick each length is (its radius, m); `tip` is where a twig begins to draw in. */
  thick: { stem: number; branch: number; twig: number; tip: number };
  /** The colour of the last stretch of a twig, still green under the leaves it carries. As the rest if left out. */
  youngShade?: Triple;
  /**
   * For a bush whose leaves close over its wood: its colour in there, where little light comes.
   * Its branches and twigs have it, but for a twig's last stretch, and a stem goes over to it on
   * its way up. As the rest if left out.
   */
  underItsLeaves?: Triple;
  /** A stem enters the ground this far below it, and this share of the way in towards the mound's foot. */
  rootedBelow: number;
  footInwards: number;
  /** Whether its stems are drawn from afar: for a bush whose heads stand clear of the ground on bare wood. */
  stemsShowFromAfar?: boolean;
  /**
   * The middle of each length's curve is this share of its length off the straight line at most.
   * (Straight, with one sharp knee to a twig, a bush's wood was "a cage of wire".)
   */
  bows: number;
}

/**
 * The wood of a tree's crown, which is looked up into from metres off: its branches are there from
 * afar, as its stems are, and not only close up. (With its branches there only close up, its
 * rosettes hung in the sky.)
 */
export interface CrownsWood extends WoodUnderRosettes {
  thick: { stem: number; branch: number; twig: number };
  /**
   * Its colour where it leaves its limb, which wears bark of its own picture: in one grey from
   * there on, a brown limb ended in "angular grey pipes".
   */
  shadeAtLimb?: Triple;
  /**
   * Straight twigs from one point, seen from underneath, were the spokes of an umbrella: each twig
   * has a knee, this share of its length off the straight line, and a fork's twigs leave their
   * branch one after another over this share of its end. Its branches and stems have a knee likewise.
   */
  crooks: { by: number; leaveOver: number };
}

/** A number from 0 to 1 that is a point's own: the same wherever it is asked, and no stream's. */
function ofItsOwn([x, y, z]: Triple, which: number): number {
  const mixed = Math.sin(x * 12.9898 + y * 51.431 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

const between = (a: Triple, b: Triple): number =>
  lengthOfSides(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/**
 * Where along the strip of bark each point of a run of wood reads it: as much of the strip as the
 * run is long, up it or back down it, so that two lengths of the run read it alike where they meet
 * and share their corners there. A run begins at a place of its own; one that ends in a rosette
 * ends at the strip's end, where its rings are fainter (leaf-atlas.ts).
 */
function alongTheBark(points: readonly Triple[], endsInARosette = false): number[] {
  const inTurn = endsInARosette ? [...points].reverse() : points;
  const spans = inTurn
    .slice(1)
    .map((to, before) => Math.min(0.95, between(inTurn[before], to) / BARK_STRIP_IS_LONG));
  const itsOwn = ofItsOwn(points[0], 12) * (1 - spans[0]);
  // (of several lengths the first goes back down the strip, and turns where the rings are strong:
  // turning at the faint end, a stem had none where it comes out of the ground)
  const reads = [endsInARosette ? 1 : spans.length === 1 ? itsOwn : itsOwn + spans[0]];
  for (const span of spans) {
    const last = reads[reads.length - 1];
    // (a length too long for what is left either way goes where most is left: squeezed into the
    // faint end, the twigs before one's face had no rings at all)
    const goesUp = last < 0.5 || (!endsInARosette && last + span <= 1);
    reads.push(goesUp ? Math.min(1, last + span) : Math.max(0, last - span));
  }
  return endsInARosette ? reads.reverse() : reads;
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

/** One ring of a run of wood: where it is and which way the wood runs there, how thick, and its colour. */
interface Ring {
  at: Triple;
  runs: Triple;
  radius: number;
  shade: Triple;
}

type HowLaid = Partial<Pick<Stem, 'drawnIn' | 'opensFrom' | 'sides'>> & {
  endsInARosette?: boolean;
  /** Its side turned in to this point of the ground, and down, is dark: for wood under a roof of leaves. */
  darkTowards?: Triple;
};

/** The way from a point of a bush's wood in to the bush's middle, and down. */
function inAndDown([x, , z]: Triple, foot: Triple): Triple {
  const inwards = lengthOfSides(foot[0] - x, foot[2] - z) || 1;
  const length = lengthOfSides(1, DARK_UNDERNEATH.down);
  return [
    (foot[0] - x) / inwards / length,
    -DARK_UNDERNEATH.down / length,
    (foot[2] - z) / inwards / length,
  ];
}

/**
 * Lays wood from ring to ring. Two lengths that meet have the one ring between them, alike in
 * everything, so that its corners are drawn once and no seam shows there.
 */
function lay(
  shape: PlantShape,
  rings: readonly Ring[],
  { endsInARosette, darkTowards, ...how }: HowLaid,
): void {
  const reads = alongTheBark(
    rings.map(({ at }) => at),
    endsInARosette,
  );
  for (let next = 1; next < rings.length; next++) {
    const [foot, top] = [rings[next - 1], rings[next]];
    shape.addStem({
      from: foot.at,
      to: top.at,
      fromRadius: foot.radius,
      toRadius: top.radius,
      bark: { atFoot: reads[next - 1], atTop: reads[next] },
      shade: foot.shade,
      shadeAtTop: top.shade,
      sides: 3,
      runs: { atFoot: foot.runs, atTop: top.runs },
      darkTowards:
        darkTowards === undefined
          ? undefined
          : {
              atFoot: inAndDown(foot.at, darkTowards),
              atTop: inAndDown(top.at, darkTowards),
              by: DARK_UNDERNEATH.by,
            },
      ...how,
    });
  }
}

const way = (from: Triple, to: Triple): Triple => [
  to[0] - from[0],
  to[1] - from[1],
  to[2] - from[2],
];

/** Rings along the curve from `from` to `to` that is drawn towards `towards`, each so far along it. */
function ringsOnACurve(
  from: Triple,
  towards: Triple,
  to: Triple,
  rings: readonly (readonly [share: number, radius: number, shade: Triple])[],
): Ring[] {
  return rings.map(([share, radius, shade]) => ({
    at: onACurve(from, towards, to, share),
    runs: midway(way(from, towards), way(towards, to), share),
    radius,
    shade,
  }));
}

/** Rings at even steps along that curve, from one thickness and one colour to another. */
const ringsAtEvenSteps = (
  [from, towards, to]: readonly [Triple, Triple, Triple],
  [fromRadius, toRadius]: readonly [number, number],
  [fromShade, toShade]: readonly [Triple, Triple],
  pieces: number,
): Ring[] =>
  ringsOnACurve(
    from,
    towards,
    to,
    Array.from({ length: pieces + 1 }, (_, ring) => [
      ring / pieces,
      fromRadius + (toRadius - fromRadius) * (ring / pieces),
      midway(fromShade, toShade, ring / pieces),
    ]),
  );

/** The rings of wood that runs straight from point to point: at a knee, square to the way half between the two. */
function ringsThrough(
  points: readonly Triple[],
  radii: readonly number[],
  shades: readonly Triple[],
): Ring[] {
  const ways = points.slice(1).map((to, before) => {
    const [x, y, z] = way(points[before], to);
    const length = lengthOfSides(x, y, z) || 1;
    return [x / length, y / length, z / length] as const;
  });
  return points.map((at, which) => {
    const [x, y, z] = ways[Math.max(0, which - 1)];
    const [nextX, nextY, nextZ] = ways[Math.min(ways.length - 1, which)];
    return {
      at,
      runs: [x + nextX, y + nextY, z + nextZ],
      radius: radii[which],
      shade: shades[which],
    };
  });
}

/** How far round a foot and how far up from it a point lies, each as a share of the whole way. */
const roundTheFoot = ([x, , z]: Triple, foot: Triple) =>
  Math.atan2(z - foot[2], x - foot[0]) / FULL_TURN + 0.5;
const upFromTheFoot = ([x, y, z]: Triple, foot: Triple) =>
  Math.atan2(y - foot[1], lengthOfSides(x - foot[0], z - foot[2])) / (FULL_TURN / 4);

/** A fork that bears some twigs, each with its rosette; and one of the lowest, whose branch shows under the crown. */
interface Fork {
  at: Triple;
  rosettes: readonly SprigPlace[];
  isLowest: boolean;
}

/** A fork that bears some of those, at the end of a stem. */
interface StemsFork {
  at: Triple;
  forks: readonly Fork[];
}

/**
 * Where the wood forks that carries some rosettes: they are gathered by where they lie round the
 * foot and how high, and those groups again.
 */
function forksUnder(
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  { twigGroups, branchGroups, forksAt }: WoodUnderRosettes,
): StemsFork[] {
  const round = Math.round(twigGroups.round * Math.sqrt(grown));
  const up = Math.round(twigGroups.up * Math.sqrt(grown));
  const forks = gathered(
    rosettes,
    ({ centre }) =>
      Math.min(round - 1, Math.floor(roundTheFoot(centre, foot) * round)) * 16 +
      Math.min(up - 1, Math.max(0, Math.floor(upFromTheFoot(centre, foot) * up))),
  ).map((group): Fork => ({
    at: midway(foot, meanOf(group.map(({ centre }) => centre)), forksAt.twig),
    rosettes: group,
    isLowest: upFromTheFoot(group[0].centre, foot) * up < 1,
  }));
  return gathered(forks, ({ at }) =>
    Math.min(branchGroups - 1, Math.floor(roundTheFoot(at, foot) * branchGroups)),
  ).map((group) => ({
    at: midway(foot, meanOf(group.map(({ at }) => at)), forksAt.branch),
    forks: group,
  }));
}

/** A point so far beyond a rosette's middle along the way it faces (m), or, below nought, behind it. */
const beyond = ({ centre, faces }: SprigPlace, by: number): Triple => [
  centre[0] + faces[0] * by,
  centre[1] + faces[1] * by,
  centre[2] + faces[2] * by,
];
/** A twig is shut at a point a little behind its rosette's middle, in the cup (m). */
const SHUT_BEHIND = -0.01;

/**
 * The wood that carries a mound's rosettes: from each, a twig back to a fork it shares with its
 * neighbours; from each fork, a branch back to one of a few stems; and each stem down into the
 * ground by the mound's foot. Twigs are there only close up, and grow out of the rosettes they carry
 * as the eye comes near. The stems are in the nearer shapes; so are the branches, every one close up
 * and from a few steps the lowest, each one straight length, which is what shows under a crown. From
 * afar a bush whose heads stand clear of the ground has each stem as one plain length into its head.
 * (Until 7 December 2026 the branches too came only close up and from afar there was no wood: a bush
 * with nothing behind it was a crown in the air over stubs of stem, "the leaves look to be floating".)
 */
export function growShrubsWood(
  shrub: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  grown: number,
  wood: ShrubsWood,
): void {
  const { thick, shade } = wood;
  const inside = wood.underItsLeaves ?? shade;
  const young = wood.youngShade ?? shade;

  /** A point for a curve from `from` to `to` to be drawn towards: off their middle by the wood's bow, each its own way, and a little up. */
  const bowsTowards = (from: Triple, to: Triple): Triple => {
    const bow = wood.bows * between(from, to);
    const [x, y, z] = midway(from, to, 0.5);
    return [
      x + (ofItsOwn(to, 9) - 0.5) * 2 * bow,
      y + (0.3 + 0.7 * ofItsOwn(to, 10)) * bow,
      z + (ofItsOwn(to, 11) - 0.5) * 2 * bow,
    ];
  };

  function growTwig(fork: Triple, rosette: SprigPlace): void {
    // It comes up into its rosette along the rosette's own stalk: straight from the fork, a
    // bush's twigs were "a bundle of skewers".
    const { faces } = rosette;
    const tip = beyond(rosette, SHUT_BEHIND);
    const length = between(fork, tip);
    const turnsUpAt: Triple = [
      tip[0] - faces[0] * length * TWIG_TURNS_UP_OVER,
      tip[1] - faces[1] * length * TWIG_TURNS_UP_OVER,
      tip[2] - faces[2] * length * TWIG_TURNS_UP_OVER,
    ];
    // (in two pieces: a twig is as thick as a pencil, and a third piece to each was a third
    // more of a bush's triangles near the eye, for a curve that could not be told from this)
    const bud = beyond(
      rosette,
      Math.min(TWIG_GOES_THROUGH.by, TWIG_GOES_THROUGH.ofItsLength * length),
    );
    const drawsInFrom = Math.max(TWIG_DRAWS_IN.fromAtLeast, 1 - TWIG_DRAWS_IN.over / length);
    lay(
      shrub,
      ringsOnACurve(fork, turnsUpAt, bud, [
        [0, thick.twig, inside],
        [drawsInFrom, thick.tip, midway(inside, young, 0.25)],
        [1, 0, young],
      ]),
      { opensFrom: tip, endsInARosette: true, darkTowards: foot },
    );
  }

  function growBranch(from: Triple, { at, isLowest }: Fork): void {
    const isUnderTheRoof = upFromTheFoot(at, foot) > UNDER_THE_ROOF_ABOVE;
    lay(
      shrub,
      ringsAtEvenSteps(
        [from, bowsTowards(from, at), at],
        [thick.branch, thick.twig],
        [inside, inside],
        isUnderTheRoof ? 1 : 2,
      ),
      { drawnIn: 'the close-up', sides: SIDES_OF_A_BOWED_STEM, darkTowards: foot },
    );
    // (every branch, bowed, in the full shape too was 1,300 triangles more to each bush of the
    // hedge, and 80 thousand to a frame)
    if (!isLowest) return;
    lay(shrub, ringsThrough([from, at], [thick.branch, thick.twig], [inside, inside]), {
      drawnIn: 'the full shape',
    });
  }

  function growStem({ at: fork, forks }: StemsFork): void {
    const inTheGround: Triple = [
      fork[0] + (foot[0] - fork[0]) * (1 - wood.footInwards),
      foot[1] - wood.rootedBelow,
      fork[2] + (foot[2] - fork[2]) * (1 - wood.footInwards),
    ];
    if (wood.stemsShowFromAfar === true) {
      // From afar, a stem is one plain length to its fork and one on into the middle of its head.
      const intoItsHead = meanOf(forks.map(({ at }) => at));
      const plain = ringsThrough(
        [inTheGround, fork, intoItsHead],
        [thick.stem, thick.branch, thick.twig],
        [shade, inside, inside],
      );
      for (const drawnIn of ['the simpler shape', 'the furthest shape'] as const) {
        lay(shrub, plain, { drawnIn });
      }
    }
    // (a stem comes up out of the ground steeply and leans over to its fork)
    const upright: Triple = [
      inTheGround[0] + (fork[0] - inTheGround[0]) * 0.3,
      inTheGround[1] + (fork[1] - inTheGround[1]) * 0.75,
      inTheGround[2] + (fork[2] - inTheGround[2]) * 0.3,
    ];
    const aside = bowsTowards(inTheGround, fork);
    const middle = midway(inTheGround, fork, 0.5);
    lay(
      shrub,
      ringsAtEvenSteps(
        [
          inTheGround,
          [upright[0] + aside[0] - middle[0], upright[1], upright[2] + aside[2] - middle[2]],
          fork,
        ],
        [thick.stem, thick.branch],
        [shade, inside],
        3,
      ),
      { drawnIn: 'the nearer shapes', sides: SIDES_OF_A_BOWED_STEM, darkTowards: foot },
    );
  }

  const stems = forksUnder(rosettes, foot, grown, wood);
  for (const { forks } of stems) {
    for (const fork of forks) for (const rosette of fork.rosettes) growTwig(fork.at, rosette);
  }
  for (const stem of stems) {
    for (const fork of stem.forks) growBranch(stem.at, fork);
    growStem(stem);
  }
}

/**
 * The wood that carries a tree's crown: twigs, branches and stems as a shrub's, back to the end of
 * the limb that bears them (`foot`).
 */
export function growCrownsWood(
  crown: PlantShape,
  rosettes: readonly SprigPlace[],
  foot: Triple,
  wood: CrownsWood,
): void {
  const { thick, shade, crooks } = wood;

  /** A point off the straight line, `by` of the way's length at most, some way along it; `salt` tells one use from another. */
  const kneeOf = (from: Triple, to: Triple, along: readonly [number, number], salt: number) => {
    const aside = between(from, to) * crooks.by * 2;
    const [x, y, z] = midway(from, to, along[0] + along[1] * ofItsOwn(to, salt));
    return [
      x + (ofItsOwn(to, salt + 1) - 0.5) * aside,
      y + (ofItsOwn(to, salt + 2) - 0.5) * aside,
      z + (ofItsOwn(to, salt + 3) - 0.5) * aside,
    ] as const;
  };

  function growTwig(fork: Triple, branchFork: Triple, rosette: SprigPlace): void {
    const tip = beyond(rosette, SHUT_BEHIND);
    const end = beyond(rosette, A_TREES_TWIG_GOES_THROUGH);
    const leavesAt = midway(fork, branchFork, crooks.leaveOver * ofItsOwn(tip, 0));
    // (a twig that climbs to the crown's top has the crown between it and an eye underneath,
    // and is one straight length: a third of the twigs, and an eighth of a near crown's triangles)
    const isStraight = upFromTheFoot(rosette.centre, foot) > UNDER_A_CROWNS_TOP_ABOVE;
    const rings = isStraight
      ? ringsThrough([leavesAt, end], [thick.twig, 0], [shade, shade])
      : ringsThrough(
          [leavesAt, kneeOf(leavesAt, tip, [0.35, 0.3], 1), end],
          [thick.twig, thick.twig, 0],
          [shade, shade, shade],
        );
    lay(crown, rings, { opensFrom: tip });
  }

  /** A length of wood that is there from afar, with a knee of its own; near to, that knee is a bend, and the wood round. */
  function growLength(
    from: Triple,
    to: Triple,
    radii: readonly [number, number],
    shadeAtFoot: Triple,
  ): void {
    const knee = kneeOf(from, to, [0.4, 0.25], 5);
    lay(
      crown,
      ringsThrough(
        [from, knee, to],
        [radii[0], (radii[0] + radii[1]) / 2, radii[1]],
        [shadeAtFoot, midway(shadeAtFoot, shade, 0.5), shade],
      ),
      { drawnIn: 'the full shape' },
    );
    // (a curve passes half way between its middle and what it is drawn towards: through the knee,
    // so that the branch is where it is from further off)
    const middle = midway(from, to, 0.5);
    const isRound = radii[0] >= A_CROWNS_WOOD.isRoundFrom;
    lay(
      crown,
      ringsAtEvenSteps(
        [from, [2 * knee[0] - middle[0], 2 * knee[1] - middle[1], 2 * knee[2] - middle[2]], to],
        radii,
        [shadeAtFoot, shade],
        A_CROWNS_WOOD.lengths + (isRound ? 1 : 0),
      ),
      { drawnIn: 'the close-up', sides: isRound ? SIDES_OF_A_BOWED_STEM : 3 },
    );
  }

  const stems = forksUnder(rosettes, foot, 1, wood);
  for (const { at: branchFork, forks } of stems) {
    for (const fork of forks) {
      for (const rosette of fork.rosettes) growTwig(fork.at, branchFork, rosette);
    }
  }
  for (const { at: branchFork, forks } of stems) {
    for (const fork of forks) {
      growLength(branchFork, fork.at, [thick.branch, thick.twig], shade);
    }
    growLength(foot, branchFork, [thick.stem, thick.branch], wood.shadeAtLimb ?? shade);
  }
}
