import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from 'three';
import { lipDrops } from 'virtual:wave-timing';
import { clamp, mix, smoothstep } from '../core/maths';
import { seaConfig } from './sea-config';

// The breaking wave's front in cross-section, made ahead of time for the breaker's own mesh to
// read: where each place along the front lies at each stage of the wave's breaking.
//
// A cross-section is a path. It starts in the trough ahead of the wave, runs up the hollow face
// to where the lip leaves it, out along the lip's underside to its tip, round the tip, and back
// along the lip's top to the crest. So the lip has two sides and a thickness.
//
// Distances are in wave heights: x is ahead of the crest, the way the wave travels; y is up from
// the wave's foot, and the crest stands at (0, 1).
//
// One rule shapes the lip: it is water that leaves the crest at the wave's speed and falls
// freely. The water that left first has gone furthest and fallen furthest, which makes the lip's
// top a parabola, and its tip has dropped LIP_DROPS of the wave's height when it lands (so the
// fall takes as long as timing.glsl's lipFallSeconds).
//
// Once the lip has landed it throws up a white mass, as high as the wave and higher, ahead of the
// crest, which rolls on and settles (`burst`). No rule gives that its shape: it is drawn by eye
// from the footage.
//
// The picture also holds how far the wave has carried the water at each place along with it, for
// the ripples, which belong to the water. A swell passes under the water and leaves it behind. A
// wave about to break does not: the water ahead of it climbs the face, slower and slower, comes to
// rest against the crest, and goes out and down with the lip.
//
// And how far down the front from the crest each place lies, along the path, for the billows of white
// water: by the share of the way alone they were drawn out wherever the front was long.
//
// The picture holds, for each place and stage, the front of a wave that has stood up and throws a
// full lip. How far a wave has stood up, and where its front goes over into the rest of the sea,
// is the mesh's shader's to say (breaker.vert.glsl). The picture's left half is for a wave that is
// not hollow, its right half for one as hollow as they come; the shader mixes the two.

export interface BreakerShapes {
  readonly texture: DataTexture;
}

const { places, stages, firstStage, lastStage } = seaConfig.breakerShapes;
type Point = readonly [x: number, y: number];

// How the path's length is shared out among its parts: each ends at this share of the way along,
// and the lip's top at the end.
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
};
/** Where the white mass is highest: the middle of what was the lip's tip. */
const PEAK_AT = (UNDERSIDE_ENDS + TIP_ENDS) / 2;

// The foot of the face is this far ahead of the crest, and further for a hollow wave.
const FOOT_AHEAD = { plain: 0.62, hollow: 0.95 };
// A wave's face has no edge at its foot: the trough ahead curves up into it. So the path runs in
// along the trough from `runIn` ahead of the foot, and curves up from there, the flatter at first
// the greater `flatness`.
const RUN_IN = { runIn: 1.0, flatness: 1.5 };
// How far ahead the lip's tip has gone when it lands, for a plain wave and a hollow one.
const LIP_THROWN = { plain: 0.5, hollow: 0.95 };
// The lip is this thick where it leaves the crest and at its tip, measured square to it. (Measured
// straight down it came to an edge: the tip points steeply down, and was a third as thick as this.)
const LIP_THICKNESS = { atCrest: 0.18, atTip: 0.13 };
// The white mass a landed lip throws up. It is thrown up: it starts low, rises fast at first and
// slows to its highest (for a plain wave and a hollow one), which it reaches at the stage
// `highestAt`, a second and more after the lip landed: so along a wave that breaks bit by bit it is
// a long wedge, low where the lip has just come down, as the footage has it. It has
// settled to `settlesTo` by `settledBy`. Its front runs on ahead of where the lip landed, from
// `frontAhead[0]` to `frontAhead[1]`.
const BURST = {
  startsAs: 0.22,
  highest: { plain: 1.0, hollow: 1.25 },
  highestAt: 1.95,
  settlesTo: 0.7,
  settledBy: 3.2,
  frontAhead: [0.3, 0.8],
} as const;

