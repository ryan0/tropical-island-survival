import type { DataTexture } from 'three';
import { clamp, lengthOfSides, mix } from '../core/maths';
import { halfFloatPicture } from '../shaders/half-float-pictures';
import { frontOfShape, PEAK_AT, type FrontPoint } from './breaker-shapes';
import { breakerShapesConfig } from './breaker-shapes-config';
import { seaConfig } from './sea-config';

// The breaking wave's front in cross-section (breaker-shapes.ts) as a picture, for the breaker's own
// mesh to read. Down it are the stages of the breaking; across it the places along the front of each
// shape, and the shapes lie side by side, the softest on the left: the shader mixes the two nearest
// to how heavy the wave is (timing.glsl).
//
//   red, green   where the place lies: ahead of the crest, and up from the wave's foot
//   blue         how far the wave has carried the water there along with it, for the ripples, which
//                belong to the water. A swell passes under the water and leaves it behind. A wave
//                about to throw a lip does not: the water ahead of it climbs the face, slower and
//                slower, comes to rest against the crest, and goes out and down with the lip.
//   alpha        how far down the front from the crest it lies, along the path, for the billows of
//                white water: by the share of the way alone they were drawn out wherever the front
//                was long
//
// All in wave heights, and of a wave that has stood up. How far a wave has stood up, and where its
// front goes over into the rest of the sea, is the mesh's shader's to say (breaker.vert.glsl).

const { scale, timing, crestCarries, picture } = breakerShapesConfig;
const { places, stages, firstStage, lastStage } = picture;

/**
 * How far the crest has carried its water by a stage, in wave heights: from a second or so before
 * the lip is thrown, gathering way until the water there goes as fast as the wave does; and until the
 * lip has landed.
 */
function carriedByCrest(crestStage: number): number {
  const { from, aStageBefore, aStageInTheAir } = crestCarries;
  const before = clamp(crestStage - from, 0, -from);
  const inTheAir = clamp(crestStage, 0, timing.burstFormedBy);
  return (aStageBefore * before * before) / (-2 * from) + aStageInTheAir * inTheAir;
}

/** How long the front is from its foot to each place on it, along the path, in wave heights. */
function lengthsAlong(front: readonly FrontPoint[]): number[] {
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
  front: readonly FrontPoint[],
  lengthTo: readonly number[],
  crestStage: number,
  carries: number,
): number[] {
  const climb = seaConfig.ripplesClimb;
  const tip = Math.round(PEAK_AT * (front.length - 1));
  const toTip = lengthTo[tip];
  const fromTip = Math.max(lengthTo[front.length - 1] - toTip, 1e-3);
  const byPlaceAlone = ([x, y]: FrontPoint) => x - climb * y;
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

function stageOfRow(row: number): number {
  return firstStage + ((row + 0.5) / stages) * (lastStage - firstStage);
}

export function createBreakerShapesPicture(): DataTexture {
  const wide = scale.length * places;
  const values = new Float32Array(wide * stages * 4);
  for (let row = 0; row < stages; row++) {
    const crestStage = stageOfRow(row);
    scale.forEach((shape, column) => {
      const front = Array.from({ length: places }, (_, place) =>
        frontOfShape(place / (places - 1), crestStage, shape),
      );
      const lengthTo = lengthsAlong(front);
      const carried = carriedAlongFront(front, lengthTo, crestStage, shape.carries);
      front.forEach((point, place) => {
        const dot = (row * wide + column * places + place) * 4;
        values[dot] = point[0];
        values[dot + 1] = point[1];
        values[dot + 2] = carried[place];
        values[dot + 3] = lengthTo[places - 1] - lengthTo[place];
      });
    });
  }
  return halfFloatPicture(values, wide, stages);
}
