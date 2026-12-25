import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
  type Frustum,
  type IUniform,
  type Scene,
} from 'three';
import { FULL_TURN, HALF_TURN, wrap } from '../core/maths';
import { createStillGroup, listThoseShown } from '../core/still-group';
import type { BehindLand, Stretch } from './behind-land';
import { gridWithWholeEdges } from './grid-with-whole-edges';
import type { BreakLines } from './crest-picture';
import { seaConfig, type BreakerStrip } from './sea-config';
import type { SeaInView } from './sea-in-view';
import { waterConfig } from './water-config';
import cloudFragmentShader from './surf-cloud.frag.glsl';
import cloudVertexShader from './surf-cloud.vert.glsl';
import type { WaterSheet } from './water-materials';
import type { Point } from '../world/landmarks';

// The breaker's own mesh: a ribbon round the reef that keeps to the crest of the groundswell's
// wave as it comes in, breaks and runs on, and is the sea along that strip: the sea's own mesh
// leaves it out (crest-place.glsl). It has a lip with two sides (breaker.vert.glsl). A second and
// narrower one lies along the beach, where what is left of the wave breaks again. It lies only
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
  /** The lines its waves break on, on the reef and on the sand. */
  breakLines: BreakLines;
  /** How well it can follow a crest to each of them in a direction, 0 to 1 (crest-rays.ts). */
  crestFollowed: Readonly<Record<keyof BreakLines, (direction: number) => number>>;
  /** Set to 1 while the mesh is drawn, and the sea leaves out its strip. */
  uBreakerShown: { value: number };
}

export interface Breaker {
  readonly isShown: boolean;
  show: (isShown: boolean) => void;
  /** A debug switch: the cloud of puffs over its white water, by itself. */
  showCloud: (isShown: boolean) => void;
  /**
   * Shows each piece that any of the sea may show at (sea-in-view.ts) and that is not behind the land,
   * and the cloud over it, at the level of detail its distance from the eye calls for.
   */
  chooseDetail(eye: Vector3, seaShows: SeaShows, behindLand: BehindLand): void;
  /** Whether any of it, or of its cloud, was shown when its detail was last chosen. */
  readonly isAnyInView: boolean;
  /** Its size, for the debug panel. */
  readonly description: string;
}

type SeaShows = Pick<SeaInView, 'from' | 'to' | 'within'>;

interface Piece {
  mesh: Mesh;
  cloud: Mesh;
  /** Their shapes at each level of detail, the finest first. */
  shapes: readonly BufferGeometry[];
  cloudShapes: readonly BufferGeometry[];
  ofStrip: BreakerStrip;
  /** Points along its stretch of the line the waves break on: it is as near as the nearest. */
  probes: readonly Vector3[];
  lies: WhereItLies;
}

/** What a piece covers of the sea, as high as its mesh ever stands, and its cloud. */
interface WhereItLies {
  mesh: Stretch;
  cloud: Stretch;
}

/** Neighbouring pieces, and what is drawn for all of them where every one of them is far off. */
interface JoinedPieces {
  pieces: readonly Piece[];
  farOff: Mesh;
  /** None where the cloud is not drawn so far off. */
  cloudFarOff: Mesh | null;
  lies: WhereItLies;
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
// The rows of the strip along the shore are numbered from here, and its cloud's height is this one
// (crest-place.glsl's `onShore`).
const SHORE_ROWS_NUMBERED_FROM = 2;
const CLOUD_ON_SHORE = 1;
// A puff's place along the crest is drawn apart from its other number.
const PLACES_NUMBERED_FROM = 100;

/**
 * A number of a puff's own, 0 to 1, by where its cluster stands and which of it it is. (By steps of one length from
 * cluster to cluster they came round again every third: each puff stood where its like did in the cluster beside it, and
 * the front of a wave along the shore was a string of beads.)
 */
const puffsOwn = (direction: number, which: number): number =>
  wrap(Math.sin(direction * 9176.7 + which * 78.233) * 43758.5453, 1);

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
  isOnShore: boolean,
): BufferGeometry {
  const down = config.rows;
  const grid = gridWithWholeEdges({
    across: directions.length,
    down,
    everyColumn,
    everyRow,
    isWholeAtEndsOnly: true,
  });
  const corners = grid.corners.map(({ column, row }) => ({
    direction: directions[column],
    row: row / (down - 1) + (isOnShore ? SHORE_ROWS_NUMBERED_FROM : 0),
  }));
  return shapeOf(corners, grid.triangleCorners);
}

/**
 * The puffs of the cloud over a stretch of the crest: some for the roller and some for the burst at every step.
 * (On the shore there are none for an earlier wave: there it has run out before the next one comes.)
 */
