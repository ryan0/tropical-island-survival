import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { lengthOfSides } from '../../core/maths';
import { onTheTrunk, type Palm } from './palm-placed';
import { frondsConfig } from './palm-fronds-config';
import { ribInTheWind } from './palms-in-the-wind';

// No frond lies through another palm's trunk.

/** The nearest two lines of short straight pieces come to each other, looked at from the first's points. */
function nearestOf(points: readonly Vector3[], line: readonly Vector3[]): number {
  let nearest = Infinity;
  const along = new Vector3();
  const from = new Vector3();
  for (let piece = 0; piece + 1 < line.length; piece++) {
    along.subVectors(line[piece + 1], line[piece]);
    const long = along.lengthSq();
    for (const point of points) {
      from.subVectors(point, line[piece]);
      const share = Math.min(1, Math.max(0, from.dot(along) / long));
      nearest = Math.min(nearest, from.addScaledVector(along, -share).length());
    }
  }
  return nearest;
}

/** A trunk's line in so many pieces, and its frond's rib looked at in so many places. */
const TRUNKS_PIECES = 6;
const RIBS_PLACES = 9;

/** Turns the fronds that would lie through another palm's trunk to one side of it (palm-fronds-config.ts, `clearOfTrunks`). */
export function turnedOffTheTrunks(
  frondMesh: InstancedMesh,
  palms: readonly Palm[],
  frondsOfEach: readonly number[],
): void {
  const { length, clearOfTrunks } = frondsConfig;
  const { within, inAWind, step, steps } = clearOfTrunks;
  const lines = palms.map((palm) =>
    Array.from({ length: TRUNKS_PIECES + 1 }, (_, i) => onTheTrunk(palm, i / TRUNKS_PIECES)),
  );
  const matrix = new Matrix4();
  const turned = new Matrix4();
  const turn = new Matrix4();
  let first = 0;
  palms.forEach((palm, which) => {
    const reach = 1.4 * length * palm.size * palm.crownSize;
    const linesAbout = lines.filter(
      (line, other) =>
        other !== which &&
        line.some((at) => lengthOfSides(at.x - palm.crown.x, at.z - palm.crown.z) < reach),
    );
    for (let frond = first; frond < first + frondsOfEach[which]; frond++) {
      if (linesAbout.length === 0) break;
      frondMesh.getMatrixAt(frond, matrix);
      const clearance = (of: Matrix4) =>
        Math.min(
          ...[0, inAWind].flatMap((wind) => {
            const rib = ribInTheWind(of, wind, RIBS_PLACES);
            return linesAbout.map((line) => nearestOf(rib, line));
          }),
        );
      let clearest = clearance(matrix);
      if (clearest >= within) continue;
      const foot = new Vector3().setFromMatrixPosition(matrix);
      const asItWas = matrix.clone();
      for (let tried = 2; tried < 2 * steps + 2 && clearest < within; tried++) {
        const by = Math.floor(tried / 2) * step * (tried % 2 === 0 ? 1 : -1);
        turned.copy(asItWas).setPosition(0, 0, 0).premultiply(turn.makeRotationY(by));
        turned.setPosition(foot);
        const clear = clearance(turned);
        if (clear <= clearest) continue;
        clearest = clear;
        frondMesh.setMatrixAt(frond, turned);
      }
    }
    first += frondsOfEach[which];
  });
}
