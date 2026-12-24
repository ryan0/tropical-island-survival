import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from 'three';
import { clamp, lengthOfSides, mix, smoothstep } from '../core/maths';
import { seaConfig } from './sea-config';

// The breaking wave's front in cross-section, made ahead of time for the breaker's own mesh to
// read: where each place along the front lies at each stage of the wave's breaking, for waves
// from the softest to the heaviest.
//
// Distances are in wave heights: x is ahead of the crest, the way the wave travels; y is up from
// the wave's foot, and the crest stands at (0, 1).
//
// A cross-section is a path. It starts in the trough ahead of the wave and runs up the clear face.
// What it does from there is what tells one wave from another:
// - A heavy wave stands upright and throws a lip. The path goes out along the lip's underside to
//   its tip, round the tip, and back along its top to the crest. One rule shapes the lip: it is
//   water that leaves the crest at the wave's speed and falls freely. The water that left first has
//   gone furthest and fallen furthest, which makes the lip's top a parabola. Landed, it throws up a
//   white mass, as high as the wave and higher, which rolls on and settles (`splash`).
// - A soft wave throws nothing. Its face slopes at 30 to 50 degrees up to a round crest, and there
//   the water loses its hold and tumbles down the face as a roller: the path meets the roller's
//   toe, climbs its blunt front, and goes back over its top to the crest. The toe works its way
//   down until the whole front is white.
// - Between them a crumbling wave throws a small lip, which lands high on the wave's own face and
//   goes on down it as a roller.
// (How far down the white reaches, how steep the faces are and how thick the white lies on them are
// from photographs: docs/LOOK.md, "Waves from soft to heavy". The heaps of white water after are
// drawn by eye from the footage.)
//
// The picture also holds how far the wave has carried the water at each place along with it, for
// the ripples, which belong to the water. A swell passes under the water and leaves it behind. A
// wave about to throw a lip does not: the water ahead of it climbs the face, slower and slower, comes
// to rest against the crest, and goes out and down with the lip.
//
// And how far down the front from the crest each place lies, along the path, for the billows of white
// water: by the share of the way alone they were drawn out wherever the front was long.
//
// The picture holds, for each place and stage, the front of a wave that has stood up. How far a wave
// has stood up, and where its front goes over into the rest of the sea, is the mesh's shader's to
// say (breaker.vert.glsl). The shapes lie side by side, the softest on the left; the shader mixes the
// two nearest to how heavy the wave is (timing.glsl).

export interface BreakerShapes {
  readonly texture: DataTexture;
}

const { places, stages, firstStage, lastStage } = seaConfig.breakerShapes;
type Point = readonly [x: number, y: number];

// How the path's length is shared out among its parts: each ends at this share of the way along,
// and the lip's top (or the roller's) at the end.
const FACE_ENDS = 0.4;
const UNDERSIDE_ENDS = 0.62;
const TIP_ENDS = 0.74;

/** What the mesh's shader needs to know of the path and its timing (water-materials.ts). */
export const breakerPath = {
  faceEnds: FACE_ENDS,
  undersideEnds: UNDERSIDE_ENDS,
  tipEnds: TIP_ENDS,
  /**
   * The landed lip has become the white mass by this stage: quickly, for on the way the path
   * folds through itself.
   */
  burstFormedBy: 1.14,
  /** A soft wave's roller has come all the way down its face by this stage. */
  rollerDownBy: 2.2,
  /**
   * The hollow under a small lip fills in over so many stages after it lands. (Sooner, the change
   * from lip to roller stood on the crest as a cliff.)
   */
  lipFillsIn: 0.65,
};
/** Where the white mass is highest: the middle of what was the lip's tip. */
const PEAK_AT = (UNDERSIDE_ENDS + TIP_ENDS) / 2;

