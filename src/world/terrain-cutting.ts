import { BufferAttribute, BufferGeometry } from 'three';
import type { TerrainShape } from './terrain-shape';
import { worldConfig } from './world-config';

// The ground cut into square tiles, each a shape of its own, so that three.js can leave out the
// tiles that are out of view; and each tile's triangles put in order by what the sea does to them,
// so that a drawing can leave out a kind of them by starting late or stopping short.

const { tileSide } = worldConfig.terrain;

/** What the cutting asks of the ground: how a corner of it lies to the sea. */
export interface CornersAndSea {
  /** So deep that the sea's surface always covers it. */
  isAlwaysCovered: (x: number, height: number, z: number) => boolean;
  /** So high that the sea's surface never reaches it. */
  isAlwaysClear: (x: number, height: number, z: number) => boolean;
  /** Not under the still sea. */
  isAboveStillSea: (height: number) => boolean;
  /** So high that no water does, its spray and its swash among them. */
  isDry: (height: number) => boolean;
}

/**
 * A tile of the ground. Its triangles come in this order: those on dry land; the others the sea
 * never reaches; those it sometimes does, first the ones above the still sea; and those it always
 * covers. The counts are of the triangles' corners, each from the first: up to where the dry ones
 * end, the clear, those above the still sea and the not always covered.
 */
export interface GroundTile {
  shape: BufferGeometry;
  cornersDry: number;
  cornersClear: number;
  cornersAboveStillSea: number;
  cornersNotCovered: number;
  /**
   * The tile from afar: the same corners, and of its coarser triangles those that the sea can
   * reach. None for a tile the sea never reaches.
   */
  fromAfar: BufferGeometry | null;
}

/** A tile's triangles by kind, as the numbers their corners have in the whole ground. */
interface TilesTriangles {
  dry: number[];
  clear: number[];
  sometimesReached: number[];
  sometimesBare: number[];
  covered: number[];
  fromAfar: number[];
}

/**
 * Every triangle goes to the tile its middle lies in; the sea floor's two great triangles, far
 * larger than a tile, make a tile of their own. The whole ground has all it needs worked out
 * already (its corners' normals), so that two tiles agree along the edge they share; and the
 * corners stay where they are in the world, so that a corner two tiles share is drawn at the very
 * same place by each, and no gap can open between them.
 */
export function cutIntoTiles(ground: TerrainShape, corners: CornersAndSea): GroundTile[] {
  const tiles = sortIntoTiles(ground, corners);
  return tiles.map((triangles) => tileOf(ground.shape, triangles));
}

function sortIntoTiles(
  { shape, orderFromAfar }: TerrainShape,
  { isAlwaysCovered, isAlwaysClear, isAboveStillSea, isDry }: CornersAndSea,
): TilesTriangles[] {
  const position = shape.getAttribute('position');
  const order = shape.getIndex();
  if (order === null) throw new Error('the ground has no triangles');
  // (asked once for each corner: half a dozen triangles meet at it)
  const isCovered = new Uint8Array(position.count);
  const isClear = new Uint8Array(position.count);
  for (let corner = 0; corner < position.count; corner++) {
    const [x, height, z] = [position.getX(corner), position.getY(corner), position.getZ(corner)];
    isCovered[corner] = Number(isAlwaysCovered(x, height, z));
    isClear[corner] = Number(isAlwaysClear(x, height, z));
  }
  const all = (are: Uint8Array, a: number, b: number, c: number) => are[a] + are[b] + are[c] === 3;
  const isOnDryLand = (corner: number) => isDry(position.getY(corner));
  const isAbove = (corner: number) => isAboveStillSea(position.getY(corner));

  const tiles = new Map<string, TilesTriangles>();
  const tileWith = (a: number, b: number, c: number) => {
    const name = nameOfTile(
      [position.getX(a), position.getX(b), position.getX(c)],
      [position.getZ(a), position.getZ(b), position.getZ(c)],
    );
    let tile = tiles.get(name);
    if (tile === undefined) {
      tile = {
        dry: [],
        clear: [],
        sometimesReached: [],
        sometimesBare: [],
        covered: [],
        fromAfar: [],
      };
      tiles.set(name, tile);
    }
    return tile;
  };
  const kindOf = (a: number, b: number, c: number) => {
    if (all(isCovered, a, b, c)) return 'covered';
    if (!all(isClear, a, b, c)) {
      return isAbove(a) && isAbove(b) && isAbove(c) ? 'sometimesReached' : 'sometimesBare';
    }
    return isOnDryLand(a) && isOnDryLand(b) && isOnDryLand(c) ? 'dry' : 'clear';
  };

  for (let first = 0; first < order.count; first += 3) {
    const a = order.getX(first);
    const b = order.getX(first + 1);
    const c = order.getX(first + 2);
    tileWith(a, b, c)[kindOf(a, b, c)].push(a, b, c);
  }
  for (let first = 0; first < orderFromAfar.length; first += 3) {
    const a = orderFromAfar[first];
    const b = orderFromAfar[first + 1];
    const c = orderFromAfar[first + 2];
    if (all(isClear, a, b, c)) continue;
    tileWith(a, b, c).fromAfar.push(a, b, c);
  }
  return [...tiles.values()];
}

