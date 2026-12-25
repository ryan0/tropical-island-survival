import { withItsStalk } from './arrowroot';
import { paintFernFronds } from './atoll-fern-picture';
import { paintBayCedarShoots } from './bay-cedar-picture';
import { withItsPetals } from './spider-lily';
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  MeshLambertMaterial,
  Quaternion,
  RGBADepthPacking,
  RepeatWrapping,
  Vector3,
  type BufferGeometry,
  type IUniform,
  type Material,
  type Scene,
  Texture,
  type WebGLRenderer,
} from 'three';
import { FULL_TURN, lengthOfSides, mix, type Rgb, smoothstep } from '../../core/maths';
import type { Random, Range } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import type { NearInstances } from '../near-instances';
import type { IsletZones } from '../islet-zones';
import { soilPatches } from '../ground-patterns';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import { spotBeside } from '../placing';
import type { StandingRoom } from '../standing-room';
import type { ViewToSpare } from '../view-to-spare';
import type { SeaReach } from '../../sea/sea-reach';
import { createRockMaterial } from '../rocks/rock-material';
import type { IsInRock } from '../rocks/rocks';
import type { TouchingThing } from '../touch-shades/touch-shades';
import { crownsOver, type Crown, type CrownKind } from '../tree-cover-map';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import { leafAtlasWith, WOOD_IS_READ_FROM } from './leaf-atlas';
import { barkLaidWithoutRepeating, meanBrightness, type BarkLaying } from './bark-laying';
import { createCordiaSpray } from './cordia-leaves';
import { asPandanusLeaves, bearingFruitOnSome } from './pandanus';
import { asAHeliotropesLeaf, createHeliotropeRosette } from './heliotrope-leaves';
import { ROSETTE_SHAPES, readsPlainPatch, withPlainPatch } from './leaf-rosettes';
import { asANaupakasLeaf, createNaupakaRosette } from './naupaka-leaves';
import { createPisoniaSpray } from './pisonia-leaves';
import {
  inShadeOfLeaves,
  lightLeavesInTheOpen,
  lightLeavesFromBothSides,
  neverBlackInShade,
  petalsKeepTheirOwnColour,
  shiningAsWaxDoes,
  skyOnItsLeaves,
  type Gloss,
  type SkyOnALeaf,
} from './leaf-light';
import { DEAD_WOOD_CUTOFF, paintDeadWood } from './dead-wood-picture';
import { paintDeadFrondPicture, paintFreshFrondPicture } from './dead-frond-picture';
import { createFarShapes } from './far-shapes';
import { FROND_CUTOFF } from './palm-pictures';
import {
  softenedPicture,
  tonedPicture,
  withItsVeinsDeepened,
  type PlantPhotographs,
} from './photographs';
import { palmsConfig } from './palms-config';
import { createPlantModels, TALL_HEDGE_GROWN, type PlantModel } from './plant-models';
import type { PlantScans } from './scans';
import { wearingRootStubs } from './root-stubs';
import { grainedAlongItsLength } from './wood-grain';
import { castByItsHealth, type HealthDiffers } from './plant-health';
import { plantsConfig, type PlantKindConfig } from './plants-config';
import { drawSprigPictures, SPRIG_CELL_SHOWS } from './rosette-pictures';
import { withItsBark } from './noni';
import { withItsRunnerAndFlower } from './sea-purslane';
import { EDGE_OF, smoothEdged } from './smooth-edges';
import { stirredByTheWind, type Stirs } from './wind-in-plants';
import { worldConfig } from '../world-config';

export interface PlantsDependencies {
  /** A stream of its own for each kind's places, by the kind's name. (Their shapes come from streams of their own.) */
  randomFor: (kind: string) => Random;
  /** What stands where: each plant asks it for room, and is written down in it. */
  standingRoom: StandingRoom;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land: the plants grow in belts that follow its shores. */
  isletZones: IsletZones;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** How high the sea ever reaches, at a place. */
  seaReach: SeaReach;
  /** The leaves that are cut from photographs. */
  photographs: PlantPhotographs;
  /** The shapes that are scans of real things. */
  scans: PlantScans;
  /** Draws, once, the pictures of sprigs that are drawn as their own leaves near to. */
  renderer: WebGLRenderer;
  /** The uniforms every shader shares: a shape for close up reads where the eye is. */
  uniforms: Record<string, IUniform>;
  /** Draws a rosette's own leaves for the rosettes nearest the eye. */
  nearInstances: NearInstances;
  /** The palms' bark, for the stumps of palms. */
  palmBarkPicture: Texture;
  /** The palms' crowns: what falls from a palm, its fronds and its nuts, lies under it. */
  palmCrowns: readonly Crown[];
  instanceCells: InstanceCells;
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
  /** For the one mesh of the plants as they stand from afar (far-shapes.ts). */
  scene: Scene;
}

/** One mesh of a kind of plant; a kind of several parts has them standing in the same places. */
interface PlantPart {
  model: PlantModel;
  material: Material;
  /** For a part cut out of a picture: its shadow must be cut out the same. */
  shadowMaterial?: Material;
  /** What its shape for close up is drawn with: the material that opens its cups by degrees. */
  closeUpMaterial?: Material;
  /** And its shadow, which must open as it does. */
  closeUpShadowMaterial?: Material;
  /** For a kind whose sprigs are drawn as their own leaves for the nearest of them: that shape, and what it is drawn with. */
  sprigAsLeaves?: {
    shapes: readonly BufferGeometry[];
    material: Material;
    /** So many of the kind's sprigs at most, the nearest, are drawn so. */
    atMost: number;
    /** How far the pools of them reach, which their growing goes by (near-instances.ts). */
    reachShare: { value: number };
  };
  /**
   * For a kind whose leaves are one size however large it stands: its large ones, of `fromSize`
   * and over, are drawn with this model, made `grown` times as large each way, and not with the
   * usual one made larger.
   */
  larger?: { model: PlantModel; fromSize: number; grown: number };
  /**
   * What each plant's own colour is multiplied by for this part alone: for a kind whose leaves
   * and wood share that colour, and whose leaves' picture wants what no toning of it can give
   * (more blue than its photograph has).
   */
  tint?: Rgb;
  /** Bark: it does not take the cast a plant's leaves have from its health (plant-health.ts). */
  isWood?: true;
}

/** A spot of ground a plant is offered: where it is, and where that lies on the ring of land. */
interface Spot {
  x: number;
  z: number;
  /** The ground's height above still sea level. */
  height: number;
  /** Metres behind the back of the ocean beach, and of the lagoon's: negative on the beach. */
  behindOcean: number;
  behindLagoon: number;
  /** How hard the sea's salt beats on its ocean shore, 0 in the lee to 1. */
  exposure: number;
  /** How much of the grove of tall trees stands over it, 0 to 1. */
  grove: number;
  /** Whether it is by one already there of the kind's group (plants-config.ts, `gathers`), and not a spot of its own. */
  isInAGroup: boolean;
}

interface PlantKind {
  /** Its meshes carry it, so that a tool can find one of the kind to look at (tools/look/plant-bench.ts). */
  name: string;
  config: PlantKindConfig;
  parts: PlantPart[];
  /** The size of one planted here, or 0 for none. It may draw random numbers, but only once the ground is the right height. */
  sizeAt: (spot: Spot) => number;
  chooseColour: (colour: Color) => void;
  /** For a kind that stands over the ground and drops its litter on it: what kind of crown it has. */
  crownKind?: CrownKind;
  /**
   * For a kind that grows in one stretch of the ring only: the directions from the atoll's
   * centre its spots are tried between (radians). Tried all round, nearly every try would miss.
   */
  triedBetween?: readonly [from: number, to: number];
}

export interface Plants {
  /** The crown of every shrub and tree as it lies over the ground, for the litter under it. */
  crowns: Crown[];
  /** Every hard thing that lies or stands on the ground, for its shade where it touches it. */
  touching: TouchingThing[];
  /** Once a frame, for what stands in the plants' place from afar. */
  update(eye: Vector3, view: ViewToSpare): void;
}

const PLANTED_IN_ORDER = [
  'groveTree',
  'broadleafTree',
  'treeHeliotrope',
  'screwPine',
  'beachShrub',
  'scrubBush',
  'beachSunflower',
  'rosette',
  'fern',
  'sproutedNut',
  'stump',
  'fallenTrunk',
  // (the driftwood before what falls from the palms, which then keeps clear of it: a frond lay
  // through a log that was not yet there to ask about)
  'driftwood',
  'driftwoodLog',
  'vineMat',
  'peaMat',
  'fallenFrond',
  'freshFrond',
  'deadBush',
  'fallenLeaf',
  'coralLump',
  'coconut',
  // (the hedge's young last of all: they come up where there is room among what is there)
  'youngBeachShrub',
  // (and the sticks of driftwood after them: thin things, which lie where room is left and
  // move nothing else)
  'driftwoodStickBroken',
  'driftwoodStickCrooked',
  'driftwoodStickForked',
  // (the kinds added on 24 December 2026, where there is room left among all of those)
  'bayCedar',
  'arrowroot',
  'seaPurslane',
  'noni',
] as const;

/** A long thing that lies on the ground is asked for room at these shares of its length, and keeps this far from wood (m). */
const ALONG_A_LYING_THING = [0.08, 0.3, 0.5, 0.7, 0.92];
const LYING_THINGS_CLEAR_OF_WOOD = 0.1;

/** How unequal the groups of a kind that gathers are: at 1 each draws as many as the next; higher, the first of them more. */
const SOME_GATHER_MORE = 1.7;

/** A plant's foot is set this far into the ground, for one of size 1 (m); none here is over twice that size. */
const FOOT_IN_THE_GROUND = 0.08;
const SUNK_AT_MOST = 2 * FOOT_IN_THE_GROUND;

/** How a kind varies in its form if its settings do not say (plants-config.ts, `variesInForm`). */
const AS_MOST_KINDS_VARY = { leans: 0.06, across: [0.85, 1.15], tall: [0.8, 1.15] } as const;

/** A crown's litter lies within this share of how far the model's leaves reach, at their widest. */
const CROWN_SHARE_OF_REACH = 0.8;

/** How far a model reaches from its foot, level, at size 1. */
function levelReachOf(model: PlantModel): number {
  if (model.extent !== undefined) return model.extent.level;
  model.full.computeBoundingBox();
  const box = model.full.boundingBox;
  if (box === null) return 0;
  return Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
}

// The side of the squares a kind is cut into that names none. All of a square is drawn with its
// full shape while any of it is near enough for that, so a square's own size is how much further
// off than `simplerBeyond` the full shape goes on being drawn: at 32 m a spider lily's, meant for
// within 14 m, was drawn 50 m off, and a frame had a sixth more triangles for no more to see.
const CELL_SIZE = 14;
const DEGREE = FULL_TURN / 360;
// The grove's trees are tried for between the grove's own directions and this many degrees beyond.
const GROVE_TRIED_BEYOND = 3;
/** For what grows or opens as the eye nears with no pool that may be full: its distances as they are. */
const NO_POOL_TO_FILL = { value: 1 };
/** How a shader measures from the eye: as the pool does by whose reach it goes (near-instances.ts), or over the ground. */
const measuredAlong = (reachShare: { value: number }) =>
  reachShare === NO_POOL_TO_FILL ? 'xz' : 'xyz';

/**
 * Has a material draw each instance of a shape at its full size within the first of two distances
 * from the eye and at none at the second: what is drawn only for the nearest of a kind rises out
 * of what is drawn there anyway, and is not suddenly there. `name` is its shader's.
 */
