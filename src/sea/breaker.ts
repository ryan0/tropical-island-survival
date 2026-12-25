import {
  Group,
  Mesh,
  ShaderMaterial,
  type BufferGeometry,
  type Frustum,
  type IUniform,
  type Scene,
  type Vector3,
} from 'three';
import { createStillGroup, listThoseShown } from '../core/still-group';
import { switchedOn } from '../shaders/defines';
import type { BehindLand, Stretch } from './behind-land';
import { breakerConfig, type BreakerStrip } from './breaker-config';
import {
  boundsOf,
  piecesOf,
  probesOf,
  stretchesFollowed,
  whereLies,
  type WhereItLies,
} from './breaker-line';
import { cloudShape, createStripMaker } from './breaker-strip';
import type { BreakLines } from './crest-picture';
import type { SeaInView } from './sea-in-view';
import cloudFragmentShader from './surf-cloud.frag.glsl';
import cloudVertexShader from './surf-cloud.vert.glsl';
import { surfPuffsDefines } from './surf-puffs';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';

// The breaker's own mesh: a ribbon round the reef that keeps to the crest of the groundswell's
// wave as it comes in, breaks and runs on, and is the sea along that strip: the sea's own mesh
// leaves it out (crest-place.glsl). It has a lip with two sides (breaker.vert.glsl). A second and
// narrower one lies along the beach, where what is left of the wave breaks again. It lies only
// along the stretches of reef on which there is one crest to follow (crest-rays.ts), whichever way
// the swell comes from. It is cut into pieces, so that those out of view are not drawn, and each
// piece exists at several levels of detail, chosen by how near it is to the eye.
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
  probes: readonly Vector3[];
  lies: WhereItLies;
}

/** Neighbouring pieces, and what is drawn for all of them where every one of them is far off. */
interface JoinedPieces {
  pieces: readonly Piece[];
  farOff: Mesh;
  /** None where the cloud is not drawn so far off. */
  cloudFarOff: Mesh | null;
  lies: WhereItLies;
}

const config = breakerConfig.mesh;
// After the sea and before the spray's own sprites, which are drawn at 7.
const CLOUD_DRAWN = 6.5;

function createCloudMaterial(
  uniforms: Record<string, IUniform>,
  breakerDefines: Readonly<Record<string, string>>,
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms },
    defines: {
      ...breakerDefines,
      ...surfPuffsDefines,
      ...switchedOn({ CREST_STATE_FROM_PICTURE: uniforms.uCrestState.value !== null }),
    },
    transparent: true,
    depthWrite: false,
    // (What takes no fog is left out of the picture of what is under the sea: under-water-picture.ts.)
    fog: false,
    vertexShader: cloudVertexShader,
    fragmentShader: cloudFragmentShader,
  });
}

/** The first of the levels that reaches so far; -1 if none does. */
function levelAt(distance: number, levels: readonly { within: number }[]): number {
  return levels.findIndex(({ within }) => distance < within);
}

/** Whether any of a piece may show in a part of the view. (They stand at the world's middle: only the shader moves them.) */
const mayShow = ({ geometry }: Mesh, within: Frustum): boolean =>
  geometry.boundingSphere === null || within.intersectsSphere(geometry.boundingSphere);

/** Gives a piece the shapes for how far it is from the eye. Returns whether it is far enough to be at its coarsest. */
function setDetail({ mesh, cloud, shapes, cloudShapes, ofStrip, probes }: Piece, eye: Vector3) {
  let nearest = Infinity;
  for (const probe of probes) nearest = Math.min(nearest, eye.distanceTo(probe));
  const level = levelAt(nearest, ofStrip.levels);
  const cloudLevel = levelAt(nearest, ofStrip.cloudLevels);
  mesh.geometry = shapes[level];
  cloud.visible = cloudLevel >= 0;
  if (cloud.visible) cloud.geometry = cloudShapes[cloudLevel];
  return level === shapes.length - 1;
}