type OfThreeCorners = readonly [number, number, number];

/** The name of the tile a triangle's middle lies in. */
function nameOfTile(x: OfThreeCorners, z: OfThreeCorners): string {
  const span = Math.max(
    Math.abs(x[0] - x[1]),
    Math.abs(x[0] - x[2]),
    Math.abs(z[0] - z[1]),
    Math.abs(z[0] - z[2]),
  );
  if (span > tileSide) return 'sea floor';
  const across = Math.floor((x[0] + x[1] + x[2]) / 3 / tileSide);
  const down = Math.floor((z[0] + z[1] + z[2]) / 3 / tileSide);
  return `${across},${down}`;
}

function tileOf(ground: BufferGeometry, triangles: TilesTriangles): GroundTile {
  const { dry, clear, sometimesReached, sometimesBare, covered, fromAfar } = triangles;
  // The tile's own corners, numbered as its triangles first name them.
  const ownNumber = new Map<number, number>();
  const inOrder = [dry, clear, sometimesReached, sometimesBare, covered];
  const [cornersDry, cornersClear, cornersAboveStillSea, cornersNotCovered] = inOrder.map(
    (_, last) => inOrder.slice(0, last + 1).flat().length,
  );
  const order = inOrder.flat().map((corner) => {
    let own = ownNumber.get(corner);
    if (own === undefined) {
      own = ownNumber.size;
      ownNumber.set(corner, own);
    }
    return own;
  });

  const shape = new BufferGeometry();
  for (const [name, all] of Object.entries(ground.attributes)) {
    const own = new Float32Array(ownNumber.size * all.itemSize);
    for (const [corner, number] of ownNumber) {
      for (let part = 0; part < all.itemSize; part++) {
        own[number * all.itemSize + part] = all.array[corner * all.itemSize + part];
      }
    }
    shape.setAttribute(name, new BufferAttribute(own, all.itemSize));
  }
  shape.setIndex(order);
  // (what three.js goes by to tell whether the tile is in view)
  shape.computeBoundingSphere();
  shape.computeBoundingBox();

  return {
    shape,
    cornersDry,
    cornersClear,
    cornersAboveStillSea,
    cornersNotCovered,
    fromAfar: fromAfar.length > 0 ? sameCornersIn(shape, fromAfar, ownNumber) : null,
  };
}

/** Other triangles of a tile's own corners. */
function sameCornersIn(
  tile: BufferGeometry,
  triangles: readonly number[],
  ownNumber: ReadonlyMap<number, number>,
): BufferGeometry {
  const shape = new BufferGeometry();
  shape.attributes = tile.attributes;
  shape.setIndex(
    triangles.map((corner) => {
      const own = ownNumber.get(corner);
      if (own === undefined) throw new Error('a far triangle has a corner its tile has not');
      return own;
    }),
  );
  shape.boundingSphere = tile.boundingSphere;
  return shape;
}
