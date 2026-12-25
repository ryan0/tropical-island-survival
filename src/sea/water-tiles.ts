import {
  Sphere,
  Vector3,
  type Frustum,
  type Group,
  type Mesh,
  type Scene,
  type ShaderMaterial,
} from 'three';
import { FULL_TURN, lengthOfSides, smoothstep } from '../core/maths';
import { createStillGroup, listThoseShown } from '../core/still-group';
import type { Point } from '../world/landmarks';
import type { BehindLand, Stretch } from './behind-land';
import { waterConfig } from './water-config';
import { createWaterStrip } from './water-strip';

// The rings of water that waves move, the ocean's (wave-mesh.ts) and the lagoon's (lagoon-mesh.ts), are cut into
// tiles: a tile out of view is not drawn at all, and each exists at three levels of detail, chosen by how near it
// is to the camera. Both rings have the same columns, so that where the one ends and the other begins they share
// every corner, and no gap can open between them however the water moves.

/** Inside a tile only every so many of its columns and rows are drawn. */
export interface Detail {
  columns: number;
  rows: number;
}

export interface TileLayout {
  /** The directions of its columns, and how many rows it has. */
  directions: readonly number[];
  rows: number;
  /** Where its point in a row lies, in one of those directions. */
  pointAt: (direction: number, row: number) => Point;
  /** The finest first. */
  detail: readonly Detail[];
  material: ShaderMaterial;
  /** Its finest level's, where that has one of its own. */
  materialNearEye?: ShaderMaterial;
}

export interface WaterTiles {
  /** Every tile at every level of detail. */
  group: Group;
  add: (layout: TileLayout) => void;
  /** How many there are. */
  count: () => number;
  /** Shows each tile in view and not behind the land at the level of detail its distance calls for; hides the rest. */
  showInView: (view: Frustum, eye: Vector3, behindLand: BehindLand) => void;
  /** A debug switch: while it is on no tile is drawn at its finest, to see what the finest costs. */
  drawCoarsely: (isCoarse: boolean) => void;
}

export interface WaterTilesConfig {
  /** A tile shows the finest while the nearest of its probe points is this near the camera (m), and the next this near. */
  finestDetailWithin: number;
  middleDetailWithin: number;
  /** A tile's probe points lie over it no further apart than this, from its first row to its last. */
  probesAtMostApart: number;
  /** It is drawn only if a ball this big round one of them is in view. */
  probeRadius: number;
}

interface Tile extends Stretch {
  /** The finest level of detail first. */
  levels: readonly Mesh[];
  /** Points spread over it at sea level: it is in view, and as near, as they are. */
  probes: readonly Vector3[];
}

// The weight that spaces the columns is summed in this many steps round the ring.
const WEIGHT_STEPS = 4000;
// The bounds leave room for the waves to move the mesh.
const ROOM_FOR_WAVES = 10;
const NOT_SHOWN = -1;

/**
 * The direction of each column round the rings, the last a full turn from the first. The columns
 * are evenly spaced in the sum of a weight that is larger to the south, so they are closer there.
 */
export function columnDirections(): Float32Array {
  const { columns, southernColumns } = waterConfig.waveMesh;
  // The weight summed from direction 0 to the end of each step.
  const totals = [0];
  for (let i = 0; i < WEIGHT_STEPS; i++) {
    const direction = ((i + 0.5) / WEIGHT_STEPS) * FULL_TURN;
    const southward = smoothstep(southernColumns.from, southernColumns.to, Math.sin(direction));
    totals.push(totals[i] + 1 + southernColumns.extra * southward);
  }
  const directions = new Float32Array(columns + 1);
  for (let column = 0, step = 0; column <= columns; column++) {
    const target = (totals[WEIGHT_STEPS] * column) / columns;
    while (step < WEIGHT_STEPS - 1 && totals[step + 1] < target) step++;
    const withinStep = (target - totals[step]) / (totals[step + 1] - totals[step]);
    directions[column] = ((step + withinStep) / WEIGHT_STEPS) * FULL_TURN;
  }
  directions[0] = 0;
  directions[columns] = FULL_TURN;
  return directions;
}

/** The columns of each sector of the rings, its last the first of the next. */
export function sectorsOfColumns(): number[][] {
  const { columns, sectors } = waterConfig.waveMesh;
  const directions = columnDirections();
  const columnsPerSector = columns / sectors;
  return Array.from({ length: sectors }, (_, sector) => {
    const first = sector * columnsPerSector;
    return Array.from(directions.subarray(first, first + columnsPerSector + 1));
  });
}

