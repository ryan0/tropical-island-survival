import { BufferAttribute, BufferGeometry } from 'three';
import type { GroundHeight } from './landmarks';
import { worldConfig } from './world-config';

// The ground's shape: a grid of squares over the island and its reef, each corner at the height
// the island's shape gives it. Where the shape bends more sharply than a square can follow (the
// walls of the reef's grooves, the edges of its notches and of the pass) a square is cut into
// four. Nearly half of the grid is the flat sea floor beyond the reef: those squares are left
// out and the whole floor is drawn as one big rectangle instead, which saves about 60,000
// triangles every frame.

const config = worldConfig.terrain;
const cornersAcross = config.squares + 1;
const squareSide = config.size / config.squares;
// The corners of the small squares lie on a grid twice as fine: places on it are counted in
// half squares.
const halfCornersAcross = 2 * config.squares + 1;

const squaresToATile = config.tileSide / squareSide;
// From afar at most so many squares a side are drawn as one: a tile must hold a whole number of such blocks.
const SQUARES_AS_ONE_AT_MOST = 8;

/** The ground's shape, and its triangles named again more coarsely, for where it is drawn from afar. */
export interface TerrainShape {
  /** Its corners (`position`), where each lies on the grit picture (`uv`), and its triangles. */
  shape: BufferGeometry;
  /**
   * The same ground in fewer triangles, of the same corners: no square is cut in four, and
   * where it lies nearly flat several are drawn as one; but those on the rim of their tile are
   * drawn as they are from near, so that a tile drawn one way meets a neighbour drawn the other
   * with no gap.
   */
  orderFromAfar: number[];
}

/** The squares of the grid, by row and column: how high the ground is at their corners, and which are drawn how. */
interface Squares {
  heights: Float32Array;
  isDrawn: (row: number, column: number) => boolean;
  isCutInFour: (row: number, column: number) => boolean;
}

/** The corners the triangles are made of: x, y, z of each, and the number of the one at a place counted in half squares. */
interface Corners {
  positions: number[];
  at(halfColumn: number, halfRow: number): number;
}

/** A square of ground that is drawn as one: its first corner and its side, in half squares. */
interface Block {
  left: number;
  near: number;
  side: number;
}

export function createTerrainShape(groundHeight: GroundHeight): TerrainShape {
  const corners = createCorners(groundHeight);
  const squares = squaresBetween(corners);
  const order = trianglesOf(blocksFromNear(squares), corners);
  const orderFromAfar = trianglesOf(blocksFromAfar(squares), corners);

  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(corners.positions), 3));
  shape.setAttribute('uv', new BufferAttribute(placesOnGritPicture(corners.positions), 2));
  shape.setIndex(order);
  return { shape, orderFromAfar };
}

/** How far across the ground a count of half squares lies, from its middle. */
function metresAt(halfSquares: number): number {
  return -config.size / 2 + (halfSquares * squareSide) / 2;
}

/** The grid's own corners first, in rows; then those halfway along its squares, each made when it is first asked for. */
function createCorners(groundHeight: GroundHeight): Corners {
  const positions: number[] = [];
  const addCorner = (halfColumn: number, halfRow: number) => {
    const x = metresAt(halfColumn);
    const z = metresAt(halfRow);
    positions.push(x, groundHeight(x, z), z);
  };
  for (let row = 0; row < cornersAcross; row++) {
    for (let column = 0; column < cornersAcross; column++) addCorner(2 * column, 2 * row);
  }
  const halfwayCorners = new Map<number, number>();
  return {
    positions,
    at(halfColumn, halfRow) {
      if (halfColumn % 2 === 0 && halfRow % 2 === 0) {
        return (halfRow / 2) * cornersAcross + halfColumn / 2;
      }
      const place = halfRow * halfCornersAcross + halfColumn;
      const made = halfwayCorners.get(place);
      if (made !== undefined) return made;

      const corner = positions.length / 3;
      addCorner(halfColumn, halfRow);
      halfwayCorners.set(place, corner);
      return corner;
    },
  };
}

