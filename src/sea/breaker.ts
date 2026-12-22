import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
  type IUniform,
  type Scene,
} from 'three';
import { gridWithWholeEdges } from './grid-with-whole-edges';
import { seaConfig } from './sea-config';
import veilFragmentShader from './spray-veil.frag.glsl';
import veilVertexShader from './spray-veil.vert.glsl';
import type { WaterSheet } from './water-materials';

// The breaker's own mesh: a ribbon round the reef that keeps to the crest of the groundswell's
// wave as it comes in, breaks and runs on, and is the sea along that strip: the sea's own mesh
// leaves it out (crest-place.glsl). It has a lip with two sides (breaker.vert.glsl). It lies only
// round the arc in which the crest picture can find a crest. It is cut into pieces, so that those
// out of view are not drawn, and each piece exists at several levels of detail, chosen by how near
// it is to the eye.
//
// With each piece goes a veil of spray that stands along the top of its white water
// (spray-veil.vert.glsl).
//
// (It was once drawn over the sea, hidden in it but where a wave's front stood out, and the two
// surfaces showed through each other: a flat blue blade as a wave stood up, a thin hard line along
// the sea behind it, grey stripes in the white water.)

export interface BreakerDependencies {
  scene: Scene;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
  /** The uniforms every shader shares, and the defines breaker-front.glsl needs: for the veil. */
  uniforms: Record<string, IUniform>;
  breakerDefines: Readonly<Record<string, string>>;
  /** The directions it can follow a crest in (crest-picture.ts). */
  arc: { readonly middle: number; readonly halfWidth: number };
  /** How far from the atoll's centre the line its waves break on lies, in a direction. */
  breakLineFromCentre: (direction: number) => number;
  /** Set to 1 while the mesh is drawn, and the sea leaves out its strip. */
  uBreakerShown: { value: number };
}

export interface Breaker {
  readonly isShown: boolean;
  show: (isShown: boolean) => void;
  /** Shows each piece at the level of detail its distance from the eye calls for. */
  chooseDetail(eye: Vector3): void;
  /** Its size, for the debug panel. */
  readonly description: string;
}

interface Piece {
  mesh: Mesh;
  veil: Mesh;
  /** Their shapes at each level of detail, the finest first. */
  shapes: readonly BufferGeometry[];
  veilShapes: readonly BufferGeometry[];
  /** Points along its stretch of the line the waves break on: it is as near as the nearest. */
  probes: readonly Vector3[];
}

const config = seaConfig.breaker;

// The veil's ribbons, each with rows from its root (0) to its top (1), and how far apart their rows' numbers are:
// spray-veil.vert.glsl tells them apart by it.
const VEIL_RIBBONS = [0, 1, 2];
const VEIL_ROWS = [0, 0.5, 1];
const VEIL_ROW_APART = 2;

/** The corners as the shaders have them: the unit vector out from the atoll's centre (x, z) and the row (y). */
function shapeOf(
  corners: readonly { direction: number; row: number }[],
  triangleCorners: number[],
): BufferGeometry {
  const places = new Float32Array(corners.length * 3);
  corners.forEach(({ direction, row }, corner) => {
    places.set([Math.cos(direction), row, Math.sin(direction)], corner * 3);
  });
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setIndex(triangleCorners);
  return shape;
}

/** The breaker's strip along the crest, its rows evenly from 0 to 1 across it. */
function strip(
  directions: readonly number[],
  { everyColumn, everyRow }: { everyColumn: number; everyRow: number },
): BufferGeometry {
  const down = config.rows;
  const grid = gridWithWholeEdges({ across: directions.length, down, everyColumn, everyRow });
  const corners = grid.corners.map(({ column, row }) => ({
    direction: directions[column],
    row: row / (down - 1),
  }));
  return shapeOf(corners, grid.triangleCorners);
}

