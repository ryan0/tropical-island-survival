import type { GroundHeight } from './landmarks';

// The ground's height from a grid of heights a metre apart, each worked out when it is first asked
// after and kept, and read smoothly between them.
//
// It is for whoever asks every frame and need not be exact: the animals, some three hundred and
// fifty heights a frame between them, each of which had the island's whole formula worked out for
// it (a tenth and more of all the program did in a frame, by the browser's profiler). The ground
// that is drawn is itself flat between corners two metres apart, so a height read between four
// kept ones lies as near it as the formula does. The player's own footing is asked of the formula.

// The grid covers this many metres each way from the atoll's centre; beyond it the formula is asked.
const REACH = 512;
const ACROSS = 2 * REACH + 1;

export function createKeptGroundHeight(groundHeight: GroundHeight): GroundHeight {
  // (A row is there once a height in it has been asked after: the animals keep to a part of the atoll.)
  const rows = new Array<Float32Array | undefined>(ACROSS);

  function at(column: number, row: number): number {
    // (not yet worked out: not a number)
    const kept = (rows[row] ??= new Float32Array(ACROSS).fill(NaN));
    let height = kept[column];
    if (Number.isNaN(height)) {
      height = groundHeight(column - REACH, row - REACH);
      kept[column] = height;
    }
    return height;
  }

  return (x, z) => {
    const across = x + REACH;
    const down = z + REACH;
    if (!(across >= 0 && across < ACROSS - 1 && down >= 0 && down < ACROSS - 1)) {
      return groundHeight(x, z);
    }

    const column = Math.floor(across);
    const row = Math.floor(down);
    const alongRow = across - column;
    const alongColumn = down - row;
    const near = at(column, row) + (at(column + 1, row) - at(column, row)) * alongRow;
    const far = at(column, row + 1) + (at(column + 1, row + 1) - at(column, row + 1)) * alongRow;
    return near + (far - near) * alongColumn;
  };
}
