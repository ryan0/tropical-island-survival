import { wrap } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { coralSurfaceConfig } from './coral-surface-config';

// Round spots strewn evenly over the picture of the corals' surfaces: polyps, warts, lumps and knobs.
// What goes over one edge of the picture comes in at the other. Places are in dots.

const { size: SIZE, span: SPAN, spreadingPasses } = coralSurfaceConfig;
const MASK = SIZE - 1;

/**
 * Points spread over the tile, one in each square of a grid `squaresAcross` a side, each anywhere in
 * its square; then pushed apart, a few times over, where two are closer than a square's width. In
 * dots, as x, y pairs.
 */
function scatter(random: Random, squaresAcross: number): Float32Array {
  const square = SIZE / squaresAcross;
  let points = new Float32Array(squaresAcross * squaresAcross * 2);
  for (let row = 0, i = 0; row < squaresAcross; row++) {
    for (let column = 0; column < squaresAcross; column++, i += 2) {
      points[i] = (column + random()) * square;
      points[i + 1] = (row + random()) * square;
    }
  }

  for (let pass = 0; pass < spreadingPasses; pass++) {
    const spread = new Float32Array(points.length);
    for (let row = 0, i = 0; row < squaresAcross; row++) {
      for (let column = 0; column < squaresAcross; column++, i += 2) {
        let pushAcross = 0;
        let pushDown = 0;
        for (let down = -1; down <= 1; down++) {
          const neighbourRow = aroundTheTile(row + down, squaresAcross);
          for (let across = -1; across <= 1; across++) {
            const neighbourColumn = aroundTheTile(column + across, squaresAcross);
            const j = (neighbourRow * squaresAcross + neighbourColumn) * 2;
            const dx = nearerWayRound(points[i] - points[j]);
            const dy = nearerWayRound(points[i + 1] - points[j + 1]);
            const apart = Math.sqrt(dx * dx + dy * dy);
            if (apart >= square || apart === 0) continue;

            const push = (0.5 * (square - apart)) / apart;
            pushAcross += dx * push;
            pushDown += dy * push;
          }
        }
        spread[i] = wrap(points[i] + pushAcross, SIZE);
        spread[i + 1] = wrap(points[i + 1] + pushDown, SIZE);
      }
    }
    points = spread;
  }
  return points;
}

/** A row or column that may be one off either side of the grid, brought back onto it from the other side. */
function aroundTheTile(index: number, count: number): number {
  return index < 0 ? index + count : index >= count ? index - count : index;
}

/** A difference between two places on the tile, taken the shorter way round. */
function nearerWayRound(difference: number): number {
  return difference > SIZE / 2
    ? difference - SIZE
    : difference < -SIZE / 2
      ? difference + SIZE
      : difference;
}

/**
 * For every dot, how near it is to the nearest of the points, as a share of that point's own
 * radius: 0 at a point, 1 at its radius or beyond.
 */
function nearestInRadii(points: Float32Array, radii: Float32Array): Float32Array {
  const nearestSquared = new Float32Array(SIZE * SIZE).fill(1);
  let largestRadius = 0;
  for (const radius of radii) largestRadius = Math.max(largestRadius, radius);
  const reach = Math.ceil(largestRadius);
  for (let i = 0; i < radii.length; i++) {
    const pointX = points[i * 2];
    const pointY = points[i * 2 + 1];
    const inverseRadiusSquared = 1 / (radii[i] * radii[i]);
    const left = Math.floor(pointX);
    const top = Math.floor(pointY);
    for (let y = top - reach; y <= top + reach + 1; y++) {
      const row = (y & MASK) * SIZE;
      const dy = y - pointY;
      for (let x = left - reach; x <= left + reach + 1; x++) {
        const dx = x - pointX;
        const shareSquared = (dx * dx + dy * dy) * inverseRadiusSquared;
        const dot = row + (x & MASK);
        if (shareSquared < nearestSquared[dot]) nearestSquared[dot] = shareSquared;
      }
    }
  }
  return nearestSquared.map(Math.sqrt);
}

/** Round spots about `spacing` metres apart, as in `nearestInRadii`, each of a radius that is a share of that. */
export function spots(
  random: Random,
  spacing: number,
  radiusShares: readonly [number, number],
): Float32Array {
  const across = Math.round(SPAN / spacing);
  const middles = scatter(random, across);
  const radii = new Float32Array(across * across);
  for (let i = 0; i < radii.length; i++) radii[i] = within(random, radiusShares) * (SIZE / across);
  return nearestInRadii(middles, radii);
}