/** The veil's ribbons along the crest, one above another in the list of corners. */
function veilRibbons(directions: readonly number[]): BufferGeometry {
  const corners = VEIL_RIBBONS.flatMap((ribbon) =>
    VEIL_ROWS.flatMap((row) =>
      directions.map((direction) => ({ direction, row: VEIL_ROW_APART * ribbon + row })),
    ),
  );
  const across = directions.length;
  const grid = gridWithWholeEdges({ across, down: VEIL_ROWS.length, everyColumn: 1, everyRow: 1 });
  const triangleCorners = VEIL_RIBBONS.flatMap((ribbon) =>
    grid.triangleCorners.map((corner) => corner + ribbon * across * VEIL_ROWS.length),
  );
  return shapeOf(corners, triangleCorners);
}

/** Every `stride`-th item, and always the last, so that neighbouring pieces still meet. */
function everyNth(items: readonly number[], stride: number): number[] {
  return items.filter((_, i) => i % stride === 0 || i === items.length - 1);
}

function detailLevel(distance: number): number {
  return config.levels.findIndex(({ within }) => distance < within);
}

export function createBreaker(dependencies: BreakerDependencies): Breaker {
  const { scene, createMaterial, arc, breakLineFromCentre, uBreakerShown } = dependencies;
  const { uniforms, breakerDefines } = dependencies;
  // The columns are `columnsApart` metres apart along the line the waves break on.
  const directions: number[] = [];
  let direction = arc.middle - arc.halfWidth;
  while (direction < arc.middle + arc.halfWidth) {
    directions.push(direction);
    direction += config.columnsApart / breakLineFromCentre(direction);
  }

  const onLine = (towards: number) =>
    new Vector3(Math.cos(towards), 0, Math.sin(towards)).multiplyScalar(
      breakLineFromCentre(towards),
    );
  const material = createMaterial('breaker');
  const veilMaterial = new ShaderMaterial({
    uniforms: { ...uniforms },
    defines: { ...breakerDefines },
    transparent: true,
    depthWrite: false,
    // (What takes no fog is left out of the picture of what is under the sea: under-water-picture.ts.)
    fog: false,
    side: DoubleSide,
    vertexShader: veilVertexShader,
    fragmentShader: veilFragmentShader,
  });
  const group = new Group();
  scene.add(group);
  const pieces: Piece[] = [];
  for (let first = 0; first < directions.length - 1; first += config.columnsInAPiece) {
    // (a piece shares its last column with the next piece's first)
    const ofPiece = directions.slice(first, first + config.columnsInAPiece + 1);
    const ends = [ofPiece[0], ofPiece[ofPiece.length - 1]].map(onLine);
    const middle = onLine(ofPiece[Math.floor(ofPiece.length / 2)]);
    // The shader moves the piece's corners to the crest, which is never far from the line the
    // waves break on: the piece is in view if a ball round its stretch of that line is.
    const bounds = new Sphere(middle, middle.distanceTo(ends[0]) + config.reachFromLine);
    const shapes = config.levels.map((level) => strip(ofPiece, level));
    const veilShapes = config.levels.map(({ everyColumn }) =>
      veilRibbons(everyNth(ofPiece, everyColumn)),
    );
    for (const shape of [...shapes, ...veilShapes]) shape.boundingSphere = bounds;
    const mesh = new Mesh(shapes[0], material);
    // Before the sea's own meshes, which are drawn at 5: a wave hides much of the sea behind it.
    mesh.renderOrder = 4.5;
    const veil = new Mesh(veilShapes[0], veilMaterial);
    // After the sea and before the spray's own sprites, which are drawn at 7.
    veil.renderOrder = 6.5;
    group.add(mesh, veil);
    pieces.push({ mesh, veil, shapes, veilShapes, probes: [ends[0], middle, ends[1]] });
  }

  return {
    description: `${directions.length * config.rows} vertices in ${pieces.length} pieces`,
    get isShown() {
      return group.visible;
    },
    show(isShown) {
      group.visible = isShown;
      uBreakerShown.value = isShown ? 1 : 0;
    },

    chooseDetail(eye) {
      for (const { mesh, veil, shapes, veilShapes, probes } of pieces) {
        let nearest = Infinity;
        for (const probe of probes) nearest = Math.min(nearest, eye.distanceTo(probe));
        const level = detailLevel(nearest);
        mesh.geometry = shapes[level];
        veil.geometry = veilShapes[level];
      }
    },
  };
}