export function createWaterTiles(
  scene: Scene,
  config: WaterTilesConfig,
  renderOrder: number,
  standsUpTo: number,
): WaterTiles {
  const group = createStillGroup();
  scene.add(group);
  const tiles: Tile[] = [];
  const probeBall = new Sphere(new Vector3(), config.probeRadius);
  let isDrawnCoarsely = false;

  function levelOf(layout: TileLayout, every: Detail, material: ShaderMaterial): Mesh {
    const { mesh } = createWaterStrip(
      {
        across: layout.directions.length,
        down: layout.rows,
        everyColumn: every.columns,
        everyRow: every.rows,
        pointAt: (column, row) => layout.pointAt(layout.directions[column], row),
        height: 0,
        roomForWaves: ROOM_FOR_WAVES,
      },
      material,
    );
    mesh.renderOrder = renderOrder;
    group.add(mesh);
    return mesh;
  }

  /**
   * A tile is a curved strip, so a sphere round it would be in view far more often than the tile
   * itself, and its middle can be far from the eye while its end is underfoot. Instead a spread of
   * points stands for it: on its two edges and the three quarter lines between, no further apart
   * than the balls round them reach. Tiles on the north side are up to 180 m long, so fewer points
   * would leave gaps and the sea would vanish there.
   */
  function probePoints({ directions, rows, pointAt }: TileLayout): Vector3[] {
    const probes: Vector3[] = [];
    const lastColumn = directions.length - 1;
    for (let quarter = 0; quarter <= 4; quarter++) {
      const direction = directions[(quarter * lastColumn) / 4];
      const from = pointAt(direction, 0);
      const to = pointAt(direction, rows - 1);
      const long = lengthOfSides(from.x - to.x, from.z - to.z);
      const steps = Math.ceil(long / config.probesAtMostApart);
      for (let step = 0; step <= steps; step++) {
        const along = step / steps;
        probes.push(
          new Vector3(from.x + (to.x - from.x) * along, 0, from.z + (to.z - from.z) * along),
        );
      }
    }
    return probes;
  }

  /** The points round its edge, once round: along its two ends at every quarter, and up and down its two sides. */
  function outlineOf({ directions, rows, pointAt }: TileLayout): Point[] {
    const lastColumn = directions.length - 1;
    const outline: Point[] = [];
    const quarters = [0, 1, 2, 3, 4];
    for (const quarter of quarters) {
      outline.push(pointAt(directions[Math.round((quarter * lastColumn) / 4)], 0));
    }
    for (const quarter of quarters) {
      outline.push(pointAt(directions[Math.round(((4 - quarter) * lastColumn) / 4)], rows - 1));
    }
    return outline;
  }

  function isInView(tile: Tile, view: Frustum): boolean {
    for (const probe of tile.probes) {
      probeBall.center.copy(probe);
      if (view.intersectsSphere(probeBall)) return true;
    }
    return false;
  }

  function distanceFromNearestProbe(tile: Tile, eye: Vector3): number {
    let nearest = Infinity;
    for (const probe of tile.probes) {
      nearest = Math.min(nearest, lengthOfSides(eye.x - probe.x, eye.z - probe.z));
    }
    // (the probes are at sea level, so the eye's height is its height above them)
    return lengthOfSides(nearest, eye.y);
  }

  function detailLevel(distance: number): number {
    if (distance < config.finestDetailWithin) return 0;
    return distance < config.middleDetailWithin ? 1 : 2;
  }

  return {
    group,

    add(layout) {
      const { material, materialNearEye = material } = layout;
      tiles.push({
        levels: layout.detail.map((every, level) =>
          levelOf(layout, every, level === 0 ? materialNearEye : material),
        ),
        probes: probePoints(layout),
        outline: outlineOf(layout),
        standsUpTo,
      });
    },

    count: () => tiles.length,

    showInView(view, eye, behindLand) {
      for (const tile of tiles) {
        const { levels } = tile;
        let shownLevel = NOT_SHOWN;
        if (isInView(tile, view) && !behindLand.hides(tile)) {
          const level = detailLevel(distanceFromNearestProbe(tile, eye));
          shownLevel = isDrawnCoarsely ? Math.max(level, 1) : level;
        }
        for (let level = 0; level < levels.length; level++) {
          levels[level].visible = level === shownLevel;
        }
      }
      listThoseShown(group);
    },

    drawCoarsely(isCoarse) {
      isDrawnCoarsely = isCoarse;
    },
  };
}