function growingAsTheEyeNears(
  material: MeshLambertMaterial,
  uniforms: Record<string, IUniform>,
  [fully, notAtAll]: readonly [number, number],
  name: string,
  reachShare: { value: number } = NO_POOL_TO_FILL,
  /** Only where the pool reaches so far: none of it up to the first share, all from the second. */
  growsWhereReaching: readonly [none: number, all: number] | null = null,
): MeshLambertMaterial {
  const inAThicket =
    growsWhereReaching === null
      ? ''
      : ` transformed *= clamp( ( uNearReach - ${growsWhereReaching[0].toFixed(3)} ) / ${(growsWhereReaching[1] - growsWhereReaching[0]).toFixed(3)}, 0.0, 1.0 );`;
  const measured = measuredAlong(reachShare);
  const patchBefore = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = uniforms.uCameraPosition;
    shader.uniforms.uNearReach = reachShare;
    shader.vertexShader =
      'uniform vec3 uCameraPosition;\nuniform float uNearReach;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          '#ifdef USE_INSTANCING',
          // (where the instance is in the world: its own matrix places it within its square
          // (instance-cells.ts), and measured from that alone every fallen leaf on the island
          // was further than nine metres from any eye and drawn at no size, from the day they
          // were given this, 7 December 2026, to the next)
          // (By even steps. Eased at both ends it went half as fast again half way, and at a
          // run along the hedge its leaves grew from a tenth to nine tenths in five frames.)
          ` transformed *= clamp( ( ${notAtAll.toFixed(1)} * uNearReach - distance( ( modelMatrix * instanceMatrix[3] ).${measured}, uCameraPosition.${measured} ) ) / max( ${(notAtAll - fully).toFixed(1)} * uNearReach, 0.001 ), 0.0, 1.0 );`,
          inAThicket,
          '#endif',
        ].join('\n'),
      );
  };
  return material;
}

/**
 * Has a material move each corner of a shape for close up between where it is when open and
 * where it is when shut (plant-triangles.ts, `addOpening`), by how far the corner is from the eye.
 * The shadows' material is given the same, or a shrub's shadow would be its open shape's from
 * any distance. `name` must differ for each material's shader (leaf-light.ts says why).
 */
function openingByDegrees<Opening extends Material>(
  material: Opening,
  uniforms: Record<string, IUniform>,
  name: string,
  { from, by }: { from: number; by: number },
  reachShare: { value: number } = NO_POOL_TO_FILL,
): Opening {
  const measured = measuredAlong(reachShare);
  const howFarShut = [
    '#ifdef USE_INSTANCING',
    ' vec4 cornerPlaced = modelMatrix * instanceMatrix * vec4( position, 1.0 );',
    '#else',
    ' vec4 cornerPlaced = modelMatrix * vec4( position, 1.0 );',
    '#endif',
    `float shut = smoothstep( ${by.toFixed(1)} * uNearReach, ${from.toFixed(1)} * uNearReach, distance( cornerPlaced.${measured}, uCameraPosition.${measured} ) );`,
  ].join('\n');
  const patchBefore = material.onBeforeCompile.bind(material);
  // (its distances are part of its shader, and so of its shader's name)
  material.customProgramCacheKey = () => `${name}, from ${from} m by ${by} m, ${measured}`;
  material.onBeforeCompile = (shader, renderer) => {
    patchBefore(shader, renderer);
    // (the shared camera uniform, not three.js's own: docs/DEVICE_NOTES.md)
    shader.uniforms.uCameraPosition = uniforms.uCameraPosition;
    shader.uniforms.uNearReach = reachShare;
    const isLit = shader.vertexShader.includes('#include <defaultnormal_vertex>');
    const wood =
      from === plantsConfig.closeUpOpens.from ? plantsConfig.shrubsWoodOpens : { from, by };
    const howFarShutIfWood = `if ( uv.x > ${WOOD_IS_READ_FROM.toFixed(4)} ) shut = smoothstep( ${wood.by.toFixed(1)}, ${wood.from.toFixed(1)}, distance( cornerPlaced.xz, uCameraPosition.xz ) );`;
    shader.vertexShader =
      'attribute vec3 shutPosition;\nattribute vec3 shutNormal;\nuniform vec3 uCameraPosition;\nuniform float uNearReach;\n' +
      (isLit
        ? shader.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `${howFarShut}\n${howFarShutIfWood}\nvec3 objectNormal = mix( normal, shutNormal, shut );`,
            )
            .replace(
              '#include <begin_vertex>',
              'vec3 transformed = mix( position, shutPosition, shut );',
            )
        : shader.vertexShader.replace(
            '#include <begin_vertex>',
            `${howFarShut}\n${howFarShutIfWood}\nvec3 transformed = mix( position, shutPosition, shut );`,
          ));
  };
  return material;
}

/** How far a thing that lies on the ground reaches in its model: from so far to so far along it, and so far to each side (m). */
interface Footprint {
  from: number;
  to: number;
  aside: number;
}

/** How high a kind's model stands (m), as it is drawn from far off. */
function heightOf(model: PlantModel): number {
  if (model.extent !== undefined) return model.extent.highestFromAfar;
  const shape = model.simpler ?? model.full;
  shape.computeBoundingBox();
  return shape.boundingBox?.max.y ?? 0;
}

function footprintOf(model: BufferGeometry): Footprint {
  model.computeBoundingBox();
  const box = model.boundingBox;
  if (box === null) throw new Error('a model with no corners cannot lie on the ground');
  return { from: box.min.x, to: box.max.x, aside: Math.max(-box.min.z, box.max.z) };
}

/**
 * How a thing of that footprint lies at a spot, turned by `yaw` and of that scale: tilted so
 * that its two ends rest on the ground (`pitch`, about its breadth) and it leans as the ground
 * does across it (`roll`, about its length), with its own middle at `height`; and how far the
 * ground under its middle or its sides is from the plane it lies in (m).
 */
function laidOnTheGround(
  { from, to, aside }: Footprint,
  x: number,
  z: number,
  yaw: number,
  scaleAlong: number,
  scaleAside: number,
  groundHeight: (x: number, z: number) => number,
): { pitch: number; roll: number; height: number; groundCurvesBy: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const heightAt = (along: number, across: number) =>
    groundHeight(
      x + along * scaleAlong * cos + across * scaleAside * sin,
      z - along * scaleAlong * sin + across * scaleAside * cos,
    );
  const middle = (from + to) / 2;
  const atFoot = heightAt(from, 0);
  const atTip = heightAt(to, 0);
  const atLeft = heightAt(middle, -aside);
  const atRight = heightAt(middle, aside);
  const rises = (atTip - atFoot) / (to - from);
  const planeAtMiddle = (atFoot + atTip) / 2;
  return {
    pitch: Math.atan2(atTip - atFoot, (to - from) * scaleAlong),
    roll: -Math.atan2(atRight - atLeft, 2 * aside * scaleAside),
    height: atFoot - from * rises,
    groundCurvesBy: Math.max(
      Math.abs(heightAt(middle, 0) - planeAtMiddle),
      Math.abs((atLeft + atRight) / 2 - planeAtMiddle),
    ),
  };
}

/** A leaf is drawn where the leaf atlas is more opaque than this. */
const LEAF_CUTOFF = 0.5;

