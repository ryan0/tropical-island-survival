import { clamp, lengthOfSides, mix, smoothstep } from '../core/maths';
import { breakerShapesConfig, type BreakerShape } from './breaker-shapes-config';

// The breaking wave's front in cross-section: where each place along it lies at each stage of the
// wave's breaking, for waves from the softest to the heaviest. The breaker's own mesh reads it as a
// picture (breaker-shapes-picture.ts).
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

/** Ahead of the crest, and up from the wave's foot, in wave heights. */
export type FrontPoint = readonly [x: number, y: number];

const { scale, path, timing, runIn, roundCrest, splash, rollers } = breakerShapesConfig;
/** Where the white mass is highest, along the path: the middle of what was the lip's tip. */
export const PEAK_AT = (path.undersideEnds + path.tipEnds) / 2;

function between(from: FrontPoint, to: FrontPoint, share: number): FrontPoint {
  return [mix(from[0], to[0], share), mix(from[1], to[1], share)];
}

/** The lip's top, `outAlong` it from the crest (0) to the tip (1), when it has gone `lipFall` of its way. */
function lipTop(outAlong: number, lipFall: number, { lip }: BreakerShape): FrontPoint {
  // (it bulges forward a little before it falls)
  const bulge = 0.08 * Math.min(1, 4 * lip.thrown) * smoothstep(0, 0.2, lipFall);
  const tipAhead = bulge + lip.thrown * lipFall;
  return [tipAhead * outAlong, 1 - lip.falls * lipFall * lipFall * outAlong * outAlong];
}

/** The way the lip points there, of unit length: ahead, and more and more down. */
function lipHeading(outAlong: number, lipFall: number, shape: BreakerShape): FrontPoint {
  const [tipAhead] = lipTop(1, lipFall, shape);
  const falls = 2 * shape.lip.falls * lipFall * lipFall * outAlong;
  const length = lengthOfSides(tipAhead, falls);
  return length < 1e-6 ? [1, 0] : [tipAhead / length, -falls / length];
}

function lipThickness(outAlong: number, lipFall: number, { lip }: BreakerShape): number {
  // (the lip starts thin and thickens as it is thrown)
  const grown = 0.4 + 0.6 * smoothstep(0, 0.25, lipFall);
  return grown * mix(lip.atCrest, lip.atTip, outAlong);
}

function lipUnderside(outAlong: number, lipFall: number, shape: BreakerShape): FrontPoint {
  const [x, y] = lipTop(outAlong, lipFall, shape);
  const [ahead, up] = lipHeading(outAlong, lipFall, shape);
  const thickness = lipThickness(outAlong, lipFall, shape);
  return [x + up * thickness - 0.03 * (1 - outAlong), y - ahead * thickness];
}

/** How far out along the lip a place on it lies, from the crest (0) to the tip (1); 0 off the lip. */
function outAlongLip(partWay: number): number {
  if (partWay < path.faceEnds) return 0;
  if (partWay < path.undersideEnds)
    return (partWay - path.faceEnds) / (path.undersideEnds - path.faceEnds);
  if (partWay < path.tipEnds) return 1;
  return (1 - partWay) / (1 - path.tipEnds);
}

/** How high a sloping face with a round crest stands so far ahead of the crest. */
function slopeHeight(ahead: number, shape: BreakerShape): number {
  if (ahead < roundCrest.ahead) return 1 - roundCrest.below * (ahead / roundCrest.ahead) ** 2;
  const upIt = clamp(
    1 - (ahead - roundCrest.ahead) / (startsAhead(shape) - roundCrest.ahead),
    0,
    1,
  );
  return (1 - roundCrest.below) * Math.pow(upIt, shape.flatness);
}
/** And how far ahead of the crest it is so high. */
function slopeAhead(height: number, shape: BreakerShape): number {
  const upIt = Math.pow(clamp(height / (1 - roundCrest.below), 0, 1), 1 / shape.flatness);
  return mix(startsAhead(shape), roundCrest.ahead, upIt);
}
const startsAhead = ({ footAhead }: BreakerShape) => footAhead + runIn;

/** The clear face, from the trough (0) to where it ends, at `top` (1). */
function face(
  upTheFace: number,
  top: FrontPoint,
  drawnBy: number,
  shape: BreakerShape,
): FrontPoint {
  const from = startsAhead(shape);
  // A quarter of an oval, flattened at its foot, stands upright under the crest...
  const turned = upTheFace * (Math.PI / 2);
  const hollow: FrontPoint = [
    from - (from - top[0]) * Math.sin(turned),
    top[1] * Math.pow(1 - Math.cos(turned), shape.flatness),
  ];
  // ...and a slope runs up to a round one.
  const ahead = mix(from, top[0], upTheFace);
  const slope: FrontPoint = [
    ahead,
    (slopeHeight(ahead, shape) * top[1]) / slopeHeight(top[0], shape),
  ];
  const [x, y] = between(slope, hollow, shape.upright);
  return [x, y - drawnBy * Math.sin(Math.PI * upTheFace) ** 2];
}