interface Shape {
  /** The foot of the face is this far ahead of the crest. */
  footAhead: number;
  /** The face curves up out of the trough, the flatter at first the greater this is. */
  flatness: number;
  /** How far the face is an upright, hollow one (1) and not a slope up to a round crest (0). */
  upright: number;
  /** How far below the trough the sea is drawn down before the wave, as the lip is thrown. */
  drawnDown: number;
  /**
   * The lip: how far ahead its tip has gone when it lands; how far it has fallen by then; and how
   * thick it is where it leaves the crest and at its tip, measured square to it. (Measured straight
   * down it came to an edge: the tip points steeply down, and was a third as thick as this.)
   */
  lip: { thrown: number; falls: number; atCrest: number; atTip: number };
  /** How much of the way the crest carries its water along with it before it breaks (0 to 1). */
  carries: number;
  /** The white mass where the lip lands goes no higher than this. */
  splashes: number;
  /**
   * The roller: at which stage it is there (every lip lands at stage 1: two shapes whose lips
   * landed at different stages folded through themselves when mixed; how soon that is, is
   * `stageOfLip`'s, breaker-front.glsl), how far down the face its toe is then (0 to 1), and how
   * thick it lies on the face when it has come right down. None for a wave whose lip falls clear.
   */
  roller: { from: number; toe: number; thick: number } | null;
}

/** The scale, from the softest to the heaviest: evenly spaced from 0 to 1. */
const SHAPES: readonly Shape[] = [
  // Soft: rounded, and white from the crest down.
  {
    footAhead: 1.25,
    flatness: 2.6,
    upright: 0,
    drawnDown: 0,
    lip: { thrown: 0, falls: 0, atCrest: 0, atTip: 0 },
    carries: 0,
    splashes: 0.9,
    roller: { from: 0, toe: 0, thick: 0.24 },
  },
  // Crumbling: a small lip, which lands high on the face.
  {
    footAhead: 0.95,
    flatness: 1.9,
    upright: 0.55,
    drawnDown: 0,
    lip: { thrown: 0.26, falls: 0.34, atCrest: 0.11, atTip: 0.08 },
    carries: 0.45,
    splashes: 0.95,
    roller: { from: 1, toe: 0.42, thick: 0.28 },
  },
  // Plunging: the lip falls to the foot of the face.
  {
    footAhead: 0.62,
    flatness: 1.5,
    upright: 1,
    drawnDown: 0,
    lip: { thrown: 0.5, falls: 0.9, atCrest: 0.17, atTip: 0.12 },
    carries: 1,
    splashes: 1.0,
    roller: null,
  },
  // Barrelling: it is thrown clear, and there is a tube behind it.
  {
    footAhead: 0.95,
    flatness: 1.5,
    upright: 1,
    drawnDown: 0.04,
    lip: { thrown: 0.95, falls: 0.92, atCrest: 0.19, atTip: 0.14 },
    carries: 1,
    splashes: 1.25,
    roller: null,
  },
  // Heavy: a ledge of water, thick to its tip, with the sea drawn down before it.
  {
    footAhead: 0.88,
    flatness: 1.8,
    upright: 1,
    drawnDown: 0.14,
    lip: { thrown: 1.15, falls: 1.04, atCrest: 0.34, atTip: 0.25 },
    carries: 1,
    splashes: 1.45,
    roller: null,
  },
];
/** For the shader: how many there are (water-materials.ts). */
export const breakerShapesOnScale = SHAPES.length;