function squaresBetween({ positions }: Corners): Squares {
  const heights = new Float32Array(cornersAcross * cornersAcross);
  for (let corner = 0; corner < heights.length; corner++)
    heights[corner] = positions[corner * 3 + 1];
  const bends = bendAtCorners(heights);
  const mostOfCorners = (values: Float32Array, row: number, column: number) => {
    const first = row * cornersAcross + column;
    return Math.max(
      values[first],
      values[first + 1],
      values[first + cornersAcross],
      values[first + cornersAcross + 1],
    );
  };
  /** A square is drawn if any of it stands above the sea floor. */
  const isDrawn = (row: number, column: number) =>
    mostOfCorners(heights, row, column) > config.seaFloor;
  return {
    heights,
    isDrawn,
    isCutInFour: (row, column) =>
      isDrawn(row, column) && mostOfCorners(bends, row, column) > config.cutInFourWhereBendsOver,
  };
}

/**
 * How sharply the ground bends at each corner of the grid: how far the corner stands above or
 * below the middle of its two neighbours, along the grid and across its diagonals.
 */
function bendAtCorners(heights: Float32Array): Float32Array {
  const last = cornersAcross - 1;
  const heightAt = (row: number, column: number) =>
    heights[Math.min(last, Math.max(0, row)) * cornersAcross + Math.min(last, Math.max(0, column))];
  const bends = new Float32Array(heights.length);
  for (let row = 0; row < cornersAcross; row++) {
    for (let column = 0; column < cornersAcross; column++) {
      const twice = 2 * heightAt(row, column);
      bends[row * cornersAcross + column] = Math.max(
        Math.abs(heightAt(row, column - 1) + heightAt(row, column + 1) - twice),
        Math.abs(heightAt(row - 1, column) + heightAt(row + 1, column) - twice),
        Math.abs(heightAt(row - 1, column - 1) + heightAt(row + 1, column + 1) - twice) / 2,
        Math.abs(heightAt(row - 1, column + 1) + heightAt(row + 1, column - 1) - twice) / 2,
      );
    }
  }
  return bends;
}

/** Every square that is drawn, by itself or in its four quarters. */
function blocksFromNear({ isDrawn, isCutInFour }: Squares): Block[] {
  const blocks: Block[] = [];
  for (let row = 0; row < config.squares; row++) {
    for (let column = 0; column < config.squares; column++) {
      if (isDrawn(row, column)) {
        blocks.push(...blocksOfSquare(row, column, isCutInFour(row, column)));
      }
    }
  }
  return blocks;
}

/** The squares on a tile's rim as they are from near, and within it so many as one as lie nearly flat. */
function blocksFromAfar({ heights, isDrawn, isCutInFour }: Squares): Block[] {
  const blocks: Block[] = [];
  const isRimsLine = (line: number) =>
    line % squaresToATile === 0 || line % squaresToATile === squaresToATile - 1;
  const isOnRim = (row: number, column: number) => isRimsLine(row) || isRimsLine(column);

  /**
   * Whether so many squares a side may be drawn as one: all are drawn, none on a rim, and no corner
   * of theirs stands off the plain sheet between their four outermost.
   */
  function mayBeOne(row: number, column: number, side: number): boolean {
    const heightAt = (down: number, across: number) =>
      heights[(row + down) * cornersAcross + column + across];
    for (let down = 0; down < side; down++) {
      for (let across = 0; across < side; across++) {
        if (isOnRim(row + down, column + across) || !isDrawn(row + down, column + across)) {
          return false;
        }
      }
    }
    for (let down = 0; down <= side; down++) {
      for (let across = 0; across <= side; across++) {
        const between =
          (heightAt(0, 0) * (side - across) + heightAt(0, side) * across) * (side - down) +
          (heightAt(side, 0) * (side - across) + heightAt(side, side) * across) * down;
        const off = heightAt(down, across) - between / (side * side);
        if (Math.abs(off) > config.flatFromAfarWithin) return false;
      }
    }
    return true;
  }

  function add(row: number, column: number, side: number): void {
    if (side === 1) {
      if (!isDrawn(row, column)) return;
      blocks.push(...blocksOfSquare(row, column, isOnRim(row, column) && isCutInFour(row, column)));
      return;
    }
    if (mayBeOne(row, column, side)) {
      blocks.push({ left: 2 * column, near: 2 * row, side: 2 * side });
      return;
    }
    const half = side / 2;
    for (const down of [0, half]) {
      for (const across of [0, half]) add(row + down, column + across, half);
    }
  }
  for (let row = 0; row < config.squares; row += SQUARES_AS_ONE_AT_MOST) {
    for (let column = 0; column < config.squares; column += SQUARES_AS_ONE_AT_MOST) {
      add(row, column, SQUARES_AS_ONE_AT_MOST);
    }
  }
  return blocks;
}