export function createPlants(dependencies: PlantsDependencies): Plants {
  const { groundHeight, landmarks, isletZones, isInRock, instanceCells, photographs } =
    dependencies;
  /** Whether the sea may reach the foot of what stands at a place (the still sea lies at 0). */
  const maySeaReach = (x: number, y: number, z: number) =>
    y <= dependencies.seaReach.clearAbove(x, z);
  const { standingRoom } = dependencies;
  // (each kind's own stream, set as its planting begins: its rule and its colours draw from it)
  let random: Random = dependencies.randomFor('before any');
  const { kinds } = plantsConfig;
  const models = createPlantModels(dependencies.scans);
  type LeafyLook = Pick<
    PlantPart,
    'material' | 'shadowMaterial' | 'closeUpMaterial' | 'closeUpShadowMaterial'
  >;
  /** A leaf atlas as a picture for the graphics card. */
  function leafAtlasPicture(atlas: HTMLCanvasElement): CanvasTexture {
    const picture = new CanvasTexture(atlas);
    picture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
    keepCoverageFarOff(picture, LEAF_CUTOFF, true);
    return picture;
  }
  /** How much sky the leaves of a kind have to mirror: a tree's crown, whose shade is lit through its own leaves, is a roof. */
  const skyOver = (lightInItsShade: number): SkyOnALeaf =>
    lightInItsShade === 0 ? plantsConfig.skyOnALeaf.inTheOpen : plantsConfig.skyOnALeaf.inARoof;
  /** What a leafy kind is drawn with, from its leaf atlas: every kind's is the one shader. */
  function leafyLook(
    atlas: HTMLCanvasElement,
    opens: { from: number; by: number } = plantsConfig.closeUpOpens,
    lightInItsShade = 0,
    reachShare: { value: number } = NO_POOL_TO_FILL,
  ): LeafyLook {
    return leafyLookOf(leafAtlasPicture(atlas), opens, lightInItsShade, reachShare);
  }
  /**
   * The same from an atlas's picture, so that two looks may share one. `inTheOpen` is for a
   * plant of few leaves that stands in the open, whose shade is filled with light (leaf-light.ts,
   * `lightLeavesInTheOpen`): the light through one of its leaves, by colour.
   */
  function leafyLookOf(
    picture: CanvasTexture,
    opens: { from: number; by: number },
    lightInItsShade: number,
    reachShare: { value: number },
    inTheOpen: Rgb | null = null,
  ): LeafyLook {
    // (a look whose shader differs has a name of its own: leaf-light.ts says why)
    // (a tree's roof is seen from underneath, where its leaves glow; a bush's leaves are seen
    // from beside it, and their undersides are in its shade)
    const undersideGives = lightInItsShade === 0 ? plantsConfig.undersideOfABushsLeafGives : 1;
    const named = (name: string) =>
      (lightInItsShade === 0
        ? `${name}, its undersides ${undersideGives} as light`
        : `${name}, ${lightInItsShade} of the light in its shade`) +
      (inTheOpen === null ? '' : ', in the open');
    const leafMaterial = (name: string) => {
      const plain = smoothEdged(
        new MeshLambertMaterial({
          map: picture,
          alphaTest: LEAF_CUTOFF,
          side: DoubleSide,
          vertexColors: true,
        }),
      );
      const lit =
        inTheOpen === null
          ? neverBlackInShade(
              lightLeavesFromBothSides(plain, named(name), null, undersideGives),
              plantsConfig.leastLightOnALeaf.ofABush,
            )
          : lightLeavesInTheOpen(plain, named(name), {
              through: inTheOpen,
              undersideGives,
              fromTheSand: plantsConfig.sandsLightOnALeafInTheOpen,
            });
      const underItsSky = skyOnItsLeaves(lit, skyOver(lightInItsShade));
      return lightInItsShade === 0
        ? underItsSky
        : inShadeOfLeaves(underItsSky, lightInItsShade, plantsConfig.sunComesRoundALeafInACrown);
    };
    const shadowMaterial = () =>
      new MeshDepthMaterial({
        depthPacking: RGBADepthPacking,
        map: picture,
        alphaTest: LEAF_CUTOFF,
      });
    const inTheWind = (material: MeshLambertMaterial) =>
      stirredByTheWind(material, dependencies.uniforms, 'leaves on their twigs');
    return {
      material: inTheWind(leafMaterial('leaf atlas')),
      shadowMaterial: shadowMaterial(),
      closeUpMaterial: inTheWind(
        openingByDegrees(
          leafMaterial('leaf atlas'),
          dependencies.uniforms,
          named('leaf atlas, close up'),
          opens,
          reachShare,
        ),
      ),
      closeUpShadowMaterial: openingByDegrees(
        shadowMaterial(),
        dependencies.uniforms,
        "leaf atlas's shadow, close up",
        opens,
        reachShare,
      ),
    };
  }
  // A kind whose leaves stand in rosettes at its twigs' ends (leaf-rosettes.ts). The nearest of
  // its rosettes are drawn as their own leaves, growing out as the eye comes near; further off
  // each is a card bearing a picture of those same leaves, so that near and far are the one plant.
  const { rosettes } = plantsConfig;
  function rosetteLook({
    name,
    leaf,
    tone,
    createShape,
    veinsDeepened = rosettes.veinsDeepened,
    prepare = (picture) => picture,
    gloss = null,
    atMost,
    through,
    opens = plantsConfig.closeUpOpens,
    lightInItsShade = 0,
  }: {
    /** Names its shaders. */
    name: string;
    leaf: HTMLImageElement;
    tone: Rgb;
    createShape: (which: number, isLaidOpen: boolean) => BufferGeometry;
    /** How far its picture's veins are drawn out (photographs.ts); as most kinds' if left out. */
    veinsDeepened?: number;
    /** What else its picture wants before it is read. */
    prepare?: (picture: HTMLCanvasElement) => HTMLCanvasElement;
    /** How its leaves shine; they do not if left out. */
    gloss?: Gloss | null;
    /** So many of its rosettes at most, the nearest, are drawn leaf by leaf. */
    atMost: number;
    /** How much of the light on a leaf's far side shows through it, by colour. */
    through: Rgb;
    opens?: { from: number; by: number };
    /** The share of the sun's light that reaches a leaf in the shade of the leaves above it: none if left out. */
    lightInItsShade?: number;
  }): {
    look: LeafyLook;
    lookInTheOpen: () => LeafyLook;
    asLeaves: NonNullable<PlantPart['sprigAsLeaves']>;
  } {
    const leafPicture = withPlainPatch(
      prepare(withItsVeinsDeepened(tonedPicture(leaf, 512, 256, tone), veinsDeepened)),
    );
    const picture = new CanvasTexture(leafPicture);
    picture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
    const shapes = Array.from({ length: ROSETTE_SHAPES }, (_, which) => createShape(which, false));
    const litFromBothSides = skyOnItsLeaves(
      neverBlackInShade(
        petalsKeepTheirOwnColour(
          lightLeavesFromBothSides(
            new MeshLambertMaterial({ map: picture, side: DoubleSide, vertexColors: true }),
            name,
            through,
          ),
          through,
          (at) => readsPlainPatch(leafPicture, at),
        ),
        plantsConfig.leastLightOnALeaf.ofABush,
      ),
      skyOver(lightInItsShade),
    );
    // (a crown's leaves near the eye are lit as the same crown's further off are)
    const lit =
      lightInItsShade === 0
        ? litFromBothSides
        : inShadeOfLeaves(
            litFromBothSides,
            lightInItsShade,
            plantsConfig.sunComesRoundALeafInACrown,
          );
    const laidOpen = shapes.map((_, which) => createShape(which, true));
    // How far the pools of its leaves reach (near-instances.ts): the leaves grow by it, and a
    // shrub's cups sink under them by it, over the same steps. (A tree's shapes open from
    // further off than its leaves are drawn, by distances of their own.)
    const reachShare = { value: 1 };
    const atlas = leafAtlasPicture(
      leafAtlasWith(
        models.leafAtlas,
        drawSprigPictures(dependencies.renderer, laidOpen, picture),
        [1, 1, 1],
        { shedsLeaves: true },
      ),
    );
    const cupsSinkBy = opens === plantsConfig.closeUpOpens ? reachShare : NO_POOL_TO_FILL;
    const look = leafyLookOf(atlas, opens, lightInItsShade, cupsSinkBy);
    for (const shape of laidOpen) shape.dispose();
    return {
      look,
      // (the same from the same picture, for those of the kind that stand in the open with no
      // bush round them: made when it is asked for, since most kinds have none such)
      lookInTheOpen: () => leafyLookOf(atlas, opens, lightInItsShade, cupsSinkBy, through),
      asLeaves: {
        shapes,
        atMost,
        material: stirredByTheWind(
          growingAsTheEyeNears(
            gloss === null ? lit : shiningAsWaxDoes(lit, gloss),
            dependencies.uniforms,
            [
              opens === plantsConfig.closeUpOpens
                ? rosettes.grownWithin
                : rosettes.grownWithinOnATree,
              rosettes.within,
            ],
            name,
            reachShare,
            opens === plantsConfig.closeUpOpens ? null : rosettes.growOnATreeWhereReaching,
          ),
          dependencies.uniforms,
          'leaves by themselves',
        ),
        reachShare,
      },
    };
  }
  const {
    look: naupaka,
    lookInTheOpen: naupakaLookInTheOpen,
    asLeaves: naupakaRosette,
  } = rosetteLook({
    name: 'naupaka leaves',
    leaf: photographs.naupakaLeaf,
    tone: plantsConfig.tones.naupakaLeaf,
    createShape: createNaupakaRosette,
    prepare: asANaupakasLeaf,
    gloss: rosettes.gloss,
    atMost: rosettes.atMost,
    through: rosettes.through,
  });
  const naupakaInTheOpen = naupakaLookInTheOpen();
  // (a heliotrope's leaf is silky with down, and does not shine)
  const { look: heliotrope, asLeaves: heliotropeRosette } = rosetteLook({
    name: 'heliotrope leaves',
    leaf: photographs.heliotropeLeaf,
    tone: plantsConfig.tones.heliotropeLeaf,
    createShape: createHeliotropeRosette,
    // (its photograph's blotches are the light through one leaf, and not its veins)
    veinsDeepened: 0.15,
    prepare: asAHeliotropesLeaf,
    lightInItsShade: plantsConfig.lightInAHeliotropesShade,
    atMost: rosettes.atMostOfATree,
    through: rosettes.throughAFeltedLeaf,
    opens: plantsConfig.closeUpOpensOnATree,
  });
  /** A tree's bark, cut from a photograph, laid along and round its wood without its repeating showing. */
  function treeBark(
    name: string,
    photograph: HTMLImageElement,
    {
      tone,
      lightened,
      broad,
      evened,
      winds,
      softened,
      shownFrom,
      foot,
      scars,
    }: Pick<BarkLaying, 'broad' | 'winds' | 'softened' | 'shownFrom' | 'foot' | 'scars'> & {
      tone: readonly [red: number, green: number, blue: number];
      lightened: number;
      evened: number;
    },
  ): MeshLambertMaterial {
    const toned = tonedPicture(photograph, 512, 512, tone);
    if (evened > 0) {
      // Its darks and lights are brought this far towards its own mean colour: a dark
      // photograph lightened to a pale trunk's tone has its black cracks left black and its
      // lights burnt white, "glitter".
      const onToned = toned.getContext('2d');
      if (onToned === null) throw new Error("the bark's picture cannot be drawn on");
      const dots = onToned.getImageData(0, 0, toned.width, toned.height).data;
      const mean = [0, 0, 0];
      for (let i = 0; i < dots.length; i += 4) {
        mean[0] += dots[i];
        mean[1] += dots[i + 1];
        mean[2] += dots[i + 2];
      }
      const count = dots.length / 4;
      onToned.globalAlpha = evened;
      onToned.fillStyle = `rgb(${mean[0] / count},${mean[1] / count},${mean[2] / count})`;
      onToned.fillRect(0, 0, toned.width, toned.height);
      onToned.globalAlpha = 1;
    }
    const picture = new CanvasTexture(toned);
    picture.wrapS = RepeatWrapping;
    picture.wrapT = RepeatWrapping;
    picture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
    const bark = barkLaidWithoutRepeating(
      new MeshLambertMaterial({
        map: picture,
        color: new Color().setScalar(lightened),
        vertexColors: true,
      }),
      {
        name,
        mean: meanBrightness(picture.image as HTMLCanvasElement),
        broad,
        winds,
        softened,
        shownFrom,
        foot,
        scars,
        offTheGround: plantsConfig.lightOffTheGroundOnBark,
      },
    );
    return stirredByTheWind(bark, dependencies.uniforms, 'wood');
  }
  const heliotropeBark = treeBark(
    'heliotrope bark',
    photographs.heliotropeBark,
    plantsConfig.barks.heliotrope,
  );
  const pisoniaBark = treeBark('pisonia bark', photographs.pisoniaBark, plantsConfig.barks.pisonia);
  const cordiaBark = treeBark('cordia bark', photographs.cordiaBark, plantsConfig.barks.cordia);
  const pandanusBark = treeBark(
    'pandanus bark',
    photographs.pandanusBark,
    plantsConfig.barks.pandanus,
  );
  // The pandanus's leaves, the dead ones under its heads and its fruit read one picture, laid
  // again and again along a leaf.
  const pandanusLeafPicture = new CanvasTexture(
    asPandanusLeaves(
      tonedPicture(photographs.pandanusLeaf, 512, 256, plantsConfig.tones.pandanusLeaf),
    ),
  );
  pandanusLeafPicture.wrapS = RepeatWrapping;
  pandanusLeafPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  const pandanusLeaves = stirredByTheWind(
    bearingFruitOnSome(
      skyOnItsLeaves(
        neverBlackInShade(
          lightLeavesFromBothSides(
            new MeshLambertMaterial({
              map: pandanusLeafPicture,
              side: DoubleSide,
              vertexColors: true,
            }),
            'pandanus leaves',
            plantsConfig.pandanus.through,
          ),
          plantsConfig.leastLightOnALeaf.pale,
        ),
        plantsConfig.skyOnALeaf.inTheOpen,
      ),
      plantsConfig.pandanus.bearFruit,
    ),
    dependencies.uniforms,
    'leaves on their twigs',
  );
  const { look: cordia, asLeaves: cordiaSpray } = rosetteLook({
    name: 'cordia leaves',
    leaf: photographs.cordiaLeaf,
    tone: plantsConfig.tones.cordiaLeaf,
    createShape: createCordiaSpray,
    atMost: rosettes.atMostOfATree,
    through: rosettes.through,
    opens: plantsConfig.closeUpOpensOnATree,
    // (a dense crown, looked up into from under it)
    lightInItsShade: plantsConfig.lightInARoofsShade,
  });
  // (its roof is far overhead: none of its sprays is drawn leaf by leaf. It is looked at from
  // underneath, where its leaves glow with the light that comes through the ones above.)
  const { look: pisonia } = rosetteLook({
    name: 'pisonia leaves',
    leaf: photographs.pisoniaLeaf,
    tone: plantsConfig.tones.pisoniaLeaf,
    createShape: createPisoniaSpray,
    atMost: 0,
    through: rosettes.through,
    lightInItsShade: plantsConfig.lightInARoofsShade,
  });
  const creeper = leafyLook(
    leafAtlasWith(models.leafAtlas, photographs.beachCreeper, plantsConfig.tones.beachCreeper, {
      blueOfGreen: plantsConfig.blueOfGreen.beachCreeper,
    }),
  );
  const pea = leafyLook(
    leafAtlasWith(models.leafAtlas, photographs.beachPea, plantsConfig.tones.beachPea),
  );
  const palmBark = new MeshLambertMaterial({
    map: dependencies.palmBarkPicture,
    vertexColors: true,
  });
  // (a stump has the band of root stubs at its foot that a standing palm has: root-stubs.ts)
  const { rootStubs } = palmsConfig.bark;
  const stumpsRoots = new Texture(photographs.coconutRoots);
  stumpsRoots.wrapS = RepeatWrapping;
  stumpsRoots.wrapT = RepeatWrapping;
  stumpsRoots.needsUpdate = true;
  const stumpsBark = wearingRootStubs(
    new MeshLambertMaterial({ map: dependencies.palmBarkPicture, vertexColors: true }),
    { ...rootStubs, picture: stumpsRoots, groundAt: FOOT_IN_THE_GROUND },
    meanBrightness(dependencies.palmBarkPicture.image as HTMLCanvasElement),
  );
  const sunflower = leafyLook(
    leafAtlasWith(models.leafAtlas, photographs.beachSunflower, plantsConfig.tones.beachSunflower, {
      blueOfGreen: plantsConfig.blueOfGreen.beachSunflower,
    }),
  );
  // A fallen nut's husk: bare fibres from a photograph, laid round the nut and running on into
  // themselves there (things-on-the-ground.ts). (It wore the palms' bark, and was "a cracked
  // stone egg".)
  // A fallen leaf: Pisonia's leaf from its photograph, toned to a dead leaf's tan, lit from both
  // sides, and grown in as the eye comes near (they are drawn only round the eye).
  const fallenLeafPicture = new CanvasTexture(
    tonedPicture(
      photographs.pisoniaLeaf,
      photographs.pisoniaLeaf.naturalWidth,
      photographs.pisoniaLeaf.naturalHeight,
      plantsConfig.tones.fallenLeaf,
    ),
  );
  fallenLeafPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  const fallenLeaves = growingAsTheEyeNears(
    lightLeavesFromBothSides(
      new MeshLambertMaterial({ map: fallenLeafPicture, side: DoubleSide, vertexColors: true }),
      'fallen leaves',
    ),
    dependencies.uniforms,
    [kinds.fallenLeaf.shownWithin - 3, kinds.fallenLeaf.shownWithin],
    'fallen leaves',
  );
  // (its fibres' lights and darks softened: a whole nut wears a skin, through which they show,
  // and as stark as the photograph's bare fibre they were "combed hair")
  const huskPicture = new CanvasTexture(
    softenedPicture(
      tonedPicture(
        photographs.coconutHusk,
        photographs.coconutHusk.naturalWidth,
        photographs.coconutHusk.naturalHeight,
        plantsConfig.tones.coconutHusk,
      ),
      plantsConfig.fallenFromPalms.husksFibresSoftened,
    ),
  );
  huskPicture.wrapS = RepeatWrapping;
  huskPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  const husk = new MeshLambertMaterial({ map: huskPicture, vertexColors: true });
  // Wood the sea and the sun have bleached: a photograph of a branch's grain and long cracks,
  // laid round a limb and along it. (In a tree's bark, silvered, a limb was "a smooth pipe" to
  // every critic who saw one.)
  const weatheredWoodPicture = new CanvasTexture(
    tonedPicture(
      photographs.driftwood,
      photographs.driftwood.naturalWidth,
      photographs.driftwood.naturalHeight,
      plantsConfig.tones.driftwood,
    ),
  );
  weatheredWoodPicture.wrapS = RepeatWrapping;
  weatheredWoodPicture.wrapT = RepeatWrapping;
  weatheredWoodPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  // A dead bush wears that grain and its twigs' sprays from one picture (dead-wood-picture.ts).
  const deadWoodPicture = paintDeadWood(
    weatheredWoodPicture.image as HTMLCanvasElement,
    dependencies.maxAnisotropy,
  );
  const deadWood = {
    material: lightLeavesFromBothSides(
      smoothEdged(
        new MeshLambertMaterial({
          map: deadWoodPicture,
          alphaTest: DEAD_WOOD_CUTOFF,
          side: DoubleSide,
          vertexColors: true,
        }),
        EDGE_OF.aLeaflet,
      ),
      'dead wood and its twigs',
    ),
    shadowMaterial: new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: deadWoodPicture,
      alphaTest: DEAD_WOOD_CUTOFF,
    }),
  };
  // A piece of driftwood is a scan, and wears the scan's own picture, every part of it its own
  // patch: under bare wood's grain, which runs on however near the eye is.
  function scannedWood(picture: HTMLImageElement, name: string): MeshLambertMaterial {
    const toned = new CanvasTexture(
      tonedPicture(
        picture,
        picture.naturalWidth,
        picture.naturalHeight,
        plantsConfig.tones.driftwood,
      ),
    );
    toned.anisotropy = Math.min(4, dependencies.maxAnisotropy);
    return grainedAlongItsLength(
      new MeshLambertMaterial({ map: toned, vertexColors: true }),
      weatheredWoodPicture,
      plantsConfig.driftwoodsGrain,
      name,
    );
  }
  const driftwoodLimb = scannedWood(photographs.driftwoodLimb, 'the limb of driftwood');
  const driftwoodLog = scannedWood(photographs.driftwoodLog, 'the log of driftwood');
  const driftwoodSticks = scannedWood(photographs.driftwoodSticks, 'the sticks of driftwood');
  /** What a plant built of its own cut-out photograph is drawn with, and its shadow. */
  function cutOutLook(
    cutOut: HTMLCanvasElement,
    name: string,
    leastLight: number,
    stirs: Stirs = 'a low plant',
  ): Pick<PlantPart, 'material' | 'shadowMaterial'> {
    const picture = new CanvasTexture(cutOut);
    picture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
    keepCoverageFarOff(picture, LEAF_CUTOFF, true);
    return {
      material: stirredByTheWind(
        skyOnItsLeaves(
          neverBlackInShade(
            lightLeavesFromBothSides(
              smoothEdged(
                new MeshLambertMaterial({
                  map: picture,
                  alphaTest: LEAF_CUTOFF,
                  side: DoubleSide,
                  vertexColors: true,
                }),
                EDGE_OF.aLeaflet,
              ),
              name,
            ),
            leastLight,
          ),
          plantsConfig.skyOnALeaf.inTheOpen,
        ),
        dependencies.uniforms,
        stirs,
      ),
      shadowMaterial: new MeshDepthMaterial({
        depthPacking: RGBADepthPacking,
        map: picture,
        alphaTest: LEAF_CUTOFF,
      }),
    };
  }
  // The spider lily's own picture: a stretch of its leaf, and the white of its petals.
  const lily = cutOutLook(
    withItsPetals(
      withItsVeinsDeepened(
        softenedPicture(
          tonedPicture(
            photographs.crinum,
            photographs.crinum.naturalWidth,
            photographs.crinum.naturalHeight,
            plantsConfig.tones.crinum,
            plantsConfig.blueOfGreen.crinum,
          ),
          plantsConfig.softened.crinum.by,
          plantsConfig.softened.crinum.rows,
        ),
        plantsConfig.softened.crinum.veinsDeepened,
      ),
    ),
    'spider lily',
    plantsConfig.leastLightOnALeaf.pale,
  );
  const fern = cutOutLook(paintFernFronds(), 'atoll fern', plantsConfig.leastLightOnALeaf.fern);
  const arrowroot = cutOutLook(
    withItsStalk(
      tonedPicture(
        photographs.arrowrootLeaf,
        photographs.arrowrootLeaf.naturalWidth,
        photographs.arrowrootLeaf.naturalHeight,
        plantsConfig.tones.arrowrootLeaf,
      ),
    ),
    'arrowroot',
    plantsConfig.leastLightOnALeaf.fern,
  );
  const bayCedar = cutOutLook(
    paintBayCedarShoots(
      tonedPicture(
        photographs.bayCedar,
        photographs.bayCedar.naturalWidth,
        photographs.bayCedar.naturalHeight,
        plantsConfig.tones.bayCedar,
      ),
    ),
    'bay cedar',
    plantsConfig.leastLightOnALeaf.ofABush,
    'leaves on their twigs',
  );
  const seaPurslane = cutOutLook(
    withItsRunnerAndFlower(
      tonedPicture(
        photographs.seaPurslane,
        photographs.seaPurslane.naturalWidth,
        photographs.seaPurslane.naturalHeight,
        plantsConfig.tones.seaPurslane,
      ),
    ),
    'sea purslane',
    plantsConfig.leastLightOnALeaf.ofABush,
  );
  const noni = cutOutLook(
    withItsBark(
      tonedPicture(
        photographs.noni,
        photographs.noni.naturalWidth,
        photographs.noni.naturalHeight,
        plantsConfig.tones.noni,
      ),
    ),
    'noni',
    plantsConfig.leastLightOnALeaf.ofABush,
    'leaves on their twigs',
  );
  // A lump of coral on the beach is rock, finer in its pits and grain than the shore's boulders.
  const coralRock = createRockMaterial(plantsConfig.coralLumpSurface, dependencies.uniforms);
  // A frond on the ground is dead, and wears a dead frond's own picture.
  const deadFrond = paintDeadFrondPicture(dependencies.maxAnisotropy);
  const fallenFronds = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({ map: deadFrond, alphaTest: FROND_CUTOFF, side: DoubleSide }),
      EDGE_OF.aLeaflet,
    ),
    'fallen fronds',
  );
  // One lately fallen is green to yellow, its leaflets all but whole.
  const freshFronds = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({
        map: paintFreshFrondPicture(dependencies.maxAnisotropy),
        alphaTest: FROND_CUTOFF,
        side: DoubleSide,
        vertexColors: true,
      }),
      EDGE_OF.aLeaflet,
    ),
    'fronds lately fallen',
  );
  const isUnderAPalm = crownsOver(dependencies.palmCrowns);
  const isUnderAPalmsBunch = crownsOver(
    dependencies.palmCrowns.map((crown) => ({
      ...crown,
      reach: crown.reach * plantsConfig.fallenFromPalms.theBunchIsWithin,
    })),
  );
  /** Whether a spot lies under a tree's crown: asked first when the trees have been planted. */
  let underATree: ((x: number, z: number) => boolean) | null = null;
  /** The chance that a thing a palm drops lies at a spot: under a palm, or out in the open. */
  const fallenHere = (x: number, z: number, [inTheOpen, underAPalm]: Range) =>
    isUnderAPalm(x, z) ? underAPalm : inTheOpen;

  /** Most kinds thin out away from home, to four tenths; a few thin to nothing much at all. */
  // (thinner than at home and no bare spit: at two fifths a far shore showed the sky through itself)
  const fewerFarFromHome = (x: number, z: number) => 0.7 + 0.3 * landmarks.nearHome(x, z);
  // (and its scrub, which nobody cuts, is over a man's head: under the palms it is what closes
  // the shore to the eye, and at a hedge's height there was sky between every two trunks)
  const tallerFarFromHome = (x: number, z: number) => 1 + 0.5 * landmarks.farFromHome(x, z);
  const isOffGround = (height: number, [lowest, highest]: Range) =>
    height < lowest || height > highest;
  /** Whether ground of this height is where the last high tides left what they carried. */
  const isOnTheTidesLine = (height: number) => !isOffGround(height, worldConfig.tidesLine);

  // The belts, as so many metres behind the back of a beach (plants-config.ts, `belts`).
  const { belts } = plantsConfig;
  const { grove } = worldConfig.isletZones;
  const between = ([inTheLee, mostExposed]: Range, exposure: number) =>
    mix(inTheLee, mostExposed, exposure);
  /** How much of a belt from `front` to `back` a spot so far in lies in, 0 to 1, its edges soft over `edge`. */
  const inBelt = (metresIn: number, front: number, back: number, edge: number) =>
    smoothstep(front - edge, front + edge, metresIn) *
    (1 - smoothstep(back - edge, back + edge, metresIn));
  const hedgeBegins = ({ exposure }: Spot) => between(belts.hedgeBegins, exposure);
  const hedgeEnds = (spot: Spot) => hedgeBegins(spot) + between(belts.hedgeDeep, spot.exposure);
  /**
   * How far a spot lies beyond the leaves of the nearest shrub planted so far (m): under 0 among
   * them. The hedge's young are shrubs too, so that one may stand by another, a step further out.
   */
  const beyondTheNearestShrub = (x: number, z: number) => {
    let nearest = Infinity;
    for (const crown of crowns) {
      if (crown.kind !== 'shrub') continue;
      const beyond = lengthOfSides(crown.x - x, crown.z - z) - crown.reach / CROWN_SHARE_OF_REACH;
      if (beyond < nearest) nearest = beyond;
    }
    return nearest;
  };
  /** Pandanus stands in groves of a few trees: where this broad pattern runs high. */
  const inPandanusGrove = (x: number, z: number) =>
    Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.07)) * Math.sin(z * 0.13 + 0.5) > 0.3;

  // (they are planted in PLANTED_IN_ORDER, each from its own stream of random numbers)
  const plantKinds: PlantKind[] = [
    {
      // The hedge behind the ocean beach. Where the sea beats hardest its salt cuts the scrub
      // into one ramp, knee high at the front and over a man's head at the back; in the lee it
      // stands up from its front edge. Behind the lagoon's beach it is a fringe a few shrubs
      // deep, and a few stand anywhere inland.
      name: 'beachShrub',
      config: kinds.beachShrub,
      crownKind: 'shrub',
      parts: [
        {
          model: models.beachShrub,
          ...naupaka,
          sprigAsLeaves: naupakaRosette,
          larger: {
            model: models.beachShrubTall,
            fromSize: plantsConfig.tallHedgeFromSize,
            grown: TALL_HEDGE_GROWN,
          },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.beachShrub.ground)) return 0;
        const front = hedgeBegins(spot);
        const back = hedgeEnds(spot);
        const inHedge = inBelt(spot.behindOcean, front, back, 1.5);
        const inFringe = inBelt(spot.behindLagoon, 0.5, belts.lagoonFringe, 1) * (1 - inHedge);
        // (here and there one behind the belts, and none out on the open sand before them, where
        // each stood alone, "dotted... cut off from the hedge")
        const isBehindTheBelts = spot.behindOcean > front && spot.behindLagoon > 0.5;
        const byItself = isBehindTheBelts ? 0.04 * (1 - spot.grove) : 0;
        const chance = Math.max(0.9 * inHedge, 0.55 * inFringe, byItself);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        if (inFringe > inHedge) return (0.9 + random() * 0.8) * tallerFarFromHome(spot.x, spot.z);
        const upTheRamp = smoothstep(front, back, spot.behindOcean);
        const atTheFront = 0.75 + 0.6 * (1 - spot.exposure);
        return mix(atTheFront, 1.9 + 0.5 * spot.exposure, upTheRamp) * (0.85 + random() * 0.3);
      },
      chooseColour(colour) {
        const brightness = 0.92 + random() * 0.3;
        colour.setRGB(
          brightness * (0.9 + random() * 0.16),
          brightness,
          brightness * (0.85 + random() * 0.2),
        );
      },
    },
    {
      // The hedge's young, at the edges of its bushes on the side of the open beach, and the
      // lagoon fringe's: a hedge spreads by them, and its edge thins out through them. (Without
      // them it ended "abruptly... a hard leafy skirt" on bare sand, "potted bushes on swept
      // sand". Kept to the bushes' feet, none a step out on the open sand, and all of one even
      // green, they lost five blind pairs of five with their light: leafy-plants.ts.)
      name: 'youngBeachShrub',
      config: kinds.youngBeachShrub,
      crownKind: 'shrub',
      parts: [
        {
          model: models.beachShrubYoung,
          ...naupakaInTheOpen,
          sprigAsLeaves: { ...naupakaRosette, atMost: rosettes.atMostOfTheYoung },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.youngBeachShrub.ground)) return 0;
        // (they stand lower on the beach than anything else that grows: none where the sea may
        // reach, or its square would be drawn again into the picture of what is under the sea)
        if (spot.height - SUNK_AT_MOST <= dependencies.seaReach.clearAbove(spot.x, spot.z))
          return 0;
        const { thickest, goneBy, behind, patchAbove, shareOutsideAPatch, atMostAChanceOf } =
          plantsConfig.youngHedge;
        const atTheHedgesFront = spot.behindOcean < hedgeBegins(spot) + behind;
        const atTheFringesFront = spot.behindLagoon < behind;
        if (!atTheHedgesFront && !atTheFringesFront) return 0;
        const beyond = beyondTheNearestShrub(spot.x, spot.z);
        const atAShrubsEdge =
          smoothstep(thickest[0] - 0.3, thickest[0], beyond) *
          (1 - smoothstep(thickest[1], goneBy, beyond));
        const inAPatch = soilPatches(spot.x * 1.6 + 57, spot.z * 1.6 - 23) > patchAbove;
        const chance = atMostAChanceOf * atAShrubsEdge * (inAPatch ? 1 : shareOutsideAPatch);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        // (its rosettes are the size they are: one is larger by having a few more of them)
        return 0.85 + random() * 0.4;
      },
      chooseColour(colour) {
        const brightness = 0.95 + random() * 0.3;
        colour.setRGB(
          brightness * (0.9 + random() * 0.16),
          brightness,
          brightness * (0.85 + random() * 0.2),
        );
      },
    },
    {
      // Small spreading trees at the edge of the woodland and round home, in the islet's middle.
      name: 'broadleafTree',
      config: kinds.broadleafTree,
      crownKind: 'tree',
      parts: [
        // (its larger trees are old ones, of another shape)
        {
          model: models.broadleafTree,
          ...cordia,
          sprigAsLeaves: cordiaSpray,
          tint: plantsConfig.cordiaLeavesTint,
          larger: {
            model: models.broadleafTreeOld,
            fromSize: plantsConfig.broadleafTreeIsOldFromSize,
            grown: 1,
          },
        },
        {
          isWood: true,
          model: models.broadleafTreeWood,
          material: cordiaBark,
          larger: {
            model: models.broadleafTreeOldWood,
            fromSize: plantsConfig.broadleafTreeIsOldFromSize,
            grown: 1,
          },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.broadleafTree.ground)) return 0;
        if (spot.grove > 0.2) return 0;
        // In a gap between two stands of palms they close the shore to the eye, from the hedge's
        // back in, their crowns out over it: what is seen of a real islet from its beach or
        // from the sea is a wall of leaves with the palms standing out of the top of it.
        const back = hedgeEnds(spot);
        const inAGap = 1 - isletZones.palmStand(spot.x, spot.z);
        const atTheFront = smoothstep(back - 8, back - 5, spot.behindOcean);
        const clearOfTheLagoon = smoothstep(3, 5, spot.behindLagoon);
        if (random() < 0.85 * inAGap * atTheFront * clearOfTheLagoon) {
          const upTheRamp = smoothstep(back - 6, back + 6, spot.behindOcean);
          return mix(1.0, 1.45, upTheRamp) * (0.85 + random() * 0.35);
        }
        const isInTheMiddle = spot.behindOcean > back + 3 && spot.behindLagoon > 5;
        if (!isInTheMiddle) return 0;
        // (they are home's own shade, thick within a walk of the clearing; and they stand among
        // the palms all round, or a shore of those alone is trunks with the sky between them)
        const nearHome = landmarks.nearHome(spot.x, spot.z);
        const farFromHome = landmarks.farFromHome(spot.x, spot.z);
        const chance = spot.isInAGroup ? 0.8 : Math.max(0.17 * nearHome ** 3, 0.1 * farFromHome);
        if (random() > chance) return 0;
        return 0.9 + random() * 0.8;
      },
      chooseColour(colour) {
        const brightness = 0.74 + random() * 0.22;
        colour.setRGB(brightness * 0.88, brightness, brightness * 0.84);
      },
    },
    {
      // Looser scrub behind the hedge, among the small trees, and in the lagoon's fringe.
      name: 'scrubBush',
      config: kinds.scrubBush,
      crownKind: 'shrub',
      parts: [{ model: models.scrubBush, ...naupaka, sprigAsLeaves: naupakaRosette }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.scrubBush.ground)) return 0;
        const back = hedgeEnds(spot);
        const behindTheHedge = inBelt(spot.behindOcean, back - 3, back + 10, 3);
        const inFringe = inBelt(spot.behindLagoon, 2, belts.lagoonFringe + 3, 2);
        const farFromHome = landmarks.farFromHome(spot.x, spot.z);
        const chance =
          (0.3 + 0.3 * farFromHome) * Math.max(behindTheHedge, inFringe) * (1 - spot.grove);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return (0.8 + random() * 1.0) * (1 + 0.85 * farFromHome);
      },
      chooseColour(colour) {
        const brightness = 0.62 + random() * 0.22;
        colour.setRGB(brightness * 0.86, brightness, brightness * 0.82);
      },
    },
    {
      // Pandanus, in groves of a few trees: among the small trees behind the hedge, and at the
      // lagoon's edge.
      name: 'screwPine',
      config: kinds.screwPine,
      crownKind: 'tree',
      parts: [
        // (its larger trees are old ones, of another shape: a grove is not one tree over and over)
        {
          model: models.screwPineLeaves,
          material: pandanusLeaves,
          larger: {
            model: models.screwPineOldLeaves,
            fromSize: plantsConfig.pandanus.isOldFromSize,
            grown: 1,
          },
        },
        {
          model: models.screwPineStems,
          isWood: true,
          material: pandanusBark,
          larger: {
            model: models.screwPineOldStems,
            fromSize: plantsConfig.pandanus.isOldFromSize,
            grown: 1,
          },
        },
        {
          // (its roots wear its stem's bark: in a root's own, cut from a photograph of one, three
          // critics saw timber planks with nail holes)
          model: models.screwPineRoots,
          isWood: true,
          material: pandanusBark,
          larger: {
            model: models.screwPineOldRoots,
            fromSize: plantsConfig.pandanus.isOldFromSize,
            grown: 1,
          },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.screwPine.ground)) return 0;
        const amongSmallTrees = inBelt(
          spot.behindOcean,
          hedgeEnds(spot) - 4,
          between(belts.smallTreesEnd, spot.exposure) + 2,
          3,
        );
        const atTheLagoon = inBelt(spot.behindLagoon, 1, belts.lagoonFringe + 4, 2);
        const where = Math.max(amongSmallTrees, atTheLagoon) * (1 - spot.grove);
        const chance = spot.isInAGroup || inPandanusGrove(spot.x, spot.z) ? 0.6 : 0.04;
        if (random() > chance * where * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.7 + random() * 0.7;
      },
      chooseColour(colour) {
        const brightness = 0.9 + random() * 0.3;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    {
      name: 'rosette',
      config: kinds.rosette,
      // The spider lily, which islanders planted; a grown one is in flower.
      parts: [
        {
          model: models.rosette,
          ...lily,
          larger: {
            model: models.rosetteInFlower,
            fromSize: plantsConfig.lilyFlowersFromSize,
            grown: 1,
          },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.rosette.ground)) return 0;
        if (spot.behindOcean < hedgeBegins(spot) + 4 || spot.grove > 0.5) return 0;
        if (random() > 0.9 * landmarks.nearHome(spot.x, spot.z) ** 2) return 0;
        // (an old one, waist to chest high, and round it the young it has thrown up, of every
        // size: all of an age and a stride apart they were "a planted border")
        return spot.isInAGroup ? 0.42 + random() * 0.66 : 0.98 + random() * 0.32;
      },
      chooseColour(colour) {
        const brightness = 0.82 + random() * 0.26;
        const yellowing = random();
        colour.setRGB(
          brightness * (1 + 0.14 * yellowing * yellowing),
          brightness,
          brightness * (1 - 0.25 * yellowing),
        );
      },
    },
    {
      // The fern: in the shade inland, under the palms and at the trees' feet and thickest at
      // the grove's edge, a few clumps together and then none for a way.
      name: 'fern',
      config: kinds.fern,
      parts: [{ model: models.fern, ...fern }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.fern.ground)) return 0;
        if (spot.behindOcean < hedgeEnds(spot) + 3 || spot.behindLagoon < 4) return 0;
        const inShade = isUnderAPalm(spot.x, spot.z) ? 0.5 : 0.12;
        const atTheGrove = spot.grove > 0.15 && spot.grove < 0.85 ? 0.8 : spot.grove * 0.3;
        // (where one has taken it creeps on, out to the edge of the shade)
        const creepsOn = spot.isInAGroup ? 2 : 1;
        if (random() > Math.max(inShade, atTheGrove) * creepsOn) return 0;
        return 0.6 + random() * 0.7;
      },
      chooseColour(colour) {
        const brightness = 0.85 + random() * 0.3;
        const yellowing = random() ** 2;
        colour.setRGB(
          brightness * (1 + 0.25 * yellowing),
          brightness,
          brightness * (1 - 0.2 * yellowing),
        );
      },
    },
    {
      // Where a nut fell and was left: under the palms, and a few on the open sand.
      name: 'sproutedNut',
      config: kinds.sproutedNut,
      parts: [
        { model: models.coconutSprout, ...lily },
        // (the nut: weathered grey, as one that has lain long enough to sprout is)
        { model: models.sproutedNut, material: husk, tint: [0.98, 1.01, 1.1] },
      ],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.sproutedNut.ground)) return 0;
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.sprouts);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.7 + random() * 0.65;
      },
      chooseColour(colour) {
        const brightness = 0.82 + random() * 0.24;
        colour.setRGB(brightness, brightness, brightness * 0.96);
      },
    },
    {
      name: 'fallenFrond',
      config: kinds.fallenFrond,
      parts: [{ model: models.fallenFrond, material: fallenFronds }],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.fallenFrond.ground)) return 0;
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.fronds);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.7 + random() * 0.5;
      },
      // Brown when it has lately dried, silver-grey the longer it has lain. (Its picture is dark: as
      // it is, a frond on the sand was a black comb.)
      chooseColour(colour) {
        const shade = random();
        const age = random();
        const brightness = 0.94 + 0.28 * shade + 0.56 * age;
        colour.setRGB(
          brightness * (1.04 - 0.12 * age),
          brightness * (0.97 - 0.01 * age),
          brightness * (0.9 + 0.12 * age),
        );
      },
    },
    {
      // A frond lately fallen: where the dry ones lie, one to a dozen of them.
      name: 'freshFrond',
      config: kinds.freshFrond,
      parts: [{ model: models.freshFrond, material: freshFronds }],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.freshFrond.ground)) return 0;
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.fronds);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.75 + random() * 0.45;
      },
      // Green as a gust tore it off, for one in five; yellowing as the palm let it go; and
      // turning to tan, as most are a week on. Its picture is a yellow-green to a dull yellow, and
      // this turns it. Two blind rounds, 8 December 2026, each five pairs of five. All green or
      // clear yellow, and lighter, they were "lime-bright... lit from within" to a critic shown
      // them beside photographs, in none of which a green frond lay: so turned to russet, taken
      // over the green ("a frond that has turned and is drying") but "a pure orange-red that no
      // photograph shows... dark green beside rust". Then a yellower picture turned to tan,
      // taken over the russet: "yellow-olive leaflets and golden midrib... near the turning
      // fronds" of a palm's crown.
      chooseColour(colour) {
        const turned = random();
        const yellowed = smoothstep(0.2, 0.5, turned);
        const tan = smoothstep(0.5, 0.9, turned);
        const brightness = 0.85 + random() * 0.25;
        colour.setRGB(
          brightness * (0.74 + 0.38 * yellowed + 0.08 * tan),
          brightness * (0.96 + 0.04 * yellowed - 0.1 * tan),
          brightness * (0.78 + 0.02 * yellowed + 0.12 * tan),
        );
      },
    },
    {
      // The creepers: a mat of them out over the back of the ocean beach, further out and wider
      // the harder the sea beats; a thread of them behind the lagoon's; a few under the scrub.
      name: 'vineMat',
      config: kinds.vineMat,
      parts: [{ model: models.vineMat, ...creeper }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.vineMat.ground)) return 0;
        const onto = between(belts.creepersOntoBeach, spot.exposure);
        const onTheOceanBeach = inBelt(spot.behindOcean, -onto, hedgeBegins(spot) + 1.5, 1);
        const onTheLagoonBeach = inBelt(spot.behindLagoon, -0.5, 1.5, 0.7);
        const chance = Math.max(0.75 * onTheOceanBeach, 0.35 * onTheLagoonBeach, 0.02);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        // (a mat is larger by having longer runners, in truth; its leaves are the size they are,
        // so ours are not made much larger or smaller)
        return 0.85 + random() * 0.45;
      },
      chooseColour(colour) {
        const brightness = 0.95 + random() * 0.3;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    {
      // The beach pea: in the sun behind the hedge's back and among the small trees there, and a
      // little at the lagoon's fringe; none under the tall trees.
      name: 'peaMat',
      config: kinds.peaMat,
      parts: [{ model: models.peaMat, ...pea }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.peaMat.ground)) return 0;
        const back = hedgeEnds(spot);
        const behindTheHedge = inBelt(spot.behindOcean, back - 3, back + 9, 2);
        const atTheLagoon = inBelt(spot.behindLagoon, 1, 5, 1);
        const chance = Math.max(0.55 * behindTheHedge, 0.2 * atTheLagoon) * (1 - spot.grove);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.8 + random() * 0.5;
      },
      chooseColour(colour) {
        const brightness = 0.9 + random() * 0.25;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    {
      // Fallen leaves: under the trees' crowns and a little way out, thick where the crowns
      // stand thick; none under the palms alone, whose litter is fronds.
      name: 'fallenLeaf',
      config: kinds.fallenLeaf,
      parts: [{ model: models.fallenLeaf, material: fallenLeaves }],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.fallenLeaf.ground)) return 0;
        if (landmarks.pathDistance(x, z) < 0.9) return 0;
        underATree ??= crownsOver(crowns.filter(({ kind }) => kind === 'tree'));
        if (random() > (underATree(x, z) ? 0.9 : 0.03)) return 0;
        // (a leaf of the grove's trees is a hand and a half long; most are smaller)
        return 0.1 + random() * 0.12;
      },
      // (tan, brown and grey-brown, and one in twelve lately fallen and an ochre yellow: brighter,
      // its red was past what a screen shows and its veins with it, "flat lemon")
      // And lately fallen: a few still green, a little yellowed already ("would expect to see
      // some fallen fresher/green leaves"). (One in fourteen, and lighter, they were "sprinkled
      // evenly... like confetti", bright in deep shade: the yellow ones are "nearer the
      // photographs' new fall than the green".)
      chooseColour(colour) {
        const brightness = 0.7 + random() * 0.5;
        const fell = random();
        const { leavesStillGreen, leavesGoneYellow } = plantsConfig.fallenFromPalms;
        if (fell < leavesGoneYellow) {
          const yellow = 0.74 + random() * 0.24;
          colour.setRGB(yellow * 1.04, yellow * 0.95, yellow * 0.56);
          return;
        }
        if (fell < leavesGoneYellow + leavesStillGreen) {
          const [red, green, blue] = plantsConfig.tones.fallenLeafStillGreen;
          const lightness = 0.68 + random() * 0.22;
          const yellowing = random() * 0.5;
          colour.setRGB(
            lightness * red * (1 + 0.3 * yellowing),
            lightness * green * (1 + 0.12 * yellowing),
            lightness * blue * (1 - 0.35 * yellowing),
          );
          return;
        }
        const greyed = random();
        colour.setRGB(
          brightness,
          brightness * (0.86 + 0.1 * greyed),
          brightness * (0.66 + 0.3 * greyed),
        );
      },
    },
    {
      // Dead bushes: where the salt cuts the hedge's front, the more the harder the sea beats;
      // a few behind the hedge among the scrub, and at the lagoon's fringe.
      name: 'deadBush',
      config: kinds.deadBush,
      parts: [{ model: models.deadBush, ...deadWood }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.deadBush.ground)) return 0;
        const front = hedgeBegins(spot);
        const back = hedgeEnds(spot);
        const atTheHedgesFront = inBelt(spot.behindOcean, front, front + 3, 0.6);
        const behindTheHedge = inBelt(spot.behindOcean, back - 2, back + 8, 2) * (1 - spot.grove);
        const inFringe = inBelt(spot.behindLagoon, 1, belts.lagoonFringe, 1);
        const chance = Math.max(
          (0.1 + 0.3 * spot.exposure) * atTheHedgesFront,
          0.06 * behindTheHedge,
          0.05 * inFringe,
        );
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.55 + random() * 0.7;
      },
      // (grey: as pale as the driftwood, a hedge's front was "a row of antlers")
      chooseColour(colour) {
        const brightness = 0.62 + random() * 0.26;
        const buff = random() * random();
        // (its wood's picture is a silver already)
        colour.setRGB(
          brightness * (1.0 + 0.03 * buff),
          brightness * 0.99,
          brightness * (0.99 - 0.05 * buff),
        );
      },
    },
    // Driftwood: thrown up along the top of the ocean beach, where the creepers begin and the
    // hedge's front stops it; less of it behind the lagoon's beach, which no storm beats on.
    ...(
      [
        ['driftwood', models.driftwood, driftwoodLimb, false],
        ['driftwoodLog', models.driftwoodLog, driftwoodLog, false],
        ['driftwoodStickBroken', models.driftwoodStickBroken, driftwoodSticks, true],
        ['driftwoodStickCrooked', models.driftwoodStickCrooked, driftwoodSticks, true],
        ['driftwoodStickForked', models.driftwoodStickForked, driftwoodSticks, true],
      ] as const
    ).map(([name, model, material, isAStick]): PlantKind => ({
      name,
      config: kinds[name],
      parts: [{ model, material }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds[name].ground)) return 0;
        const front = hedgeBegins(spot);
        const atTheBeachTop = inBelt(spot.behindOcean, front - 5, front + 1, 1);
        const behindTheLagoonBeach = inBelt(spot.behindLagoon, -1.5, 1, 0.7);
        // (the storms' line is the hedge's front; sticks lie on the last high tide's too)
        const onTheTidesLine = isAStick && isOnTheTidesLine(spot.height) ? 0.35 : 0;
        const chance = Math.max(0.8 * atTheBeachTop, 0.2 * behindTheLagoonBeach, onTheTidesLine);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        // (the sea throws up twigs and whole limbs alike: a limb or a log is anything from half
        // its model's size to half as large again, most of them small; a stick is a stick, and
        // has a shape of its own)
        return isAStick ? 0.8 + random() * 0.5 : 0.5 + random() * random() * 1.0;
      },
      // (silver-grey, where the bark it wears is a warm buff; some keep a little of that)
      chooseColour(colour) {
        const brightness = 0.78 + random() * 0.26;
        const buff = random() * random();
        // (its picture is a silver already: some limbs a little buff)
        colour.setRGB(
          brightness * (1.0 + 0.03 * buff),
          brightness * 0.99,
          brightness * (0.99 - 0.05 * buff),
        );
      },
    })),
    {
      // Scattered over the beach, thickest along the drift line and at the back where storms throw it.
      name: 'coralLump',
      config: kinds.coralLump,
      parts: [{ model: models.coralLump, material: coralRock }],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.coralLump.ground)) return 0;
        const isWhereItGathers = height > 1.45 || isOnTheTidesLine(height);
        if (random() > (isWhereItGathers ? 0.8 : 0.05) * landmarks.nearHome(x, z)) return 0;
        return 0.04 + random() * random() * 0.16;
      },
      chooseColour(colour) {
        const brightness = 0.62 + random() * 0.3;
        const warmth = random();
        colour.setRGB(
          brightness,
          brightness * (0.97 - 0.07 * warmth),
          brightness * (0.92 - 0.17 * warmth),
        );
      },
    },
    {
      name: 'coconut',
      config: kinds.coconut,
      parts: [
        {
          model: models.coconut,
          material: husk,
          larger: { model: models.emptyHusk, ...plantsConfig.emptyHusks },
        },
      ],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.coconut.ground)) return 0;
        // (rather more of them under the bunch they fell from than under the crown's edge: a nut
        // bounces and rolls a step or two from where it lands)
        // (and the tide brings some, from this shore and from others)
        const chance = isUnderAPalmsBunch(x, z)
          ? plantsConfig.fallenFromPalms.nutsUnderTheBunch
          : isOnTheTidesLine(height)
            ? plantsConfig.fallenFromPalms.nutsOnTheTidesLine
            : fallenHere(x, z, plantsConfig.fallenFromPalms.nuts);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.105 + random() * 0.065;
      },
      // A nut lately fallen is brown; one that has lain is a weathered grey to a pinkish tan, as
      // most are, and pale. (Its husk's picture is a dark tan: these are what that is multiplied
      // by. Darker, and all of a size, they were "identical glossy dark-brown eggs".)
      chooseColour(colour) {
        const weathered = random() < plantsConfig.fallenFromPalms.shareOfNutsWeathered ? 1 : 0;
        const brightness =
          (weathered === 1 ? 0.98 : 0.6) + random() * (weathered === 1 ? 0.32 : 0.26);
        const redness = random();
        colour.setRGB(
          // (a nut lately fallen is a dark orange-brown: redder, it was "a red-orange ball", and as
          // light as a weathered one, a flower pot's clay)
          brightness * (weathered === 1 ? 1.0 + 0.05 * redness : 1.0 + 0.06 * redness),
          brightness * (weathered === 1 ? 1 : 0.86 - 0.06 * redness),
          brightness * (weathered === 1 ? 1.0 - 0.05 * redness : 0.7),
        );
      },
    },
    {
      name: 'stump',
      config: kinds.stump,
      parts: [
        {
          model: models.stump,
          material: stumpsBark,
          larger: { model: models.stumpTall, ...plantsConfig.tallStumps },
        },
      ],
      // (a palm's stump stands where palms stand: among the grove's own trunks, three in one
      // view, they were "brown block-like stumps" against the trees' feet)
      sizeAt({ x, z, height, grove: inTheGrove }) {
        if (isOffGround(height, kinds.stump.ground) || inTheGrove > 0.2) return 0;
        const chance = isUnderAPalm(x, z) ? 0.2 : 0.04;
        if (random() > chance * landmarks.nearHome(x, z)) return 0;
        return 0.8 + random() * 0.6;
      },
      chooseColour(colour) {
        const brightness = 0.8 + random() * 0.3;
        colour.setRGB(brightness, brightness * 0.94, brightness * 0.86);
      },
    },
    {
      // Where a palm has fallen: among the palms, a few in the open.
      name: 'fallenTrunk',
      config: kinds.fallenTrunk,
      parts: [{ model: models.fallenTrunk, material: palmBark }],
      sizeAt({ x, z, height }) {
        if (isOffGround(height, kinds.fallenTrunk.ground)) return 0;
        const chance = fallenHere(x, z, plantsConfig.fallenFromPalms.trunks);
        if (random() > chance * fewerFarFromHome(x, z)) return 0;
        return 0.8 + random() * 0.5;
      },
      // (weathered: greyer and paler than a standing trunk's)
      chooseColour(colour) {
        const brightness = 0.95 + random() * 0.35;
        colour.setRGB(brightness, brightness * 0.98, brightness * 0.95);
      },
    },
    {
      // The small trees of the beach top: a belt of them behind the hedge and up through its
      // back, smaller towards the salt; and low round bushes of the same out among the creepers.
      // It is the tree of the atoll's narrow arms, so it thins less away from home than the rest.
      name: 'treeHeliotrope',
      config: kinds.treeHeliotrope,
      crownKind: 'tree',
      parts: [
        {
          model: models.treeHeliotrope,
          ...heliotrope,
          sprigAsLeaves: heliotropeRosette,
          tint: plantsConfig.heliotropeLeavesTint,
        },
        { model: models.treeHeliotropeWood, material: heliotropeBark, isWood: true },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.treeHeliotrope.ground)) return 0;
        const front = hedgeBegins(spot);
        const back = hedgeEnds(spot);
        const inTheBelt =
          inBelt(spot.behindOcean, front + 3, between(belts.smallTreesEnd, spot.exposure), 3) *
          smoothstep(1, 4, spot.behindLagoon) *
          (1 - spot.grove);
        const amongCreepers = inBelt(spot.behindOcean, -2, front + 2, 1.5);
        const chance = Math.max(inTheBelt, 0.1 * amongCreepers);
        if (random() > chance) return 0;
        if (amongCreepers > inTheBelt) return 0.2 + random() * 0.16;
        const grown = smoothstep(front + 3, back + 4, spot.behindOcean);
        return mix(0.6, 1.15, grown) * (0.85 + random() * 0.3);
      },
      chooseColour(colour) {
        const brightness = 0.82 + random() * 0.2;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    {
      // The grove: its trees stand crown to crown, the smaller at its edge.
      name: 'groveTree',
      config: kinds.groveTree,
      crownKind: 'tree',
      triedBetween: [
        (grove.fromDirection - GROVE_TRIED_BEYOND) * DEGREE,
        (grove.toDirection + GROVE_TRIED_BEYOND) * DEGREE,
      ],
      parts: [
        // (its larger trees are old ones, of another shape: so that no tree stands beside its twin)
        {
          model: models.groveTree,
          ...pisonia,
          larger: {
            model: models.groveTreeOld,
            fromSize: plantsConfig.groveTreeIsOldFromSize,
            grown: 1,
          },
        },
        {
          isWood: true,
          model: models.groveTreeWood,
          material: pisoniaBark,
          larger: {
            model: models.groveTreeOldWood,
            fromSize: plantsConfig.groveTreeIsOldFromSize,
            grown: 1,
          },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.groveTree.ground) || spot.grove < 0.5) return 0;
        // (of nearly one height, so that their roofs meet: from 0.63 to 1.18 of it, a small
        // tree's roof stood metres under its neighbour's with sky between)
        return mix(0.86, 1.0, smoothstep(0.5, 1, spot.grove)) * (0.92 + random() * 0.2);
      },
      chooseColour(colour) {
        const brightness = 0.84 + random() * 0.2;
        colour.setRGB(brightness, brightness, brightness);
      },
    },
    {
      // Beach sunflower scrambles in the light at the wood's edge: along the back of the hedge
      // and a little way in among the small trees, and at the lagoon's fringe; none under the grove.
      name: 'beachSunflower',
      config: kinds.beachSunflower,
      crownKind: 'shrub',
      parts: [{ model: models.beachSunflower, ...sunflower }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.beachSunflower.ground) || spot.grove > 0.3) return 0;
        const back = hedgeEnds(spot);
        const behindTheHedge = inBelt(spot.behindOcean, back - 2, back + 7, 1.5);
        const atTheLagoon = inBelt(spot.behindLagoon, 1, belts.lagoonFringe + 2, 1);
        const chance = Math.max(0.5 * behindTheHedge, 0.4 * atTheLagoon, 0.02);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.65 + random() * 0.45;
      },
      chooseColour(colour) {
        const brightness = 0.9 + random() * 0.25;
        colour.setRGB(brightness * (0.95 + random() * 0.1), brightness, brightness * 0.95);
      },
    },
    {
      // Bay cedar, on open sand in the salt: at the hedge's front, and at the
      // lagoon's edge, where nothing taller shades it.
      name: 'bayCedar',
      config: kinds.bayCedar,
      parts: [{ model: models.bayCedar, ...bayCedar }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.bayCedar.ground)) return 0;
        // (none where the sea may reach, as the hedge's young: it would be drawn twice)
        if (spot.height - SUNK_AT_MOST <= dependencies.seaReach.clearAbove(spot.x, spot.z))
          return 0;
        underATree ??= crownsOver(crowns.filter(({ kind }) => kind === 'tree'));
        if (underATree(spot.x, spot.z)) return 0;
        const front = hedgeBegins(spot);
        const atTheHedgesFront = inBelt(spot.behindOcean, front - 5, front + 1, 1);
        const atTheLagoon = inBelt(spot.behindLagoon, 0, 3, 1);
        const chance = Math.max(atTheHedgesFront, 0.6 * atTheLagoon);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.5 + random() ** 1.4 * 0.75;
      },
      chooseColour(colour) {
        const brightness = 0.9 + random() * 0.24;
        colour.setRGB(brightness * (0.94 + random() * 0.12), brightness, brightness);
      },
    },
    {
      // Sea purslane: mats on the sand at the lagoon's edge, a little above where the water
      // comes, and here and there in front of the ocean's hedge.
      name: 'seaPurslane',
      config: kinds.seaPurslane,
      parts: [
        {
          model: models.seaPurslane,
          ...seaPurslane,
          larger: { model: models.otherSeaPurslane, fromSize: 0.95, grown: 1 },
        },
      ],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.seaPurslane.ground)) return 0;
        if (spot.height - SUNK_AT_MOST <= dependencies.seaReach.clearAbove(spot.x, spot.z))
          return 0;
        const atTheLagoon = inBelt(spot.behindLagoon, -4, 1.5, 1);
        const front = hedgeBegins(spot);
        const atTheHedgesFront = inBelt(spot.behindOcean, front - 4, front, 1);
        const chance = Math.max(atTheLagoon, 0.35 * atTheHedgesFront);
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.65 + random() * 0.6;
      },
      // (the harder it lives, the redder)
      chooseColour(colour) {
        const brightness = 0.9 + random() * 0.24;
        const reddened = random() ** 3;
        colour.setRGB(
          brightness * (1 + 0.2 * reddened),
          brightness * (1 - 0.1 * reddened),
          brightness * (1 - 0.05 * reddened),
        );
      },
    },
    {
      // Noni, in the shade behind the hedge and at the woodland's edge, most of all under a tree.
      name: 'noni',
      config: kinds.noni,
      parts: [{ model: models.noni, ...noni }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.noni.ground) || spot.grove > 0.6) return 0;
        if (spot.behindOcean < hedgeEnds(spot) || spot.behindLagoon < 5) return 0;
        underATree ??= crownsOver(crowns.filter(({ kind }) => kind === 'tree'));
        const chance = underATree(spot.x, spot.z) ? 0.75 : 0.2;
        if (random() > chance * fewerFarFromHome(spot.x, spot.z)) return 0;
        return 0.6 + random() * 0.55;
      },
      chooseColour(colour) {
        const brightness = 0.84 + random() * 0.3;
        colour.setRGB(brightness * (0.95 + random() * 0.16), brightness, brightness);
      },
    },
    {
      // Arrowroot, half wild: behind the hedge, and most of all under the palms.
      name: 'arrowroot',
      config: kinds.arrowroot,
      parts: [{ model: models.arrowroot, ...arrowroot }],
      sizeAt(spot) {
        if (isOffGround(spot.height, kinds.arrowroot.ground) || spot.grove > 0.5) return 0;
        if (spot.behindOcean < hedgeEnds(spot) - 1 || spot.behindLagoon < 4) return 0;
        const chance = isUnderAPalm(spot.x, spot.z) ? 0.7 : 0.4;
        if (random() > chance * landmarks.nearHome(spot.x, spot.z)) return 0;
        return 0.72 + random() * 0.5;
      },
      chooseColour(colour) {
        const brightness = 0.86 + random() * 0.26;
        const yellowing = random() ** 3;
        colour.setRGB(
          brightness * (1 + 0.35 * yellowing),
          brightness * (1 + 0.06 * yellowing),
          brightness * (1 - 0.2 * yellowing),
        );
      },
    },
  ];

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const tilt = new Euler();
  const scale = new Vector3();
  const scaleOfModel = new Vector3();
  const position = new Vector3();
  const colour = new Color();
  const tinted = new Color();
  const barkColour = new Color();

  const crowns: Crown[] = [];
  const touching: TouchingThing[] = [];
  const farShapes = createFarShapes();

  const spot: Spot = {
    x: 0,
    z: 0,
    height: 0,
    behindOcean: 0,
    behindLagoon: 0,
    exposure: 0,
    grove: 0,
    isInAGroup: false,
  };
  /** Where those of each kind stand that have been planted so far, for a kind that keeps its distance from its own or gathers by others. */
  const standingOf = new Map<string, { x: number; z: number; size: number }[]>();

  /** One mesh of a kind being planted: those of the kind that it draws, and how. */
  interface Drawn {
    mesh: InstancedMesh;
    model: PlantModel;
    shadowMaterial: Material | undefined;
    closeUpMaterial: Material | undefined;
    closeUpShadowMaterial: Material | undefined;
    sprigAsLeaves: PlantPart['sprigAsLeaves'];
    takes: (size: number) => boolean;
    /** Its model is this many times the size the kind's usual one is. */
    grown: number;
    tint: Rgb | undefined;
    isWood: boolean;
    planted: number;
  }

  function meshesOf({ name, config, parts }: PlantKind): Drawn[] {
    const drawn: Drawn[] = [];
    for (const part of parts) {
      const { model, material, shadowMaterial, closeUpMaterial, closeUpShadowMaterial, larger } =
        part;
      const { sprigAsLeaves } = part;
      const fromSize = larger?.fromSize ?? Infinity;
      drawn.push({
        mesh: new InstancedMesh(model.full, material, config.count),
        model,
        shadowMaterial,
        closeUpMaterial,
        closeUpShadowMaterial,
        sprigAsLeaves,
        takes: (size) => size < fromSize,
        grown: 1,
        tint: part.tint,
        isWood: part.isWood === true,
        planted: 0,
      });
      if (larger === undefined) continue;
      drawn.push({
        mesh: new InstancedMesh(larger.model.full, material, config.count),
        model: larger.model,
        shadowMaterial,
        closeUpMaterial,
        closeUpShadowMaterial,
        sprigAsLeaves,
        takes: (size) => size >= fromSize,
        grown: larger.grown,
        tint: part.tint,
        isWood: part.isWood === true,
        planted: 0,
      });
    }
    for (const { mesh } of drawn) mesh.name = name;
    return drawn;
  }

  /** One of the things given, some of them far oftener than others, so that the groups are of every size. */
  const oneToStandBy = (things: readonly Point[]): Point =>
    things[Math.floor(random() ** SOME_GATHER_MORE * things.length)];

  /** How a long thing is turned that lies along the shore, or off it by up to `off` (radians): `chance` is from 0 to 1. */
  function alongTheShore(x: number, z: number, off: number, chance: number): number {
    const risesInX = groundHeight(x + 1, z) - groundHeight(x - 1, z);
    const risesInZ = groundHeight(x, z + 1) - groundHeight(x, z - 1);
    // (either end first: the first half of the chances one way round, the second the other)
    const [endFirst, share] = chance < 0.5 ? [0, chance * 2] : [Math.PI, chance * 2 - 1];
    return Math.atan2(-risesInX, -risesInZ) + endFirst + (share * 2 - 1) * off;
  }

  function plant(kind: PlantKind): void {
    const { config, parts, sizeAt, chooseColour, crownKind, triedBetween } = kind;
    random = dependencies.randomFor(kind.name);
    const standing: { x: number; z: number; size: number }[] = [];
    standingOf.set(kind.name, standing);
    const { gathers, liesAlongTheShore } = config;
    const gathersBy: Point[] = gathers?.beside?.flatMap((name) => standingOf.get(name) ?? []) ?? [];
    const meshes = meshesOf(kind);
    const reach = levelReachOf(parts[0].model);
    const crownReach = CROWN_SHARE_OF_REACH * reach;
    const { stands } = config;
    const { apart } = config;
    const clearOfPaths =
      stands === undefined || stands.storey === 'ground'
        ? plantsConfig.clearOfPaths.underfoot
        : plantsConfig.clearOfPaths.waistHighAndOver;
    // (what lies along the ground lies by its model's own length and breadth)
    const lies = config.liesOnTheGround === true ? footprintOf(parts[0].model.full) : null;
    // A kind that is seen from afar stands as a mound beyond where it is shown as itself.
    const colourFromAfar = (plantsConfig.fromAfar.colours as Partial<Record<string, Rgb>>)[
      kind.name
    ];
    const topOfModel = colourFromAfar === undefined ? 0 : heightOf(parts[0].model);
    let planted = 0;
    for (let attempt = 0; attempt < config.tries && planted < config.count; attempt++) {
      const inItsGroup =
        gathers === undefined || planted < gathers.groups
          ? null
          : spotBeside(random, oneToStandBy(gathersBy), [0, gathers.within]);
      const { x, z } = inItsGroup ?? landmarks.ringPoint(random, triedBetween);
      const height = groundHeight(x, z);
      const isNearHut =
        lengthOfSides(x - landmarks.hut.x, z - landmarks.hut.z) < plantsConfig.clearOfHut;
      if (isNearHut || landmarks.pathDistance(x, z) < clearOfPaths) continue;
      // (most tries land in the sea or on the beach: where one lies on the ring is worked out only
      // for those on ground the kind grows on, which every kind's own rule asks first too)
      if (isOffGround(height, config.ground)) continue;
      spot.x = x;
      spot.z = z;
      spot.height = height;
      spot.behindOcean = isletZones.behindOceanBeach(x, z);
      spot.behindLagoon = isletZones.behindLagoonBeach(x, z);
      spot.exposure = isletZones.exposure(x, z);
      spot.grove = isletZones.grove(x, z);
      spot.isInAGroup = inItsGroup !== null;
      const size = sizeAt(spot);
      if (size === 0) continue;
      // The room it asks for among what stands already; what merely lies on the ground asks
      // only not to lie inside a trunk or a shrub.
      const asStanding =
        stands === undefined
          ? null
          : {
              x,
              z,
              storey: stands.storey,
              wood: stands.wood * size,
              crown: reach * size,
              leavesFrom: stands.leaves[0] * size,
              leavesTo: stands.leaves[1] * size,
              creeps: stands.creeps,
              crownsMeet: stands.crownsMeet,
            };
      if (asStanding === null ? standingRoom.isTakenAt(x, z) : !standingRoom.hasRoomFor(asStanding))
        continue;
      if (
        apart !== undefined &&
        standing.some(
          (other) => lengthOfSides(other.x - x, other.z - z) < (apart * (other.size + size)) / 2,
        )
      )
        continue;

      // (as many numbers drawn whatever the kind: so that a kind given a form of its own moves
      // no other plant, and none of its own)
      const { leans, across, tall } = config.variesInForm ?? AS_MOST_KINDS_VARY;
      tilt.set(
        (random() - 0.5) * 2 * leans,
        random() * FULL_TURN,
        (random() - 0.5) * 2 * leans,
        'XYZ',
      );
      scale.set(
        size * (across[0] + random() * (across[1] - across[0])),
        size * (tall[0] + random() * (tall[1] - tall[0])),
        size * (across[0] + random() * (across[1] - across[0])),
      );
      position.set(x, height - FOOT_IN_THE_GROUND * size, z);
      let groundCurvesAway = false;
      if (liesAlongTheShore !== undefined) {
        tilt.y = alongTheShore(x, z, liesAlongTheShore, tilt.y / FULL_TURN);
      }
      if (lies !== null) {
        const lying = laidOnTheGround(lies, x, z, tilt.y, scale.x, scale.z, groundHeight);
        // (turned first, then tilted about its own length and breadth)
        tilt.set(lying.roll, tilt.y, lying.pitch, 'YZX');
        position.y = lying.height - FOOT_IN_THE_GROUND * size;
        groundCurvesAway = lying.groundCurvesBy > plantsConfig.lyingThings.groundCurvesAtMost;
      }
      turn.setFromEuler(tilt);
      chooseColour(colour);
      barkColour.copy(colour);
      const differs = (plantsConfig.healthDiffers as Partial<Record<string, HealthDiffers>>)[
        kind.name
      ];
      if (differs !== undefined) castByItsHealth(colour, differs, x, z);
      // Checked last, after every random draw, so that the other plants do not move.
      if (isInRock(x, z, 0.3 * size) || groundCurvesAway) continue;
      // (nor does a long thing lie through a bush, a trunk or a log: its middle had room, and
      // its ends "come up through the bush's leaves", "run straight into" a trunk)
      if (lies !== null && config.keepsItsLengthClear === true) {
        const cos = Math.cos(tilt.y);
        const sin = Math.sin(tilt.y);
        const liesThroughSomething = ALONG_A_LYING_THING.some((share) => {
          const along = (lies.from + (lies.to - lies.from) * share) * scale.x;
          return standingRoom.isTakenAt(
            x + along * cos,
            z - along * sin,
            LYING_THINGS_CLEAR_OF_WOOD,
          );
        });
        if (liesThroughSomething) continue;
      }
      // (its last part is what is at the ground: its first is its leaves)
      const atTheGround = meshes.filter((drawn) => drawn.takes(size)).pop();
      if (config.touchesTheGround === true && atTheGround !== undefined) {
        scaleOfModel.copy(scale).divideScalar(atTheGround.grown);
        touching.push({
          shape: atTheGround.model.full,
          matrix: new Matrix4().compose(position, turn, scaleOfModel),
          groundAt: FOOT_IN_THE_GROUND * atTheGround.grown,
        });
      }
      if (colourFromAfar !== undefined) {
        const { trunk } = plantsConfig.fromAfar;
        const leavesBegin = (stands?.leaves[0] ?? 0) * scale.y;
        if (leavesBegin > trunk.underLeavesFrom) {
          farShapes.add({
            x,
            z,
            from: position.y,
            to: position.y + leavesBegin + trunk.intoItsLeaves,
            reach: trunk.reach * scale.y,
            colour: tinted.setRGB(...trunk.colour),
            shownBeyond: config.shownWithin,
          });
        }
        farShapes.add({
          x,
          z,
          from: position.y + leavesBegin,
          to: position.y + topOfModel * scale.y * plantsConfig.fromAfar.mound.height,
          reach: ((crownReach * (scale.x + scale.z)) / 2) * plantsConfig.fromAfar.mound.reach,
          colour: tinted.setRGB(
            colour.r * colourFromAfar[0],
            colour.g * colourFromAfar[1],
            colour.b * colourFromAfar[2],
          ),
          shownBeyond: config.shownWithin,
        });
      }

      for (const drawn of meshes) {
        if (!drawn.takes(size)) continue;
        matrix.compose(position, turn, scaleOfModel.copy(scale).divideScalar(drawn.grown));
        drawn.mesh.setMatrixAt(drawn.planted, matrix);
        const itsColour = drawn.isWood ? barkColour : colour;
        if (drawn.tint === undefined) drawn.mesh.setColorAt(drawn.planted, itsColour);
        else {
          const [red, green, blue] = drawn.tint;
          tinted.setRGB(itsColour.r * red, itsColour.g * green, itsColour.b * blue);
          drawn.mesh.setColorAt(drawn.planted, tinted);
        }
        drawn.planted++;
      }
      if (crownKind !== undefined) {
        crowns.push({
          x,
          z,
          reach: crownReach * size,
          kind: crownKind,
          // (a tree's trunk marks the ground at its foot: tree-cover-map.ts)
          foot:
            crownKind === 'tree' && stands !== undefined
              ? { x, z, radius: stands.wood * size }
              : undefined,
        });
      }
      standing.push({ x, z, size });
      if (inItsGroup === null) gathersBy.push({ x, z });
      if (asStanding !== null) standingRoom.take(asStanding);
      planted++;
    }

    for (const drawn of meshes) {
      const { mesh, model, shadowMaterial, planted: ofThisModel } = drawn;
      if (ofThisModel === 0) continue;
      mesh.count = ofThisModel;
      mesh.castShadow = config.castsShadow;
      mesh.receiveShadow = true;
      if (shadowMaterial !== undefined) mesh.customDepthMaterial = shadowMaterial;
      if (drawn.sprigAsLeaves !== undefined && model.sprigs !== undefined) {
        // Each sprig's leaves are the shape its card's picture is of.
        const { shapes, material, atMost, reachShare } = drawn.sprigAsLeaves;
        const { sprigs } = model;
        shapes.forEach((shape, picture) => {
          dependencies.nearInstances.addParts(
            {
              kind: 'plants',
              shape,
              material,
              most: Math.ceil(atMost / shapes.length),
              within: rosettes.within,
              receivesShadow: true,
              reachShare,
            },
            mesh,
            sprigs.filter((sprig) => sprig.picture === picture),
            config.reach,
            1 / SPRIG_CELL_SHOWS,
          );
        });
      }
      instanceCells.split(mesh, {
        kind: 'plants',
        plantByPlant: { maySeaReach },
        reach: config.reach,
        shownWithin: config.shownWithin,
        cellSize: config.cellSize,
        simpler:
          model.simpler === null || config.simplerBeyond === 0
            ? null
            : {
                shape: model.simpler,
                beyond: config.simplerBeyond,
                cellSize: config.cellSize ?? CELL_SIZE,
              },
        farther:
          model.farther === undefined || config.fartherBeyond === undefined
            ? null
            : { shape: model.farther, beyond: config.fartherBeyond },
        closeUp:
          model.closeUp === undefined || config.closeUpWithin === undefined
            ? null
            : {
                shape: model.closeUp,
                within: config.closeUpWithin,
                material: drawn.closeUpMaterial,
                shadowMaterial: drawn.closeUpShadowMaterial,
              },
      });
    }
  }

  // The largest first, so that the smaller find their room round them: trees, shrubs, the
  // ground's plants, and last what merely lies there.
  for (const name of PLANTED_IN_ORDER) {
    const kind = plantKinds.find((one) => one.name === name);
    if (kind === undefined) throw new Error(`no kind of plant is called ${name}`);
    plant(kind);
  }
  const { uCameraPosition, uDotsOfView } = dependencies.uniforms;
  const mounds = farShapes.build(uCameraPosition, uDotsOfView);
  dependencies.scene.add(mounds.mesh);
  instanceCells.adopt('plants', mounds.mesh);
  return {
    crowns,
    touching,
    update(eye, view) {
      mounds.update(eye, view);
    },
  };
}