// The crest begins to carry its water along at the stage `from`; and in a stage of the wave's
// breaking the wave goes so many of its own heights, before the lip is thrown and while it is in
// the air. (By the wave's speed and timing.glsl's stages: nearly the same for every size of wave.)
const CREST_CARRIES = { from: -0.8, aStageBefore: 4.5, aStageInTheAir: 1.65 };

function between(from: Point, to: Point, share: number): Point {
  return [mix(from[0], to[0], share), mix(from[1], to[1], share)];
}

/** The lip's top, `outAlong` it from the crest (0) to the tip (1), when it has fallen `lipFall` of its fall. */
function lipTop(outAlong: number, lipFall: number, hollowness: number): Point {
  const thrown = mix(LIP_THROWN.plain, LIP_THROWN.hollow, hollowness) * lipFall;
  // (it bulges forward a little before it falls)
  const tipAhead = 0.08 * smoothstep(0, 0.2, lipFall) + thrown;
  return [tipAhead * outAlong, 1 - lipDrops() * lipFall * lipFall * outAlong * outAlong];
}

/** The way the lip points there, of unit length: ahead, and more and more down. */
function lipHeading(outAlong: number, lipFall: number, hollowness: number): Point {
  const [tipAhead] = lipTop(1, lipFall, hollowness);
  const falls = 2 * lipDrops() * lipFall * lipFall * outAlong;
  const length = Math.hypot(tipAhead, falls);
  return length < 1e-6 ? [1, 0] : [tipAhead / length, -falls / length];
}

function lipThickness(outAlong: number, lipFall: number): number {
  // (the lip starts thin and thickens as it is thrown)
  const grown = 0.4 + 0.6 * smoothstep(0, 0.25, lipFall);
  return grown * mix(LIP_THICKNESS.atCrest, LIP_THICKNESS.atTip, outAlong);
}

function lipUnderside(outAlong: number, lipFall: number, hollowness: number): Point {
  const [x, y] = lipTop(outAlong, lipFall, hollowness);
  const [ahead, up] = lipHeading(outAlong, lipFall, hollowness);
  const thickness = lipThickness(outAlong, lipFall);
  return [x + up * thickness - 0.03 * (1 - outAlong), y - ahead * thickness];
}

/** How far out along the lip a place on it lies, from the crest (0) to the tip (1); 0 off the lip. */
function outAlongLip(partWay: number): number {
  if (partWay < FACE_ENDS) return 0;
  if (partWay < UNDERSIDE_ENDS) return (partWay - FACE_ENDS) / (UNDERSIDE_ENDS - FACE_ENDS);
  if (partWay < TIP_ENDS) return 1;
  return (1 - partWay) / (1 - TIP_ENDS);
}

/** The front of a wave that has stood up, `partWay` along its path, its lip fallen `lipFall` of its fall. */
function standingFront(partWay: number, lipFall: number, hollowness: number): Point {
  if (partWay < FACE_ENDS) {
    // The face: the run-in along the trough and a curve up from that to the lip's underside (a
    // quarter of an oval, flattened at its foot).
    const startsAhead = mix(FOOT_AHEAD.plain, FOOT_AHEAD.hollow, hollowness) + RUN_IN.runIn;
    const [topX, topY] = lipUnderside(0, lipFall, hollowness);
    const turned = (partWay / FACE_ENDS) * (Math.PI / 2);
    return [
      startsAhead - (startsAhead - topX) * Math.sin(turned),
      topY * Math.pow(1 - Math.cos(turned), RUN_IN.flatness),
    ];
  }
  if (partWay < UNDERSIDE_ENDS) return lipUnderside(outAlongLip(partWay), lipFall, hollowness);
  if (partWay < TIP_ENDS) {
    // Round the tip, from the underside to the top: half a circle as thick as the lip is there.
    const round = ((partWay - UNDERSIDE_ENDS) / (TIP_ENDS - UNDERSIDE_ENDS)) * Math.PI;
    const [topX, topY] = lipTop(1, lipFall, hollowness);
    const [ahead, up] = lipHeading(1, lipFall, hollowness);
    const radius = lipThickness(1, lipFall) / 2;
    const outBy = radius * Math.sin(round);
    const underBy = radius * (1 + Math.cos(round));
    return [topX + ahead * outBy + up * underBy, topY + up * outBy - ahead * underBy];
  }
  return lipTop(outAlongLip(partWay), lipFall, hollowness);
}

