import { BufferAttribute, BufferGeometry, type Sphere } from 'three';
import { letShapeGoOnceSent } from '../core/let-go-once-sent';
import { wrap } from '../core/maths';
import { gridWithWholeEdges, type GridWithWholeEdges } from './grid-with-whole-edges';
import { breakerConfig } from './breaker-config';

// The two meshes of the breaker, for a stretch of the crest given as the directions of its columns:
// the strip that is the sea there, and the cloud of puffs over its white water. A corner says
// which way it lies from the atoll's centre and where across the strip, or on its puff; how far out
// the crest is and how high the wave stands is the shaders' to find (breaker.vert.glsl,
// surf-cloud.vert.glsl).

const config = breakerConfig.mesh;

// The rows of the strip along the shore are numbered from here, and its cloud's height is this one
// (crest-place.glsl's `onShore`).
const SHORE_ROWS_NUMBERED_FROM = 2;
const CLOUD_ON_SHORE = 1;

// A puff's corners, across it and up, and the two triangles they make.
const PUFF_CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
const PUFF_TRIANGLES = [0, 1, 2, 0, 2, 3];
// The bursts' puffs have numbers this much higher than the rollers', and those of the earlier wave's
// roller this much (surf-cloud.vert.glsl).
const BURSTS_NUMBERED_FROM = 2;
const EARLIER_WAVE_NUMBERED_FROM = 4;
// A puff's place along the crest is drawn apart from its other number.
const PLACES_NUMBERED_FROM = 100;

function shapeOf(places: readonly number[], order: BufferAttribute | number[], bounds: Sphere) {
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.setIndex(order);
  shape.boundingSphere = bounds;
  return shape;
}

/** How finely a strip is drawn: every so many of its columns are kept, and of its rows. */
interface StripDetail {
  everyColumn: number;
  everyRow: number | readonly number[];
}

/** What makes the strips, their rows evenly from 0 to 1 across them. */
export function createStripMaker() {
  // (strips of as many columns, as finely drawn, have the order of their triangles in common)
  const grids = new Map<
    string,
    { corners: GridWithWholeEdges['corners']; order: BufferAttribute }
  >();

  function gridOf(across: number, detail: StripDetail) {
    const name = [across, detail.everyColumn, detail.everyRow].join();
    let grid = grids.get(name);
    if (grid === undefined) {
      const size = { across, down: config.rows, ...detail, isWholeAtEndsOnly: true };
      const { corners, triangleCorners } = gridWithWholeEdges(size);
      const numbers = corners.length > 0xffff ? Uint32Array : Uint16Array;
      grid = { corners, order: new BufferAttribute(numbers.from(triangleCorners), 1) };
      grids.set(name, grid);
    }
    return grid;
  }

  return function stripShape(
    directions: readonly number[],
    detail: StripDetail,
    isOnShore: boolean,
    bounds: Sphere,
  ): BufferGeometry {
    const { corners, order } = gridOf(directions.length, detail);
    const rowsFrom = isOnShore ? SHORE_ROWS_NUMBERED_FROM : 0;
    const places = corners.flatMap(({ column, row }) => [
      Math.cos(directions[column]),
      row / (config.rows - 1) + rowsFrom,
      Math.sin(directions[column]),
    ]);
    const shape = shapeOf(places, order, bounds);
    letShapeGoOnceSent(shape);
    return shape;
  };
}

/**
 * A number of a puff's own, 0 to 1, by where its cluster stands and which of it it is. (By steps of one length from
 * cluster to cluster they came round again every third: each puff stood where its like did in the cluster beside it, and
 * the front of a wave along the shore was a string of beads.)
 */
const puffsOwn = (direction: number, which: number): number =>
  wrap(Math.sin(direction * 9176.7 + which * 78.233) * 43758.5453, 1);

/**
 * The cloud: some puffs for the roller and some for the burst at every so many of its clusters.
 * (On the shore there are none for an earlier wave: there it has run out before the next one comes.)
 */
export function cloudShape(
  directions: readonly number[],
  everyCluster: number,
  isOnShore: boolean,
  bounds: Sphere,
): BufferGeometry {
  const { everyColumns, rollers, bursts } = config.cloud;
  const places: number[] = [];
  const puffs: number[] = [];
  const triangleCorners: number[] = [];
  const addPuff = (direction: number, number: number, own: number) => {
    const first = places.length / 3;
    triangleCorners.push(...PUFF_TRIANGLES.map((corner) => first + corner));
    for (const [across, up] of PUFF_CORNERS) {
      places.push(Math.cos(direction), isOnShore ? CLOUD_ON_SHORE : 0, Math.sin(direction));
      puffs.push(across, up, number, own);
    }
  };
  const lastColumn = directions.length - 1;
  const stride = everyColumns * everyCluster;
  for (let column = 0; column < lastColumn; column += stride) {
    const direction = directions[column];
    const reach = directions[Math.min(column + stride, lastColumn)] - direction;
    // (Each at a place of its own along the crest: gathered at the column, from far off, where the
    // columns taken lie metres apart, they were a row of beads.)
    const placeOf = (which: number) =>
      direction + reach * puffsOwn(direction, PLACES_NUMBERED_FROM + which);
    for (let i = 0; i < bursts; i++) {
      const which = rollers + i;
      const number = BURSTS_NUMBERED_FROM + (i + 0.5) / bursts;
      addPuff(placeOf(which), number, puffsOwn(direction, which));
    }
    for (const numberedFrom of isOnShore ? [0] : [EARLIER_WAVE_NUMBERED_FROM, 0]) {
      for (let i = 0; i < rollers; i++) {
        addPuff(placeOf(i), numberedFrom + 1 - (i + 0.5) / rollers, puffsOwn(direction, i));
      }
    }
  }
  const shape = shapeOf(places, triangleCorners, bounds);
  shape.setAttribute('aPuff', new BufferAttribute(new Float32Array(puffs), 4));
  letShapeGoOnceSent(shape);
  return shape;
}