function cloudOf(
  directions: readonly number[],
  everyCluster: number,
  isOnShore: boolean,
): BufferGeometry {
  const { everyColumns, rollers, bursts } = config.cloud;
  const places: number[] = [];
  const puffs: number[] = [];
  const triangleCorners: number[] = [];
  let puff = 0;
  const add = (direction: number, number: number, own: number) => {
    for (const [across, up] of PUFF_CORNERS) {
      places.push(Math.cos(direction), isOnShore ? CLOUD_ON_SHORE : 0, Math.sin(direction));
      puffs.push(across, up, number, own);
    }
    triangleCorners.push(...PUFF_TRIANGLES.map((corner) => corner + 4 * puff));
    puff++;
  };
  const stride = everyColumns * everyCluster;
  for (let column = 0; column < directions.length - 1; column += stride) {
    const direction = directions[column];
    const reach = directions[Math.min(column + stride, directions.length - 1)] - direction;
    // (Each at a place of its own along the crest: gathered at the column, from far off, where the
    // columns taken lie metres apart, they were a row of beads.)
    const placeOf = (which: number) =>
      direction + reach * puffsOwn(direction, PLACES_NUMBERED_FROM + which);
    const own = (which: number) => puffsOwn(direction, which);
    for (let i = 0; i < bursts; i++) {
      const which = rollers + i;
      add(placeOf(which), BURSTS_NUMBERED_FROM + (i + 0.5) / bursts, own(which));
    }
    for (const numberedFrom of isOnShore ? [0] : [EARLIER_WAVE_NUMBERED_FROM, 0]) {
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

/** The first of the levels that reaches so far; -1 if none does. */
function levelAt(distance: number, levels: readonly { within: number }[]): number {
  return levels.findIndex(({ within }) => distance < within);
}

/** Whether any of a piece may show in a part of the view. (They stand at the world's middle: only the shader moves them.) */
const mayShow = ({ geometry }: Mesh, within: Frustum): boolean =>
  geometry.boundingSphere === null || within.intersectsSphere(geometry.boundingSphere);

/**
 * The stretches of reef, or of the shore, along which the swell has a crest to follow, each as the
 * directions of its columns, `columnsApart` metres apart along the line the waves break on.
 */
function stretchesFollowed(
  crestFollowed: (direction: number) => number,
  breakLineFromCentre: (direction: number) => number,
  columnsApart: number,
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
    direction += columnsApart / breakLineFromCentre(direction);
  }
  // (Followed all the way round, it closes on itself.)
  if (stretch.length > 0 && crestFollowed(from) > 0) stretch.push(from + FULL_TURN);
  endStretch();
  return stretches;
}

/** A stretch cut into pieces of so many columns: each shares its last column with the next one's first. */
function piecesOf(stretch: readonly number[], columnsInAPiece: number): number[][] {
  const pieces: number[][] = [];
  for (let first = 0; first < stretch.length - 1; first += columnsInAPiece) {
    pieces.push(stretch.slice(first, first + columnsInAPiece + 1));
  }
  return pieces;
}

export function createBreaker(dependencies: BreakerDependencies): Breaker {
  const { scene, createMaterial, crestFollowed, breakLines, uBreakerShown } = dependencies;
  const { uniforms, breakerDefines } = dependencies;
  const material = createMaterial('breaker');
  const cloudMaterial = new ShaderMaterial({
    uniforms: { ...uniforms },
    defines: {
      ...breakerDefines,
      ...(uniforms.uCrestState.value === null ? {} : { CREST_STATE_FROM_PICTURE: '' }),
    },
    transparent: true,
    depthWrite: false,
    // (What takes no fog is left out of the picture of what is under the sea: under-water-picture.ts.)
    fog: false,
    vertexShader: cloudVertexShader,
    fragmentShader: cloudFragmentShader,
  });
  const group = createStillGroup();
  const clouds = new Group();
  group.add(clouds);
  scene.add(group);
  const joined: JoinedPieces[] = [];
  let columns = 0;
  for (const where of ['reef', 'shore'] as const) {
    const ofStrip = config.strips[where];
    const isOnShore = where === 'shore';
    const breakLineFromCentre = breakLines[where];
    const onLine = (towards: number) =>
      new Vector3(Math.cos(towards), 0, Math.sin(towards)).multiplyScalar(
        breakLineFromCentre(towards),
      );
    const stretches = stretchesFollowed(
      crestFollowed[where],
      breakLineFromCentre,
      ofStrip.columnsApart,
    );
    columns += stretches.flat().length;

    const probesOf = (ofPiece: readonly number[]) =>
      [ofPiece[0], ofPiece[Math.floor(ofPiece.length / 2)], ofPiece[ofPiece.length - 1]].map(
        onLine,
      );
    // The shader moves a piece's corners to the crest, which is never far from the line the waves
    // break on: the piece is in view if a ball round its stretch of that line is.
    const boundsOf = ([start, middle, end]: readonly Vector3[]) =>
      new Sphere(
        middle,
        Math.max(middle.distanceTo(start), middle.distanceTo(end)) + ofStrip.reachFromLine,
      );
    /** (Its outline is seen from the eye as nearly the same by these few points as by all of its columns.) */
    const whereLies = (ofPiece: readonly number[]): WhereItLies => {
      const along = [0, 0.25, 0.5, 0.75, 1].map(
        (part) => ofPiece[Math.round(part * (ofPiece.length - 1))],
      );
      const edge = (directions: readonly number[], reach: number): Point[] =>
        directions.map((towards) => {
          const fromCentre = breakLineFromCentre(towards) + reach;
          return { x: Math.cos(towards) * fromCentre, z: Math.sin(towards) * fromCentre };
        });
      const outline = [
        ...edge(along, ofStrip.reachFromLine),
        ...edge([...along].reverse(), -ofStrip.reachFromLine),
      ];
      const { ocean, cloud } = waterConfig.behindLand.standsUpTo;
      return { mesh: { outline, standsUpTo: ocean }, cloud: { outline, standsUpTo: cloud } };
    };
    const addMesh = (shape: BufferGeometry) => {
      const mesh = new Mesh(shape, material);
      mesh.renderOrder = waterConfig.drawnBeforeLand.breaker;
      group.add(mesh);
      return mesh;
    };
    const addCloud = (shape: BufferGeometry) => {
      const cloud = new Mesh(shape, cloudMaterial);
      // After the sea and before the spray's own sprites, which are drawn at 7.
      cloud.renderOrder = 6.5;
      clouds.add(cloud);
      return cloud;
    };
    const addPiece = (ofPiece: readonly number[]): Piece => {
      const probes = probesOf(ofPiece);
      const shapes = ofStrip.levels.map((level) => strip(ofPiece, level, isOnShore));
      const cloudShapes = ofStrip.cloudLevels.map(({ everyCluster }) =>
        cloudOf(ofPiece, everyCluster, isOnShore),
      );
      const bounds = boundsOf(probes);
      for (const shape of [...shapes, ...cloudShapes]) shape.boundingSphere = bounds;
      const mesh = addMesh(shapes[0]);
      const cloud = addCloud(cloudShapes[0]);
      return { mesh, cloud, shapes, cloudShapes, ofStrip, probes, lies: whereLies(ofPiece) };
    };
    const coarsest = ofStrip.levels[ofStrip.levels.length - 1];
    const cloudsCoarsest = ofStrip.cloudLevels[ofStrip.cloudLevels.length - 1];
    const columnsJoined = config.columnsInAPiece * config.piecesJoinedFarOff;
    for (const together of stretches.flatMap((stretch) => piecesOf(stretch, columnsJoined))) {
      const shape = strip(together, coarsest, isOnShore);
      shape.boundingSphere = boundsOf(probesOf(together));
      let cloudFarOff: Mesh | null = null;
      if (cloudsCoarsest.within === Infinity) {
        const cloudShape = cloudOf(together, cloudsCoarsest.everyCluster, isOnShore);
        cloudShape.boundingSphere = shape.boundingSphere;
        cloudFarOff = addCloud(cloudShape);
      }
      joined.push({
        pieces: piecesOf(together, config.columnsInAPiece).map(addPiece),
        farOff: addMesh(shape),
        cloudFarOff,
        lies: whereLies(together),
      });
    }
  }
  const pieces = joined.flatMap((together) => together.pieces);
  let isAnyInView = false;
  /** (Within null, nothing is.) */
  function showIfSeen(
    mesh: Mesh,
    lies: Stretch,
    within: Frustum | null,
    behindLand: BehindLand,
  ): void {
    mesh.visible = within !== null && mayShow(mesh, within) && !behindLand.hides(lies);
    if (mesh.visible) isAnyInView = true;
  }

  return {
    description: `${columns * config.rows} vertices in ${pieces.length} pieces`,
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

    get isAnyInView() {
      return isAnyInView;
    },
    chooseDetail(eye, seaShows, behindLand) {
      isAnyInView = false;
      const within = group.visible && seaShows.from < seaShows.to ? seaShows.within : null;
      for (const { pieces: together, farOff, cloudFarOff, lies: allLie } of joined) {
        let areAllFarOff = true;
        for (const { mesh, cloud, shapes, cloudShapes, ofStrip, probes } of together) {
          let nearest = Infinity;
          for (const probe of probes) nearest = Math.min(nearest, eye.distanceTo(probe));
          const level = levelAt(nearest, ofStrip.levels);
          const cloudLevel = levelAt(nearest, ofStrip.cloudLevels);
          mesh.geometry = shapes[level];
          cloud.visible = cloudLevel >= 0;
          if (cloud.visible) cloud.geometry = cloudShapes[cloudLevel];
          if (level < shapes.length - 1) areAllFarOff = false;
        }
        const joinedWithin = areAllFarOff ? within : null;
        const eachWithin = areAllFarOff ? null : within;
        showIfSeen(farOff, allLie.mesh, joinedWithin, behindLand);
        if (cloudFarOff !== null) showIfSeen(cloudFarOff, allLie.cloud, joinedWithin, behindLand);
        for (const { mesh, cloud, lies } of together) {
          showIfSeen(mesh, lies.mesh, eachWithin, behindLand);
          showIfSeen(cloud, lies.cloud, cloud.visible ? eachWithin : null, behindLand);
        }
      }
      listThoseShown(clouds);
      listThoseShown(group);
    },
  };
}