// A wave's face has no edge at its foot: the trough ahead curves up into it. So the path runs in
// along the trough from this far ahead of the foot.
const RUN_IN = 1.0;
// A round crest: so far ahead of the crest and so far below it the slope of the face begins.
const ROUND_CREST = { ahead: 0.17, below: 0.11 };
// The white mass a landed lip throws up. It starts low, rises fast at first and slows to its highest,
// which it reaches at the stage `highestAt`, a second and more after the lip landed: so along a wave
// that breaks bit by bit it is a long wedge, low where the lip has just come down, as the footage has
// it. It has settled to `settlesTo` by `settledBy`. Its front runs on ahead of where the lip landed,
// from `frontAhead[0]` to `frontAhead[1]`.
const SPLASH = {
  startsAs: 0.22,
  highestAt: 1.95,
  settlesTo: 0.7,
  settledBy: 3.2,
  frontAhead: [0.1, 0.8],
} as const;
// A roller is so thick, as a share of its thickest, while its toe is still at the crest; its blunt
// front takes up this share of its length, and by the crest it has thinned to this much.
const ROLLER = { startsAs: 0.18, bluntOver: 0.24, atCrest: 0.12 };
// And it has settled into the same heap as a splash between these stages.
const ROLLER_SETTLES = [1.9, 2.9] as const;

// The crest begins to carry its water along at the stage `from`; and in a stage of the wave's
// breaking the wave goes so many of its own heights, before the lip is thrown and while it is in
// the air. (By the wave's speed and timing.glsl's stages: nearly the same for every size of wave.)
const CREST_CARRIES = { from: -0.8, aStageBefore: 4.5, aStageInTheAir: 1.65 };

function between(from: Point, to: Point, share: number): Point {
  return [mix(from[0], to[0], share), mix(from[1], to[1], share)];
}

/** The lip's top, `outAlong` it from the crest (0) to the tip (1), when it has gone `lipFall` of its way. */
function lipTop(outAlong: number, lipFall: number, { lip }: Shape): Point {
  // (it bulges forward a little before it falls)
  const bulge = 0.08 * Math.min(1, 4 * lip.thrown) * smoothstep(0, 0.2, lipFall);
  const tipAhead = bulge + lip.thrown * lipFall;
  return [tipAhead * outAlong, 1 - lip.falls * lipFall * lipFall * outAlong * outAlong];
}

/** The way the lip points there, of unit length: ahead, and more and more down. */
function lipHeading(outAlong: number, lipFall: number, shape: Shape): Point {
  const [tipAhead] = lipTop(1, lipFall, shape);
  const falls = 2 * shape.lip.falls * lipFall * lipFall * outAlong;
  const length = lengthOfSides(tipAhead, falls);
  return length < 1e-6 ? [1, 0] : [tipAhead / length, -falls / length];
}

function lipThickness(outAlong: number, lipFall: number, { lip }: Shape): number {
  // (the lip starts thin and thickens as it is thrown)
  const grown = 0.4 + 0.6 * smoothstep(0, 0.25, lipFall);
  return grown * mix(lip.atCrest, lip.atTip, outAlong);
}

function lipUnderside(outAlong: number, lipFall: number, shape: Shape): Point {
  const [x, y] = lipTop(outAlong, lipFall, shape);
  const [ahead, up] = lipHeading(outAlong, lipFall, shape);
  const thickness = lipThickness(outAlong, lipFall, shape);
  return [x + up * thickness - 0.03 * (1 - outAlong), y - ahead * thickness];
}

/** How far out along the lip a place on it lies, from the crest (0) to the tip (1); 0 off the lip. */
function outAlongLip(partWay: number): number {
  if (partWay < FACE_ENDS) return 0;
  if (partWay < UNDERSIDE_ENDS) return (partWay - FACE_ENDS) / (UNDERSIDE_ENDS - FACE_ENDS);
  if (partWay < TIP_ENDS) return 1;
  return (1 - partWay) / (1 - TIP_ENDS);
}

/** How high a sloping face with a round crest stands so far ahead of the crest. */
function slopeHeight(ahead: number, shape: Shape): number {
  if (ahead < ROUND_CREST.ahead) return 1 - ROUND_CREST.below * (ahead / ROUND_CREST.ahead) ** 2;
  const upIt = clamp(
    1 - (ahead - ROUND_CREST.ahead) / (startsAhead(shape) - ROUND_CREST.ahead),
    0,
    1,
  );
  return (1 - ROUND_CREST.below) * Math.pow(upIt, shape.flatness);
}
/** And how far ahead of the crest it is so high. */
function slopeAhead(height: number, shape: Shape): number {
  const upIt = Math.pow(clamp(height / (1 - ROUND_CREST.below), 0, 1), 1 / shape.flatness);
  return mix(startsAhead(shape), ROUND_CREST.ahead, upIt);
}
const startsAhead = ({ footAhead }: Shape) => footAhead + RUN_IN;

