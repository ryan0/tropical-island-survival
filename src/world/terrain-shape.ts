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

// From afar at most so many squares a side are drawn as one: a tile must hold a whole number of such blocks.
const SQUARES_AS_ONE_AT_MOST = 8;

/** A block of ground that is drawn as one: its first corner and its side, in half squares. */
interface Block {
  left: number;
  near: number;
  side: number;
}

/** How far across the ground a count of half squares lies, from its middle. */
function metresAt(halfSquares: number): number {
  return -config.size / 2 + (halfSquares * squareSide) / 2;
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

export function createTerrainShape(groundHeight: GroundHeight): TerrainShape {
  // x, y, z of every corner: the grid's own first, in rows, then the small squares' as they are made.
  const corners: number[] = [];
  const heights = new Float32Array(cornersAcross * cornersAcross);
  for (let row = 0; row < cornersAcross; row++) {
    for (let column = 0; column < cornersAcross; column++) {
      const x = metresAt(2 * column);
      const z = metresAt(2 * row);
      const height = groundHeight(x, z);
      heights[row * cornersAcross + column] = height;
      corners.push(x, height, z);
    }
  }

  const bends = bendAtCorners(heights);
  const ofCorners = (values: Float32Array, row: number, column: number) => {
    const first = row * cornersAcross + column;
    return Math.max(
      values[first],
      values[first + 1],
      values[first + cornersAcross],
      values[first + cornersAcross + 1],
    );
  };
  const isOnGrid = (row: number, column: number) =>
    row >= 0 && row < config.squares && column >= 0 && column < config.squares;
  /** A square is drawn if any of it stands above the sea floor. */
  const isDrawn = (row: number, column: number) =>
    isOnGrid(row, column) && ofCorners(heights, row, column) > config.seaFloor;
  const isCutInFour = (row: number, column: number) =>
    isDrawn(row, column) && ofCorners(bends, row, column) > config.cutInFourWhereBendsOver;

  const madeCorners = new Map<number, number>();
  /** The corner at a place counted in half squares, made when it is first asked for. */
  function cornerAt(halfColumn: number, halfRow: number): number {
    if (halfColumn % 2 === 0 && halfRow % 2 === 0) {
      return (halfRow / 2) * cornersAcross + halfColumn / 2;
    }
    const place = halfRow * halfCornersAcross + halfColumn;
    const made = madeCorners.get(place);
    if (made !== undefined) return made;

    const x = metresAt(halfColumn);
    const z = metresAt(halfRow);
    const corner = corners.length / 3;
    corners.push(x, groundHeight(x, z), z);
    madeCorners.set(place, corner);
    return corner;
  }

  const cornerOrder: number[] = [];
  const orderFromAfar: number[] = [];
  // (the list being added to: the ground's own triangles, or those it is drawn with from afar)
  let order = cornerOrder;
  /** A triangle that faces up, whichever way round its corners are given. */
  function addTriangle(a: number, b: number, c: number): void {
    const alongX = corners[b * 3] - corners[a * 3];
    const alongZ = corners[b * 3 + 2] - corners[a * 3 + 2];
    const acrossX = corners[c * 3] - corners[a * 3];
    const acrossZ = corners[c * 3 + 2] - corners[a * 3 + 2];
    if (alongZ * acrossX - alongX * acrossZ > 0) order.push(a, b, c);
    else order.push(a, c, b);
  }

  const heightOf = (corner: number) => corners[corner * 3 + 1];

  /**
   * A square as two triangles, its sides `halves` half squares long. It is cut along whichever
   * of its diagonals lies the more nearly level: along a wall's foot or a ridge's top, and not
   * across it. (All cut the same way, a wall that ran across the cuts was drawn as a row of teeth.)
   */
  function addSquare(halfColumn: number, halfRow: number, halves: number): void {
    const nearLeft = cornerAt(halfColumn, halfRow);
    const nearRight = cornerAt(halfColumn + halves, halfRow);
    const farLeft = cornerAt(halfColumn, halfRow + halves);
    const farRight = cornerAt(halfColumn + halves, halfRow + halves);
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

  /**
   * Adds blocks of ground, each so many half squares a side: a quarter of a square, a square, or
   * several squares as one. A block with a corner of a smaller neighbour somewhere along its
   * sides is a fan of triangles round its middle that takes that corner in, so that no gap can
   * open there.
   */
  function addBlocks(blocks: readonly Block[]): void {
    const placeOf = (halfColumn: number, halfRow: number) =>
      halfRow * halfCornersAcross + halfColumn;
    const isACorner = new Set<number>();
    for (const { left, near, side } of blocks) {
      isACorner.add(placeOf(left, near)).add(placeOf(left + side, near));
      isACorner.add(placeOf(left, near + side)).add(placeOf(left + side, near + side));
    }
    for (const { left, near, side } of blocks) {
      const rim: number[] = [];
      const addToRim = (halfColumn: number, halfRow: number) => {
        if (isACorner.has(placeOf(halfColumn, halfRow))) rim.push(cornerAt(halfColumn, halfRow));
      };
      for (let along = 0; along < side; along++) addToRim(left + along, near);
      for (let along = 0; along < side; along++) addToRim(left + side, near + along);
      for (let along = 0; along < side; along++) addToRim(left + side - along, near + side);
      for (let along = 0; along < side; along++) addToRim(left, near + side - along);
      if (rim.length === 4) {
        addSquare(left, near, side);
        continue;
      }
      const middle = cornerAt(left + side / 2, near + side / 2);
      rim.forEach((corner, i) => {
        addTriangle(middle, corner, rim[(i + 1) % rim.length]);
      });
    }
  }

  /** One square as blocks: itself, or its four quarters. */
  const blocksOfSquare = (row: number, column: number, isCut: boolean): Block[] =>
    isCut
      ? [
          { left: 2 * column, near: 2 * row, side: 1 },
          { left: 2 * column + 1, near: 2 * row, side: 1 },
          { left: 2 * column, near: 2 * row + 1, side: 1 },
          { left: 2 * column + 1, near: 2 * row + 1, side: 1 },
        ]
      : [{ left: 2 * column, near: 2 * row, side: 2 }];

  /** The sea floor: one rectangle from the grid's four outermost corners. */
  function addSeaFloor(): void {
    const lastRow = cornersAcross * (cornersAcross - 1);
    addTriangle(0, lastRow, cornersAcross - 1);
    addTriangle(lastRow, lastRow + cornersAcross - 1, cornersAcross - 1);
  }

  const blocks: Block[] = [];
  for (let row = 0; row < config.squares; row++) {
    for (let column = 0; column < config.squares; column++) {
      if (isDrawn(row, column)) {
        blocks.push(...blocksOfSquare(row, column, isCutInFour(row, column)));
      }
    }
  }
  addBlocks(blocks);
  addSeaFloor();

  // From afar: the squares on a tile's rim as they are, and within it so many as one as lie nearly flat.
  const squaresToATile = config.tileSide / squareSide;
  const isOnRim = (alongATile: number) => alongATile === 0 || alongATile === squaresToATile - 1;
  /** Whether so many squares a side may be drawn as one: all are drawn, none on a rim, and no corner of theirs stands off the plain sheet between their four outermost. */
  function mayBeOne(row: number, column: number, side: number): boolean {
    const corner = (down: number, across: number) =>
      heights[(row + down) * cornersAcross + column + across];
    for (let down = 0; down < side; down++) {
      for (let across = 0; across < side; across++) {
        if (isOnRim((row + down) % squaresToATile) || isOnRim((column + across) % squaresToATile))
          return false;
        if (!isDrawn(row + down, column + across)) return false;
      }
    }
    for (let down = 0; down <= side; down++) {
      for (let across = 0; across <= side; across++) {
        const between =
          (corner(0, 0) * (side - across) + corner(0, side) * across) * (side - down) +
          (corner(side, 0) * (side - across) + corner(side, side) * across) * down;
        const off = corner(down, across) - between / (side * side);
        if (Math.abs(off) > config.flatFromAfarWithin) return false;
      }
    }
    return true;
  }
  const blocksFromAfar: Block[] = [];
  function addFromAfar(row: number, column: number, side: number): void {
    if (side === 1) {
      if (!isDrawn(row, column)) return;
      const isAtRim = isOnRim(row % squaresToATile) || isOnRim(column % squaresToATile);
      blocksFromAfar.push(...blocksOfSquare(row, column, isAtRim && isCutInFour(row, column)));
      return;
    }
    if (mayBeOne(row, column, side)) {
      blocksFromAfar.push({ left: 2 * column, near: 2 * row, side: 2 * side });
      return;
    }
    const half = side / 2;
    for (const down of [0, half]) {
      for (const across of [0, half]) addFromAfar(row + down, column + across, half);
    }
  }
  for (let row = 0; row < config.squares; row += SQUARES_AS_ONE_AT_MOST) {
    for (let column = 0; column < config.squares; column += SQUARES_AS_ONE_AT_MOST) {
      addFromAfar(row, column, SQUARES_AS_ONE_AT_MOST);
    }
  }
  order = orderFromAfar;
  addBlocks(blocksFromAfar);
  addSeaFloor();

  // The grit picture lies across the whole square of ground, as it would across a flat sheet.
  const onGritPicture = new Float32Array((corners.length / 3) * 2);
  for (let corner = 0; corner < corners.length / 3; corner++) {
    onGritPicture[corner * 2] = corners[corner * 3] / config.size + 0.5;
    onGritPicture[corner * 2 + 1] = 0.5 - corners[corner * 3 + 2] / config.size;
  }

  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  shape.setAttribute('uv', new BufferAttribute(onGritPicture, 2));
  shape.setIndex(cornerOrder);
  return { shape, orderFromAfar };
}

/**
 * A tile of the ground, and how many of its triangles' corners come before those the sea always
 * covers; of those, how many come first of all as triangles the sea never reaches; and of those, how
 * many lie so high that no water does.
 */
export interface GroundTile {
  shape: BufferGeometry;
  cornersNotCovered: number;
  cornersClear: number;
  cornersDry: number;
  /**
   * The tile from afar: the same corners, and of its coarser triangles those that the sea can
   * reach. None for a tile the sea never reaches.
   */
  fromAfar: BufferGeometry | null;
}

/**
 * Cuts the whole ground into square tiles, each a shape of its own, so that three.js can leave
 * out the tiles that are out of view. Every triangle goes to the tile its middle lies in; the sea
 * floor's two great triangles, far larger than a tile, make a tile of their own. `whole` has all
 * it needs worked out already (its corners' colours and normals), so that two tiles agree along
 * the edge they share; and the corners stay where they are in the world, so that a corner two
 * tiles share is drawn at the very same place by each, and no gap can open between them.
 *
 * A tile's triangles are put in order: those with every corner so deep that the sea's surface
 * always covers it (`isAlwaysCovered`) come last, so that a drawing can leave them out by
 * stopping short; and those with every corner so high that the sea never reaches it
 * (`isAlwaysClear`) come first, so that a drawing can leave those out by starting late: before the
 * rest of them, those with every corner on dry land (`isDry`), which have a shader of their own.
 */
export function cutIntoTiles(
  whole: BufferGeometry,
  orderFromAfar: readonly number[],
  isAlwaysCovered: (x: number, height: number, z: number) => boolean,
  isAlwaysClear: (x: number, height: number, z: number) => boolean,
  isDry: (height: number) => boolean,
): GroundTile[] {
  const corners = whole.getAttribute('position');
  const order = whole.getIndex();
  if (order === null) throw new Error('the ground has no triangles');
  const names = Object.keys(whole.attributes);
  const isCovered = (corner: number) =>
    isAlwaysCovered(corners.getX(corner), corners.getY(corner), corners.getZ(corner));
  const isClear = (corner: number) =>
    isAlwaysClear(corners.getX(corner), corners.getY(corner), corners.getZ(corner));

  /** The tile a triangle belongs to: the one its middle lies in. */
  const tileOf = (a: number, b: number, c: number): string => {
    const span = Math.max(
      Math.abs(corners.getX(a) - corners.getX(b)),
      Math.abs(corners.getX(a) - corners.getX(c)),
      Math.abs(corners.getZ(a) - corners.getZ(b)),
      Math.abs(corners.getZ(a) - corners.getZ(c)),
    );
    const across = Math.floor(
      (corners.getX(a) + corners.getX(b) + corners.getX(c)) / 3 / config.tileSide,
    );
    const down = Math.floor(
      (corners.getZ(a) + corners.getZ(b) + corners.getZ(c)) / 3 / config.tileSide,
    );
    return span > config.tileSide ? 'sea floor' : `${across},${down}`;
  };

  const trianglesOfTile = new Map<
    string,
    { dry: number[]; clear: number[]; between: number[]; covered: number[]; fromAfar: number[] }
  >();
  const trianglesOf = (tile: string) => {
    let triangles = trianglesOfTile.get(tile);
    if (triangles === undefined) {
      triangles = { dry: [], clear: [], between: [], covered: [], fromAfar: [] };
      trianglesOfTile.set(tile, triangles);
    }
    return triangles;
  };
  for (let first = 0; first < order.count; first += 3) {
    const a = order.getX(first);
    const b = order.getX(first + 1);
    const c = order.getX(first + 2);
    const ofKind =
      isCovered(a) && isCovered(b) && isCovered(c)
        ? 'covered'
        : isClear(a) && isClear(b) && isClear(c)
          ? [a, b, c].every((corner) => isDry(corners.getY(corner)))
            ? 'dry'
            : 'clear'
          : 'between';
    trianglesOf(tileOf(a, b, c))[ofKind].push(a, b, c);
  }
  for (let first = 0; first < orderFromAfar.length; first += 3) {
    const a = orderFromAfar[first];
    const b = orderFromAfar[first + 1];
    const c = orderFromAfar[first + 2];
    if (isClear(a) && isClear(b) && isClear(c)) continue;
    trianglesOf(tileOf(a, b, c)).fromAfar.push(a, b, c);
  }

  return [...trianglesOfTile.values()].map(({ dry, clear, between, covered, fromAfar }) => {
    const wholesCorners = [...dry, ...clear, ...between, ...covered];
    // The tile's own corners, numbered as its triangles first name them.
    const ownNumber = new Map<number, number>();
    const tilesOrder = wholesCorners.map((corner) => {
      let own = ownNumber.get(corner);
      if (own === undefined) {
        own = ownNumber.size;
        ownNumber.set(corner, own);
      }
      return own;
    });
    const used = [...ownNumber.keys()];

    const shape = new BufferGeometry();
    for (const name of names) {
      const all = whole.getAttribute(name);
      const values = all.array;
      const own = new Float32Array(used.length * all.itemSize);
      used.forEach((corner, i) => {
        for (let part = 0; part < all.itemSize; part++) {
          own[i * all.itemSize + part] = values[corner * all.itemSize + part];
        }
      });
      shape.setAttribute(name, new BufferAttribute(own, all.itemSize));
    }
    shape.setIndex(tilesOrder);
    // (what three.js goes by to tell whether the tile is in view)
    shape.computeBoundingSphere();
    shape.computeBoundingBox();
    let shapeFromAfar: BufferGeometry | null = null;
    if (fromAfar.length > 0) {
      shapeFromAfar = new BufferGeometry();
      shapeFromAfar.attributes = shape.attributes;
      shapeFromAfar.setIndex(
        fromAfar.map((corner) => {
          const own = ownNumber.get(corner);
          if (own === undefined) throw new Error('a far triangle has a corner its tile has not');
          return own;
        }),
      );
      shapeFromAfar.boundingSphere = shape.boundingSphere;
    }
    return {
      shape,
      cornersNotCovered: dry.length + clear.length + between.length,
      cornersClear: dry.length + clear.length,
      cornersDry: dry.length,
      fromAfar: shapeFromAfar,
    };
  });
}
