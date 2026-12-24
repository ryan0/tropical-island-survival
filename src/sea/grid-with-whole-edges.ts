// A grid of points joined into triangles, drawn coarsely inside and with every one of its points
// along its edges. So two such pieces that meet share all the points along the line where they do,
// however coarse each is: no crack opens between them, and neither has to lie over the other.
// (The sea's pieces once lapped over their neighbours to hide the cracks. Two sheets of water at
// one height are drawn now the one in front and now the other: from high up the joins flickered.)

export interface GridSize {
  /** Points in each row, and rows. */
  across: number;
  down: number;
  /** Inside the grid only every so many of its columns are kept, and of its rows every so many or those named. */
  everyColumn: number;
  everyRow: number | readonly number[];
  /** Only its first and last columns are whole: for a grid that meets others there and nowhere else. */
  isWholeAtEndsOnly?: boolean;
}

export interface GridWithWholeEdges {
  /** The points kept, row by row. */
  corners: { column: number; row: number }[];
  /** Three of them, by their places in `corners`, for each triangle. */
  triangleCorners: number[];
}

export function gridWithWholeEdges(size: GridSize): GridWithWholeEdges {
  const { across, down, everyColumn, everyRow, isWholeAtEndsOnly = false } = size;
  // The rows kept, from the first to the last.
  const rows =
    typeof everyRow === 'number'
      ? Array.from({ length: down }, (_, row) => row).filter((row) => row % everyRow === 0)
      : [...everyRow];
  if (rows.at(-1) !== down - 1) rows.push(down - 1);
  const keptRows = new Set(rows);
  const isCoarseDown = rows.length < down;
  const corners: { column: number; row: number }[] = [];
  /** Which of the corners stands at a point of the grid, for the points that have one. */
  const cornerAt = new Map<number, number>();
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const isAtEnd = column === 0 || column === across - 1;
      const isOnEdge = isAtEnd || (!isWholeAtEndsOnly && (row === 0 || row === down - 1));
      if (!isOnEdge && (column % everyColumn > 0 || !keptRows.has(row))) continue;
      cornerAt.set(row * across + column, corners.length);
      corners.push({ column, row });
    }
  }

  /** The corners round one square of the coarse grid, in order from its first. */
  function outlineOfSquare(left: number, top: number, right: number, bottom: number): number[] {
    const outline: number[] = [];
    const add = (column: number, row: number) => {
      const corner = cornerAt.get(row * across + column);
      if (corner !== undefined) outline.push(corner);
    };
    for (let column = left; column < right; column++) add(column, top);
    for (let row = top; row < bottom; row++) add(right, row);
    for (let column = right; column > left; column--) add(column, bottom);
    for (let row = bottom; row > top; row--) add(left, row);
    return outline;
  }

  const triangleCorners: number[] = [];
  for (const [index, row] of rows.slice(0, -1).entries()) {
    const nextRow = rows[index + 1];
    for (let column = 0; column < across - 1; column += everyColumn) {
      const nextColumn = Math.min(column + everyColumn, across - 1);
      const outline = outlineOfSquare(column, row, nextColumn, nextRow);
      // Each square is split along the diagonal that runs the way the big swell's crests cross
      // the wave mesh, so that a crest is drawn as a clean ridge and not as a row of teeth. (One
      // with more corners, along the grid's edge, is a fan from a corner that is not on that edge.)
      const fanRow = row === 0 && everyColumn > 1 && !isWholeAtEndsOnly ? nextRow : row;
      const fanColumn = column === 0 && isCoarseDown ? nextColumn : column;
      const fansFrom = cornerAt.get(fanRow * across + fanColumn) ?? 0;
      const start = outline.indexOf(fansFrom);
      for (let i = 1; i < outline.length - 1; i++) {
        triangleCorners.push(
          fansFrom,
          outline[(start + i) % outline.length],
          outline[(start + i + 1) % outline.length],
        );
      }
    }
  }
  return { corners, triangleCorners };
}