/** The clear face, from the trough (0) to where it ends, at `top` (1). */
function face(upTheFace: number, top: Point, drawnBy: number, shape: Shape): Point {
  const from = startsAhead(shape);
  // A quarter of an oval, flattened at its foot, stands upright under the crest...
  const turned = upTheFace * (Math.PI / 2);
  const hollow: Point = [
    from - (from - top[0]) * Math.sin(turned),
    top[1] * Math.pow(1 - Math.cos(turned), shape.flatness),
  ];
  // ...and a slope runs up to a round one.
  const ahead = mix(from, top[0], upTheFace);
  const slope: Point = [ahead, (slopeHeight(ahead, shape) * top[1]) / slopeHeight(top[0], shape)];
  const [x, y] = between(slope, hollow, shape.upright);
  return [x, y - drawnBy * Math.sin(Math.PI * upTheFace) ** 2];
}

/** The front of a wave that has stood up, `partWay` along its path, its lip having gone `lipFall` of its way. */
function standingFront(partWay: number, lipFall: number, shape: Shape): Point {
  if (partWay < FACE_ENDS) {
    const drawnBy = shape.drawnDown * (0.4 + 0.6 * lipFall);
    return face(partWay / FACE_ENDS, lipUnderside(0, lipFall, shape), drawnBy, shape);
  }
  if (partWay < UNDERSIDE_ENDS) return lipUnderside(outAlongLip(partWay), lipFall, shape);
  if (partWay < TIP_ENDS) {
    // Round the tip, from the underside to the top: half a circle as thick as the lip is there.
    const round = ((partWay - UNDERSIDE_ENDS) / (TIP_ENDS - UNDERSIDE_ENDS)) * Math.PI;
    const [topX, topY] = lipTop(1, lipFall, shape);
    const [ahead, up] = lipHeading(1, lipFall, shape);
    const radius = lipThickness(1, lipFall, shape) / 2;
    const outBy = radius * Math.sin(round);
    const underBy = radius * (1 + Math.cos(round));
    return [topX + ahead * outBy + up * underBy, topY + up * outBy - ahead * underBy];
  }
  return lipTop(outAlongLip(partWay), lipFall, shape);
}

/** The front of a wave with a roller on its face, whose toe has come `toeDown` of the way down it (0 to 1). */
function rollingFront(partWay: number, toeDown: number, thickest: number, shape: Shape): Point {
  const toeAhead = slopeAhead((1 - ROUND_CREST.below) * (1 - toeDown), shape);
  if (partWay < FACE_ENDS) {
    const ahead = mix(startsAhead(shape), toeAhead, partWay / FACE_ENDS);
    return [ahead, slopeHeight(ahead, shape)];
  }
  // Up the blunt front of the roller and back over it: the face itself, and the roller's thickness
  // square to it. (Its front takes many of the path's places, for there it turns.)
  const backOverIt = (partWay - FACE_ENDS) / (1 - FACE_ENDS);
  const ahead = toeAhead * (1 - Math.pow(backOverIt, 1.6));
  const step = 0.01;
  const rises =
    (slopeHeight(Math.max(ahead - step, 0), shape) - slopeHeight(ahead + step, shape)) /
    (ahead + step - Math.max(ahead - step, 0));
  const square = lengthOfSides(rises, 1);
  const blunt = Math.sqrt(smoothstep(0, ROLLER.bluntOver, backOverIt));
  const thins = mix(1, ROLLER.atCrest, smoothstep(ROLLER.bluntOver, 1, backOverIt));
  const thick = thickest * mix(ROLLER.startsAs, 1, toeDown) * blunt * thins;
  return [
    ahead + (rises / square) * thick,
    slopeHeight(ahead, shape) + (1 / square) * thick * (partWay < 1 ? 1 : 0),
  ];
}