/** The front of a wave that has stood up, `partWay` along its path, its lip having gone `lipFall` of its way. */
function standingFront(partWay: number, lipFall: number, shape: BreakerShape): FrontPoint {
  if (partWay < path.faceEnds) {
    const drawnBy = shape.drawnDown * (0.4 + 0.6 * lipFall);
    return face(partWay / path.faceEnds, lipUnderside(0, lipFall, shape), drawnBy, shape);
  }
  if (partWay < path.undersideEnds) return lipUnderside(outAlongLip(partWay), lipFall, shape);
  if (partWay < path.tipEnds) {
    // Round the tip, from the underside to the top: half a circle as thick as the lip is there.
    const round = ((partWay - path.undersideEnds) / (path.tipEnds - path.undersideEnds)) * Math.PI;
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
function rollingFront(
  partWay: number,
  toeDown: number,
  thickest: number,
  shape: BreakerShape,
): FrontPoint {
  const toeAhead = slopeAhead((1 - roundCrest.below) * (1 - toeDown), shape);
  if (partWay < path.faceEnds) {
    const ahead = mix(startsAhead(shape), toeAhead, partWay / path.faceEnds);
    return [ahead, slopeHeight(ahead, shape)];
  }
  // Up the blunt front of the roller and back over it: the face itself, and the roller's thickness
  // square to it. (Its front takes many of the path's places, for there it turns.)
  const backOverIt = (partWay - path.faceEnds) / (1 - path.faceEnds);
  const ahead = toeAhead * (1 - Math.pow(backOverIt, 1.6));
  const step = 0.01;
  const rises =
    (slopeHeight(Math.max(ahead - step, 0), shape) - slopeHeight(ahead + step, shape)) /
    (ahead + step - Math.max(ahead - step, 0));
  const square = lengthOfSides(rises, 1);
  const blunt = Math.sqrt(smoothstep(0, rollers.bluntOver, backOverIt));
  const thins = mix(1, rollers.atCrest, smoothstep(rollers.bluntOver, 1, backOverIt));
  const thick = thickest * mix(rollers.startsAs, 1, toeDown) * blunt * thins;
  return [
    ahead + (rises / square) * thick,
    slopeHeight(ahead, shape) + (1 / square) * thick * (partWay < 1 ? 1 : 0),
  ];
}

/** How far the mass has risen towards its highest, 0 to 1: fast at first, as a thing thrown is. */
function thrownUp(crestStage: number): number {
  const sinceLanding = clamp((crestStage - 1) / (splash.highestAt - 1), 0, 1);
  return 1 - (1 - sinceLanding) * (1 - sinceLanding);
}

/**
 * The white mass thrown up where the lip landed, at a stage after the landing; and what a roller
 * comes to at its wave's foot. The path goes up its front from the sea ahead of it, over its highest
 * point and down its rear to the crest.
 */
function splashFront(
  partWay: number,
  crestStage: number,
  { lip, splashes }: BreakerShape,
): FrontPoint {
  const landedAhead = 0.08 + Math.max(lip.thrown, 0.42);
  const height =
    mix(splash.startsAs, splashes, thrownUp(crestStage)) *
    mix(1, splash.settlesTo, smoothstep(splash.highestAt + 0.1, splash.settledBy, crestStage));
  const peakAhead = 0.7 * landedAhead + 0.2 * smoothstep(1, 2.6, crestStage);
  const frontAhead =
    landedAhead + mix(splash.frontAhead[0], splash.frontAhead[1], smoothstep(1, 2.4, crestStage));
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
export function frontOfShape(partWay: number, crestStage: number, shape: BreakerShape): FrontPoint {
  const { roller } = shape;
  if (roller === null) {
    if (crestStage <= 1) return standingFront(partWay, clamp(crestStage, 0, 1), shape);
    // The landed lip bursts into the white mass.
    return between(
      standingFront(partWay, 1, shape),
      splashFront(partWay, crestStage, shape),
      smoothstep(1, timing.burstFormedBy, crestStage),
    );
  }
  // How far down the roller's toe is: a small lip lands on the face, and goes on from there.
  const comesDown = clamp((crestStage - roller.from) / (timing.rollerDownBy - roller.from), 0, 1);
  // (nothing stands on the crest before it breaks)
  const thickest = roller.thick * smoothstep(roller.from - 0.1, roller.from + 0.3, crestStage);
  const rolling = rollingFront(partWay, mix(roller.toe, 1, comesDown), thickest, shape);
  const tumbling =
    roller.from === 0
      ? rolling
      : between(
          standingFront(partWay, clamp(crestStage / roller.from, 0, 1), shape),
          rolling,
          smoothstep(roller.from, roller.from + timing.lipFillsIn, crestStage),
        );
  const settled = smoothstep(rollers.settles[0], rollers.settles[1], crestStage);
  return settled === 0
    ? tumbling
    : between(tumbling, splashFront(partWay, crestStage, shape), settled);
}

/**
 * Where a place on the front lies: `partWay` along the path from the trough ahead (0) to the
 * crest (1), at a stage of the wave's breaking, for a wave so heavy (0 to 1).
 */
export function frontPoint(partWay: number, crestStage: number, heaviness: number): FrontPoint {
  const onScale = clamp(heaviness, 0, 1) * (scale.length - 1);
  const softer = Math.min(Math.floor(onScale), scale.length - 2);
  return between(
    frontOfShape(partWay, crestStage, scale[softer]),
    frontOfShape(partWay, crestStage, scale[softer + 1]),
    onScale - softer,
  );
}