/** One square as blocks: itself, or its four quarters. */
function blocksOfSquare(row: number, column: number, isCut: boolean): Block[] {
  const left = 2 * column;
  const near = 2 * row;
  if (!isCut) return [{ left, near, side: 2 }];
  return [
    { left, near, side: 1 },
    { left: left + 1, near, side: 1 },
    { left, near: near + 1, side: 1 },
    { left: left + 1, near: near + 1, side: 1 },
  ];
}

/** The triangles of these blocks, and of the flat sea floor beyond them, as the numbers of their corners. */
function trianglesOf(blocks: readonly Block[], corners: Corners): number[] {
  const { positions } = corners;
  const order: number[] = [];

  /** A triangle that faces up, whichever way round its corners are given. */
  function addTriangle(a: number, b: number, c: number): void {
    const alongX = positions[b * 3] - positions[a * 3];
    const alongZ = positions[b * 3 + 2] - positions[a * 3 + 2];
    const acrossX = positions[c * 3] - positions[a * 3];
    const acrossZ = positions[c * 3 + 2] - positions[a * 3 + 2];
    if (alongZ * acrossX - alongX * acrossZ > 0) order.push(a, b, c);
    else order.push(a, c, b);
  }

  /**
   * A block as two triangles. It is cut along whichever of its diagonals lies the more nearly
   * level: along a wall's foot or a ridge's top, and not across it. (All cut the same way, a wall
   * that ran across the cuts was drawn as a row of teeth.)
   */
  function addInTwo({ left, near, side }: Block): void {
    const heightOf = (corner: number) => positions[corner * 3 + 1];
    const nearLeft = corners.at(left, near);
    const nearRight = corners.at(left + side, near);
    const farLeft = corners.at(left, near + side);
    const farRight = corners.at(left + side, near + side);
    const acrossOneWay = Math.abs(heightOf(farLeft) - heightOf(nearRight));
    const acrossTheOther = Math.abs(heightOf(nearLeft) - heightOf(farRight));
    if (acrossOneWay <= acrossTheOther) {
      addTriangle(nearLeft, farLeft, nearRight);
      addTriangle(farLeft, farRight, nearRight);
    } else {
      addTriangle(nearLeft, farLeft, farRight);
      addTriangle(nearLeft, farRight, nearRight);
    }
  }

  const placeOf = (halfColumn: number, halfRow: number) => halfRow * halfCornersAcross + halfColumn;
  const isACorner = new Uint8Array(halfCornersAcross * halfCornersAcross);
  for (const { left, near, side } of blocks) {
    isACorner[placeOf(left, near)] = isACorner[placeOf(left + side, near)] = 1;
    isACorner[placeOf(left, near + side)] = isACorner[placeOf(left + side, near + side)] = 1;
  }
  for (const block of blocks) {
    const { left, near, side } = block;
    const rim: number[] = [];
    const addToRim = (halfColumn: number, halfRow: number) => {
      if (isACorner[placeOf(halfColumn, halfRow)] === 1) rim.push(corners.at(halfColumn, halfRow));
    };
    for (let along = 0; along < side; along++) addToRim(left + along, near);
    for (let along = 0; along < side; along++) addToRim(left + side, near + along);
    for (let along = 0; along < side; along++) addToRim(left + side - along, near + side);
    for (let along = 0; along < side; along++) addToRim(left, near + side - along);
    if (rim.length === 4) {
      addInTwo(block);
      continue;
    }
    // A corner of a smaller neighbour lies somewhere along its sides: it is a fan of triangles round
    // its middle that takes that corner in, so that no gap can open there.
    const middle = corners.at(left + side / 2, near + side / 2);
    rim.forEach((corner, i) => {
      addTriangle(middle, corner, rim[(i + 1) % rim.length]);
    });
  }

  // The sea floor: one rectangle from the grid's four outermost corners.
  const lastRow = cornersAcross * (cornersAcross - 1);
  addTriangle(0, lastRow, cornersAcross - 1);
  addTriangle(lastRow, lastRow + cornersAcross - 1, cornersAcross - 1);
  return order;
}

/** The grit picture lies across the whole square of ground, as it would across a flat sheet. */
function placesOnGritPicture(positions: readonly number[]): Float32Array {
  const places = new Float32Array((positions.length / 3) * 2);
  for (let corner = 0; corner < positions.length / 3; corner++) {
    places[corner * 2] = positions[corner * 3] / config.size + 0.5;
    places[corner * 2 + 1] = 0.5 - positions[corner * 3 + 2] / config.size;
  }
  return places;
}