/** How far the mass has risen towards its highest, 0 to 1: fast at first, as a thing thrown is. */
function thrownUp(crestStage: number): number {
  const sinceLanding = clamp((crestStage - 1) / (SPLASH.highestAt - 1), 0, 1);
  return 1 - (1 - sinceLanding) * (1 - sinceLanding);
}

/**
 * The white mass thrown up where the lip landed, at a stage after the landing; and what a roller
 * comes to at its wave's foot. The path goes up its front from the sea ahead of it, over its highest
 * point and down its rear to the crest.
 */
function splash(partWay: number, crestStage: number, { lip, splashes }: Shape): Point {
  const landedAhead = 0.08 + Math.max(lip.thrown, 0.42);
  const height =
    mix(SPLASH.startsAs, splashes, thrownUp(crestStage)) *
    mix(1, SPLASH.settlesTo, smoothstep(SPLASH.highestAt + 0.1, SPLASH.settledBy, crestStage));
  const peakAhead = 0.7 * landedAhead + 0.2 * smoothstep(1, 2.6, crestStage);
  const frontAhead =
    landedAhead + mix(SPLASH.frontAhead[0], SPLASH.frontAhead[1], smoothstep(1, 2.4, crestStage));
  if (partWay < PEAK_AT) {
    // (its front rises steeply out of the sea and rounds over)
    const up = (partWay / PEAK_AT) * (Math.PI / 2);
    return [peakAhead + (frontAhead - peakAhead) * Math.cos(up), height * Math.sin(up)];
  }
  const down = (partWay - PEAK_AT) / (1 - PEAK_AT);
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * down);
  return [peakAhead * (1 - down), mix(height, 1, eased)];
}

/** Where a place on the front of a wave of one of the shapes lies, at a stage of its breaking. */
function frontOfShape(partWay: number, crestStage: number, shape: Shape): Point {
  const { roller } = shape;
  if (roller === null) {
    if (crestStage <= 1) return standingFront(partWay, clamp(crestStage, 0, 1), shape);
    // The landed lip bursts into the white mass.
    return between(
      standingFront(partWay, 1, shape),
      splash(partWay, crestStage, shape),
      smoothstep(1, breakerPath.burstFormedBy, crestStage),
    );
  }
  // How far down the roller's toe is: a small lip lands on the face, and goes on from there.
  const comesDown = clamp(
    (crestStage - roller.from) / (breakerPath.rollerDownBy - roller.from),
    0,
    1,
  );
  // (nothing stands on the crest before it breaks)
  const thickest = roller.thick * smoothstep(roller.from - 0.1, roller.from + 0.3, crestStage);
  const rolling = rollingFront(partWay, mix(roller.toe, 1, comesDown), thickest, shape);
  const tumbling =
    roller.from === 0
      ? rolling
      : between(
          standingFront(partWay, clamp(crestStage / roller.from, 0, 1), shape),
          rolling,
          smoothstep(roller.from, roller.from + breakerPath.lipFillsIn, crestStage),
        );
  const settled = smoothstep(ROLLER_SETTLES[0], ROLLER_SETTLES[1], crestStage);
  return settled === 0 ? tumbling : between(tumbling, splash(partWay, crestStage, shape), settled);
}

/**
 * Where a place on the front lies: `partWay` along the path from the trough ahead (0) to the
 * crest (1), at a stage of the wave's breaking, for a wave so heavy (0 to 1).
 */