export function createBreaker(dependencies: BreakerDependencies): Breaker {
  const { scene, createMaterial, crestFollowed, breakLines, uBreakerShown } = dependencies;
  const material = createMaterial('breaker');
  const cloudMaterial = createCloudMaterial(dependencies.uniforms, dependencies.breakerDefines);
  const group = createStillGroup();
  const clouds = new Group();
  group.add(clouds);
  scene.add(group);
  const stripShape = createStripMaker();
  let columns = 0;

  function addMesh(shape: BufferGeometry): Mesh {
    const mesh = new Mesh(shape, material);
    mesh.renderOrder = waterConfig.drawnBeforeLand.breaker;
    group.add(mesh);
    return mesh;
  }
  function addCloud(shape: BufferGeometry): Mesh {
    const cloud = new Mesh(shape, cloudMaterial);
    cloud.renderOrder = CLOUD_DRAWN;
    clouds.add(cloud);
    return cloud;
  }

  /** The strip along one of the two lines, in pieces. */
  function addStrip(where: keyof BreakLines): JoinedPieces[] {
    const ofStrip = config.strips[where];
    const { reachFromLine } = ofStrip;
    const isOnShore = where === 'shore';
    const line = breakLines[where];
    const coarsest = ofStrip.levels[ofStrip.levels.length - 1];
    const cloudsCoarsest = ofStrip.cloudLevels[ofStrip.cloudLevels.length - 1];

    const addPiece = (ofPiece: readonly number[]): Piece => {
      const probes = probesOf(ofPiece, line);
      const bounds = boundsOf(probes, reachFromLine);
      const shapes = ofStrip.levels.map((level) => stripShape(ofPiece, level, isOnShore, bounds));
      const cloudShapes = ofStrip.cloudLevels.map(({ everyCluster }) =>
        cloudShape(ofPiece, everyCluster, isOnShore, bounds),
      );
      return {
        mesh: addMesh(shapes[0]),
        cloud: addCloud(cloudShapes[0]),
        shapes,
        cloudShapes,
        ofStrip,
        probes,
        lies: whereLies(ofPiece, line, reachFromLine),
      };
    };
    const addJoined = (together: readonly number[]): JoinedPieces => {
      const bounds = boundsOf(probesOf(together, line), reachFromLine);
      return {
        cloudFarOff:
          cloudsCoarsest.within === Infinity
            ? addCloud(cloudShape(together, cloudsCoarsest.everyCluster, isOnShore, bounds))
            : null,
        pieces: piecesOf(together, config.columnsInAPiece).map(addPiece),
        farOff: addMesh(stripShape(together, coarsest, isOnShore, bounds)),
        lies: whereLies(together, line, reachFromLine),
      };
    };

    const stretches = stretchesFollowed(crestFollowed[where], line, ofStrip.columnsApart);
    columns += stretches.flat().length;
    const columnsJoined = config.columnsInAPiece * config.piecesJoinedFarOff;
    return stretches.flatMap((stretch) => piecesOf(stretch, columnsJoined)).map(addJoined);
  }

  const joined = [...addStrip('reef'), ...addStrip('shore')];
  const pieceCount = joined.flatMap(({ pieces }) => pieces).length;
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
    description: `${columns * config.rows} vertices in ${pieceCount} pieces`,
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
      for (const { pieces, farOff, cloudFarOff, lies: allLie } of joined) {
        let areAllFarOff = true;
        for (const piece of pieces) if (!setDetail(piece, eye)) areAllFarOff = false;
        const joinedWithin = areAllFarOff ? within : null;
        const eachWithin = areAllFarOff ? null : within;
        showIfSeen(farOff, allLie.mesh, joinedWithin, behindLand);
        if (cloudFarOff !== null) showIfSeen(cloudFarOff, allLie.cloud, joinedWithin, behindLand);
        for (const { mesh, cloud, lies } of pieces) {
          showIfSeen(mesh, lies.mesh, eachWithin, behindLand);
          showIfSeen(cloud, lies.cloud, cloud.visible ? eachWithin : null, behindLand);
        }
      }
      listThoseShown(clouds);
      listThoseShown(group);
    },
  };
}