/** How far the mass has risen towards its highest, 0 to 1: fast at first, as a thing thrown is. */
function thrownUp(crestStage: number): number {
  const sinceLanding = clamp((crestStage - 1) / (BURST.highestAt - 1), 0, 1);
  return 1 - (1 - sinceLanding) * (1 - sinceLanding);
}

/**
 * The white mass thrown up where the lip landed, at a stage after the landing. The path goes up
 * its front from the sea ahead of it, over its highest point and down its rear to the crest.
 */
function burst(partWay: number, crestStage: number, hollowness: number): Point {
  const landedAhead = 0.08 + mix(LIP_THROWN.plain, LIP_THROWN.hollow, hollowness);
  const highest = mix(BURST.highest.plain, BURST.highest.hollow, hollowness);
  const height =
    mix(BURST.startsAs, highest, thrownUp(crestStage)) *
    mix(1, BURST.settlesTo, smoothstep(BURST.highestAt + 0.1, BURST.settledBy, crestStage));
  const peakAhead = 0.7 * landedAhead + 0.2 * smoothstep(1, 2.6, crestStage);
  const frontAhead =
    landedAhead + mix(BURST.frontAhead[0], BURST.frontAhead[1], smoothstep(1, 2.4, crestStage));
  if (partWay < PEAK_AT) {
    // (its front rises steeply out of the sea and rounds over)
    const up = (partWay / PEAK_AT) * (Math.PI / 2);
    return [peakAhead + (frontAhead - peakAhead) * Math.cos(up), height * Math.sin(up)];
  }
  const down = (partWay - PEAK_AT) / (1 - PEAK_AT);
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * down);
  return [peakAhead * (1 - down), mix(height, 1, eased)];
}

/**
 * Where a place on the front lies: `partWay` along the path from the trough ahead (0) to the
 * crest (1), at a stage of the wave's breaking, for a wave so hollow (0 to 1) that throws a full
 * lip.
 */
export function frontPoint(partWay: number, crestStage: number, hollowness: number): Point {
  if (crestStage <= 1) return standingFront(partWay, clamp(crestStage, 0, 1), hollowness);
  // The landed lip bursts into the white mass.
  return between(
    standingFront(partWay, 1, hollowness),
    burst(partWay, crestStage, hollowness),
    smoothstep(1, breakerPath.burstFormedBy, crestStage),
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
    lengthTo.push(lengthTo[place - 1] + Math.hypot(x - lastX, y - lastY));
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
): number[] {
  const climb = seaConfig.ripplesClimb;
  const tip = Math.round(PEAK_AT * (front.length - 1));
  const toTip = lengthTo[tip];
  const fromTip = Math.max(lengthTo[front.length - 1] - toTip, 1e-3);
  const byPlaceAlone = ([x, y]: Point) => x - climb * y;
  const atFoot = byPlaceAlone(front[0]);
  const atCrest = byPlaceAlone(front[front.length - 1]);
  const atTip = atCrest - carriedByCrest(crestStage);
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
  // The picture is two wide: a wave that is not hollow on the left, a hollow one on the right.
  const halves = new Uint16Array(2 * places * stages * 4);
  for (let row = 0; row < stages; row++) {
    const crestStage = stageOfRow(row);
    for (const hollowness of [0, 1]) {
      const front = Array.from({ length: places }, (_, place) =>
        frontPoint(place / (places - 1), crestStage, hollowness),
      );
      const lengthTo = lengthsAlong(front);
      const carried = carriedAlongFront(front, lengthTo, crestStage);
      front.forEach((point, place) => {
        const dot = (row * 2 * places + hollowness * places + place) * 4;
        halves[dot] = DataUtils.toHalfFloat(point[0]);
        halves[dot + 1] = DataUtils.toHalfFloat(point[1]);
        halves[dot + 2] = DataUtils.toHalfFloat(carried[place]);
        halves[dot + 3] = DataUtils.toHalfFloat(lengthTo[places - 1] - lengthTo[place]);
      });
    }
  }
  const texture = new DataTexture(halves, 2 * places, stages, RGBAFormat, HalfFloatType);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture };
}
