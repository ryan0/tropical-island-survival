import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
  type IUniform,
  type Scene,
} from 'three';
import { FULL_TURN, HALF_TURN, wrap } from '../core/maths';
import { gridWithWholeEdges } from './grid-with-whole-edges';
import { seaConfig } from './sea-config';
import cloudFragmentShader from './surf-cloud.frag.glsl';
import cloudVertexShader from './surf-cloud.vert.glsl';
import type { WaterSheet } from './water-materials';

// The breaker's own mesh: a ribbon round the reef that keeps to the crest of the groundswell's
// wave as it comes in, breaks and runs on, and is the sea along that strip: the sea's own mesh
// leaves it out (crest-place.glsl). It has a lip with two sides (breaker.vert.glsl). It lies only
// along the stretches of reef on which there is one crest to follow (crest-rays.ts), whichever way
// the swell comes from. It is cut into pieces, so that those out of view are not drawn, and each piece exists at several levels of detail, chosen by how near
// it is to the eye.
//
// With each piece goes the cloud its white water throws up: soft puffs that ride on it
// (surf-cloud.vert.glsl).
//
// (It was once drawn over the sea, hidden in it but where a wave's front stood out, and the two
// surfaces showed through each other: a flat blue blade as a wave stood up, a thin hard line along
// the sea behind it, grey stripes in the white water.)

export interface BreakerDependencies {
  scene: Scene;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
  /** The uniforms every shader shares, and the defines breaker-front.glsl needs: for the cloud. */
  uniforms: Record<string, IUniform>;
  breakerDefines: Readonly<Record<string, string>>;
  /** How well it can follow a crest in a direction, 0 to 1 (crest-rays.ts). */
  crestFollowed: (direction: number) => number;
  /** How far from the atoll's centre the line its waves break on lies, in a direction. */
  breakLineFromCentre: (direction: number) => number;
  /** Set to 1 while the mesh is drawn, and the sea leaves out its strip. */
  uBreakerShown: { value: number };
}

export interface Breaker {
  readonly isShown: boolean;
  show: (isShown: boolean) => void;
  /** A debug switch: the cloud of puffs over its white water, by itself. */
  showCloud: (isShown: boolean) => void;
  /** Shows each piece at the level of detail its distance from the eye calls for. */
  chooseDetail(eye: Vector3): void;
  /** Its size, for the debug panel. */
  readonly description: string;
}

interface Piece {
  mesh: Mesh;
  cloud: Mesh;
  /** Their shapes at each level of detail, the finest first. */
  shapes: readonly BufferGeometry[];
  cloudShapes: readonly BufferGeometry[];
  /** Points along its stretch of the line the waves break on: it is as near as the nearest. */
  probes: readonly Vector3[];
}

const config = seaConfig.breaker;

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
// Numbers that never fall into step with one another, for each puff's own.
const GOLDEN_SHARE = 0.618034;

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
  { everyColumn, everyRow }: { everyColumn: number; everyRow: number | readonly number[] },
): BufferGeometry {
  const down = config.rows;
  const grid = gridWithWholeEdges({ across: directions.length, down, everyColumn, everyRow });
  const corners = grid.corners.map(({ column, row }) => ({
    direction: directions[column],
    row: row / (down - 1),
  }));
  return shapeOf(corners, grid.triangleCorners);
}