export function frontPoint(partWay: number, crestStage: number, heaviness: number): Point {
  const onScale = clamp(heaviness, 0, 1) * (SHAPES.length - 1);
  const softer = Math.min(Math.floor(onScale), SHAPES.length - 2);
  return between(
    frontOfShape(partWay, crestStage, SHAPES[softer]),
    frontOfShape(partWay, crestStage, SHAPES[softer + 1]),
    onScale - softer,
  );
}

/**
 * How far the crest has carried its water by a stage, in wave heights: from a second or so before
 * the lip is thrown, gathering way until the water there goes as fast as the wave does; and until the
 * lip has landed.
 */
function carriedByCrest(crestStage: number): number {
  const { from, aStageBefore, aStageInTheAir } = CREST_CARRIES;
  const before = clamp(crestStage - from, 0, -from);
  const inTheAir = clamp(crestStage, 0, breakerPath.burstFormedBy);
  return (aStageBefore * before * before) / (-2 * from) + aStageInTheAir * inTheAir;
}

/** How long the front is from its foot to each place on it, along the path, in wave heights. */
function lengthsAlong(front: readonly Point[]): number[] {
  const lengthTo = [0];
  for (let place = 1; place < front.length; place++) {
    const [x, y] = front[place];
    const [lastX, lastY] = front[place - 1];
    lengthTo.push(lengthTo[place - 1] + lengthOfSides(x - lastX, y - lastY));
  }
  return lengthTo;
}

/**
 * How far the wave has carried the water at each place along its front, in wave heights: how much
 * further out to sea than by its place alone that water's ripples are to be read. The ripples lie
 * evenly along the path, from the still water ahead to what the crest took up and the lip's tip
 * now has; and evenly back from there to the crest, where the water that is left behind begins.
 */
function carriedAlongFront(
  front: readonly Point[],
  lengthTo: readonly number[],
  crestStage: number,
  carries: number,
): number[] {
  const climb = seaConfig.ripplesClimb;
  const tip = Math.round(PEAK_AT * (front.length - 1));
  const toTip = lengthTo[tip];
  const fromTip = Math.max(lengthTo[front.length - 1] - toTip, 1e-3);
  const byPlaceAlone = ([x, y]: Point) => x - climb * y;
  const atFoot = byPlaceAlone(front[0]);
  const atCrest = byPlaceAlone(front[front.length - 1]);
  const atTip = atCrest - carries * carriedByCrest(crestStage);
  return front.map((point, place) => {
    const ripplesFrom =
      place <= tip
        ? mix(atFoot, atTip, lengthTo[place] / toTip)
        : mix(atTip, atCrest, (lengthTo[place] - toTip) / fromTip);
    return byPlaceAlone(point) - ripplesFrom;
  });
}

/** The stage a row of the picture is for. */
function stageOfRow(row: number): number {
  return firstStage + ((row + 0.5) / stages) * (lastStage - firstStage);
}

export function createBreakerShapes(): BreakerShapes {
  const wide = SHAPES.length * places;
  const halves = new Uint16Array(wide * stages * 4);
  for (let row = 0; row < stages; row++) {
    const crestStage = stageOfRow(row);
    SHAPES.forEach((shape, column) => {
      const front = Array.from({ length: places }, (_, place) =>
        frontOfShape(place / (places - 1), crestStage, shape),
      );
      const lengthTo = lengthsAlong(front);
      const carried = carriedAlongFront(front, lengthTo, crestStage, shape.carries);
      front.forEach((point, place) => {
        const dot = (row * wide + column * places + place) * 4;
        halves[dot] = DataUtils.toHalfFloat(point[0]);
        halves[dot + 1] = DataUtils.toHalfFloat(point[1]);
        halves[dot + 2] = DataUtils.toHalfFloat(carried[place]);
        halves[dot + 3] = DataUtils.toHalfFloat(lengthTo[places - 1] - lengthTo[place]);
      });
    });
  }
  const texture = new DataTexture(halves, wide, stages, RGBAFormat, HalfFloatType);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture };
}
