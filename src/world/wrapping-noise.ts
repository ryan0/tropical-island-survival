import type { Random } from '../core/random';

const easing = (share: number): number => share * share * (3 - 2 * share);

/**
 * Soft noise, 0 to 1, for a picture that repeats: random values on a grid of `cells` a side, blended
 * smoothly between and going on across its edges. Read at single places, in cells from its corner.
 */
export function createWrappingNoise(
  random: Random,
  cells: number,
): (x: number, y: number) => number {
  const values = new Float32Array(cells * cells);
  for (let i = 0; i < values.length; i++) values[i] = random();
  return (x, y) => {
    const left = Math.floor(x);
    const above = Math.floor(y);
    const across = easing(x - left);
    const down = easing(y - above);
    const right = (left + 1) % cells;
    const row = (above % cells) * cells;
    const rowBelow = ((above + 1) % cells) * cells;
    return (
      (values[row + (left % cells)] * (1 - across) + values[row + right] * across) * (1 - down) +
      (values[rowBelow + (left % cells)] * (1 - across) + values[rowBelow + right] * across) * down
    );
  };
}