/** The puffs of the cloud over a stretch of the crest: some for the roller and some for the burst at every step. */
function cloudOf(directions: readonly number[], everyCluster: number): BufferGeometry {
  const { everyColumns, rollers, bursts } = config.cloud;
  const places: number[] = [];
  const puffs: number[] = [];
  const triangleCorners: number[] = [];
  let puff = 0;
  const add = (direction: number, number: number, own: number) => {
    for (const [across, up] of PUFF_CORNERS) {
      places.push(Math.cos(direction), 0, Math.sin(direction));
      puffs.push(across, up, number, own);
    }
    triangleCorners.push(...PUFF_TRIANGLES.map((corner) => corner + 4 * puff));
    puff++;
  };
  const stride = everyColumns * everyCluster;
  for (let column = 0; column < directions.length - 1; column += stride) {
    const direction = directions[column];
    const reach = directions[Math.min(column + stride, directions.length - 1)] - direction;
    const own = (which: number) => wrap(which * GOLDEN_SHARE + direction * 97, 1);
    // (Each at a place of its own along the crest: gathered at the column, from far off, where the
    // columns taken lie metres apart, they were a row of beads.)
    const placeOf = (which: number) => direction + reach * wrap(which * GOLDEN_SHARE, 1);
    for (let i = 0; i < bursts; i++) {
      const which = rollers + i;
      add(placeOf(which), BURSTS_NUMBERED_FROM + (i + 0.5) / bursts, own(which));
    }
    for (const numberedFrom of [EARLIER_WAVE_NUMBERED_FROM, 0]) {
      for (let i = 0; i < rollers; i++) {
        add(placeOf(i), numberedFrom + 1 - (i + 0.5) / rollers, own(i));
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute('aPuff', new BufferAttribute(new Float32Array(puffs), 4));
  shape.setIndex(triangleCorners);
  return shape;
}

function levelAt(distance: number, levels: readonly { within: number }[]): number {
  return levels.findIndex(({ within }) => distance < within);
}

/**
 * The stretches of reef along which the swell has a crest to follow, each as the directions of its
 * columns, which are `columnsApart` metres apart along the line the waves break on.
 */
function stretchesFollowed(
  crestFollowed: (direction: number) => number,
  breakLineFromCentre: (direction: number) => number,
): number[][] {
  const stretches: number[][] = [];
  let stretch: number[] = [];
  const endStretch = () => {
    if (stretch.length > 1) stretches.push(stretch);
    stretch = [];
  };
  // (Round from where there is no crest, if there is such a place, so that no stretch is cut by the start.)
  let from = -HALF_TURN;
  while (from < HALF_TURN && crestFollowed(from) > 0) from += 0.01;
  let direction = from;
  while (direction < from + FULL_TURN) {
    if (crestFollowed(direction) > 0) stretch.push(direction);
    else endStretch();
    direction += config.columnsApart / breakLineFromCentre(direction);
  }
  // (Followed all the way round, it closes on itself.)
  if (stretch.length > 0 && crestFollowed(from) > 0) stretch.push(from + FULL_TURN);
  endStretch();
  return stretches;
}

/** A stretch cut into pieces: each shares its last column with the next one's first. */
function piecesOf(stretch: readonly number[]): number[][] {
  const pieces: number[][] = [];
  for (let first = 0; first < stretch.length - 1; first += config.columnsInAPiece) {
    pieces.push(stretch.slice(first, first + config.columnsInAPiece + 1));
  }
  return pieces;
}

export function createBreaker(dependencies: BreakerDependencies): Breaker {
  const { scene, createMaterial, crestFollowed, breakLineFromCentre, uBreakerShown } = dependencies;
  const { uniforms, breakerDefines } = dependencies;
  const stretches = stretchesFollowed(crestFollowed, breakLineFromCentre);

  const onLine = (towards: number) =>
    new Vector3(Math.cos(towards), 0, Math.sin(towards)).multiplyScalar(
      breakLineFromCentre(towards),
    );
  const material = createMaterial('breaker');
  const cloudMaterial = new ShaderMaterial({
    uniforms: { ...uniforms },
    defines: { ...breakerDefines },
    transparent: true,
    depthWrite: false,
    // (What takes no fog is left out of the picture of what is under the sea: under-water-picture.ts.)
    fog: false,
    vertexShader: cloudVertexShader,
    fragmentShader: cloudFragmentShader,
  });
  const group = new Group();
  const clouds = new Group();
  group.add(clouds);
  scene.add(group);
  const pieces: Piece[] = [];
  for (const ofPiece of stretches.flatMap(piecesOf)) {
    const ends = [ofPiece[0], ofPiece[ofPiece.length - 1]].map(onLine);
    const middle = onLine(ofPiece[Math.floor(ofPiece.length / 2)]);
    // The shader moves the piece's corners to the crest, which is never far from the line the
    // waves break on: the piece is in view if a ball round its stretch of that line is.
    const bounds = new Sphere(middle, middle.distanceTo(ends[0]) + config.reachFromLine);
    const shapes = config.levels.map((level) => strip(ofPiece, level));
    const cloudShapes = config.cloud.levels.map(({ everyCluster }) =>
      cloudOf(ofPiece, everyCluster),
    );
    for (const shape of [...shapes, ...cloudShapes]) shape.boundingSphere = bounds;
    const mesh = new Mesh(shapes[0], material);
    // Before the sea's own meshes, which are drawn at 5: a wave hides much of the sea behind it.
    mesh.renderOrder = 4.5;
    const cloud = new Mesh(cloudShapes[0], cloudMaterial);
    // After the sea and before the spray's own sprites, which are drawn at 7.
    cloud.renderOrder = 6.5;
    group.add(mesh);
    clouds.add(cloud);
    pieces.push({ mesh, cloud, shapes, cloudShapes, probes: [ends[0], middle, ends[1]] });
  }

  return {
    description: `${stretches.flat().length * config.rows} vertices in ${pieces.length} pieces, ${stretches.length} stretches of reef`,
    get isShown() {
      return group.visible;
    },
    show(isShown) {
      group.visible = isShown;
      uBreakerShown.value = isShown ? 1 : 0;
    },

    showCloud(isShown) {
      clouds.visible = isShown;
    },

    chooseDetail(eye) {
      for (const { mesh, cloud, shapes, cloudShapes, probes } of pieces) {
        let nearest = Infinity;
        for (const probe of probes) nearest = Math.min(nearest, eye.distanceTo(probe));
        mesh.geometry = shapes[levelAt(nearest, config.levels)];
        cloud.geometry = cloudShapes[levelAt(nearest, config.cloud.levels)];
      }
    },
  };
}
