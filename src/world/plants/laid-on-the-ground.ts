import type { BufferGeometry } from 'three';
import type { GroundHeight } from '../landmarks';

// How a long thing that lies on the ground lies there: tilted to the slope under its own length and
// breadth.

/** How far a thing that lies on the ground reaches in its model: from so far to so far along it, and so far to each side (m). */
export interface Footprint {
  from: number;
  to: number;
  aside: number;
}

export function footprintOf(model: BufferGeometry): Footprint {
  model.computeBoundingBox();
  const box = model.boundingBox;
  if (box === null) throw new Error('a model with no corners cannot lie on the ground');
  return { from: box.min.x, to: box.max.x, aside: Math.max(-box.min.z, box.max.z) };
}

/**
 * How a thing of that footprint lies at a spot, turned by `yaw` and of that scale: tilted so
 * that its two ends rest on the ground (`pitch`, about its breadth) and it leans as the ground
 * does across it (`roll`, about its length), with its own middle at `height`; and how far the
 * ground under its middle or its sides is from the plane it lies in (m).
 */
export function laidOnTheGround(
  { from, to, aside }: Footprint,
  x: number,
  z: number,
  yaw: number,
  scaleAlong: number,
  scaleAside: number,
  groundHeight: GroundHeight,
): { pitch: number; roll: number; height: number; groundCurvesBy: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const heightAt = (along: number, across: number) =>
    groundHeight(
      x + along * scaleAlong * cos + across * scaleAside * sin,
      z - along * scaleAlong * sin + across * scaleAside * cos,
    );
  const middle = (from + to) / 2;
  const atFoot = heightAt(from, 0);
  const atTip = heightAt(to, 0);
  const atLeft = heightAt(middle, -aside);
  const atRight = heightAt(middle, aside);
  const rises = (atTip - atFoot) / (to - from);
  const planeAtMiddle = (atFoot + atTip) / 2;
  return {
    pitch: Math.atan2(atTip - atFoot, (to - from) * scaleAlong),
    roll: -Math.atan2(atRight - atLeft, 2 * aside * scaleAside),
    height: atFoot - from * rises,
    groundCurvesBy: Math.max(
      Math.abs(heightAt(middle, 0) - planeAtMiddle),
      Math.abs((atLeft + atRight) / 2 - planeAtMiddle),
    ),
  };
}
