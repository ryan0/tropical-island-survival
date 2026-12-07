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
  RepeatWrapping,
  RGBADepthPacking,
  Vector3,
  type BufferGeometry,
  type IUniform,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import type { Random } from '../../core/random';
import type { InstanceCells } from '../instance-cells';
import type { IsletZones } from '../islet-zones';
import type { GroundHeight, Landmarks, Point } from '../landmarks';
import type { IsInRock } from '../rocks/rocks';
import type { StandingRoom } from '../standing-room';
import type { Crown } from '../tree-cover-map';
import { lightLeavesFromBothSides } from './leaf-light';
import { DRAWN_BY_THE_PAINTED_BARK, FROND_CUTOFF, paintFrondPicture } from './palm-pictures';
import { tonedPicture, type PlantPhotographs } from './photographs';
import { createFrondShape, createTrunkShape } from './palm-shapes';
import {
  palmsConfig,
  TRUNK_KINDS,
  type KindChance,
  type Spread,
  type TrunkConfig,
  type TrunkKind,
} from './palms-config';

// Coconut palms: four shapes of trunk (ordinary, tall and slender, leaning out over the beach,
// young and short), each palm with its own size and lean, and a crown of feathery fronds that
// sway in the wind. Everything takes its numbers from the palms' one stream in a fixed order -
// the pictures, where the palms stand, then each palm and its fronds - so changing what one of
// them draws moves everything after it.

/** How bright a picture is on the whole, 0 to 1. */
function meanBrightness(picture: HTMLCanvasElement): number {
  const context = picture.getContext('2d');
  if (context === null) throw new Error('a picture that cannot be read');
  const dots = context.getImageData(0, 0, picture.width, picture.height).data;
  let sum = 0;
  for (let i = 0; i < dots.length; i += 4) sum += dots[i] + dots[i + 1] + dots[i + 2];
  return sum / ((dots.length / 4) * 3 * 255);
}

/**
 * A picture laid along a trunk again and again shows that it is: the same crack at the same place
 * on every palm, and up each one like the rungs of a ladder. So each palm's bark begins at a
 * place of its own along and round; the picture is read once more, broadly and blurred, for the
 * lighter and darker stretches a real trunk has; and its rings are drawn a little closer here
 * and wider there. (It was read finely too, for grain: the rings came out at a third their
 * size between the true ones, like the grain of sawn timber.) The coconuts under the crown, which this material also draws, are
 * not bark: they take the picture's mean and their own colour.
 */
function barkLaidWithoutRepeating(
  material: MeshLambertMaterial,
  mean: number,
): MeshLambertMaterial {
  const { broad, ringsVary } = palmsConfig.bark;
  material.customProgramCacheKey = () => 'palm bark';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float vIsNut;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        [
          '#include <uv_vertex>',
          'vIsNut = step( uv.x, -0.5 );',
          '#ifdef USE_INSTANCING',
          ' vUv += fract( vec2( dot( instanceMatrix[3].xz, vec2( 0.37, 0.11 ) ), dot( instanceMatrix[3].xz, vec2( 0.23, 0.71 ) ) ) );',
          '#endif',
          // (the rings a little closer here and wider there up the trunk, so that the picture's
          // coming round again keeps no beat)
          `vUv.x += ${ringsVary.by.toFixed(2)} * sin( vUv.x * ${ringsVary.over.toFixed(2)} );`,
        ].join('\n'),
      );
    shader.fragmentShader =
      'varying float vIsNut;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        [
          'vec4 texelColor = texture2D( map, vUv );',
          // (read before anything is decided by them: docs/DEVICE_NOTES.md)
          `float broadBark = dot( texture2D( map, vUv * vec2( ${broad.along.toFixed(3)}, ${broad.round.toFixed(3)} ) + 0.37, 5.0 ).rgb, vec3( 0.3333 ) ) / ${mean.toFixed(4)};`,
          `texelColor.rgb *= mix( 1.0, broadBark, ${broad.share.toFixed(2)} );`,
          `texelColor.rgb = mix( texelColor.rgb, vec3( ${mean.toFixed(4)} ), vIsNut );`,
          'diffuseColor *= texelColor;',
        ].join('\n'),
      );
  };
  return material;
}

export interface PalmsDependencies {
  /** The palms' own stream of random numbers. */
  random: Random;
  /** The young palms' own, so that the grown ones stand as they did before there were any. */
  youngRandom: Random;
  /** What stands where: each palm is written down in it, and each young one asks it for room. */
  standingRoom: StandingRoom;
  groundHeight: GroundHeight;
  landmarks: Landmarks;
  /** Where a spot lies on the ring of land (the plants' belts: plants.ts). */
  isletZones: IsletZones;
  /** The middle of the sandbank in the lagoon, where three palms stand. */
  sandbank: Point;
  /** Whether a point is inside a rock or within `margin` of one. */
  isInRock: IsInRock;
  /** The uniforms every shader shares; the fronds read uTime and uWind when they are first drawn. */
  uniforms: Record<string, IUniform>;
  instanceCells: InstanceCells;
  /** The most anisotropic filtering the graphics card offers. */
  maxAnisotropy: number;
  /** The bark is cut from a photograph. */
  photographs: PlantPhotographs;
}

export interface Palms {
  /** The picture of one frond, also used for fronds lying on the ground. */
  frondPicture: CanvasTexture;
  /** The bark, also a palm stump's: it is laid as palms-config.ts says, so many times along and round. */
  barkPicture: CanvasTexture;
  /** Every palm's crown as it lies over the ground, for the litter under it. */
  crowns: Crown[];
}

interface PalmSpot {
  x: number;
  z: number;
  /** The height of the ground there. */
  ground: number;
  /** Whether the lagoon's beach is the nearer of the two: a palm leans out over the nearer water. */
  isByLagoon: boolean;
}

/** One palm, placed: what its fronds need to know of it. */
interface Palm {
  kind: TrunkKind;
  trunk: TrunkConfig;
  /** Where it stands, how it is turned and how big it is. */
  matrix: Matrix4;
  size: number;
  /** Where its fronds spring from. */
  crown: Vector3;
  crownSize: number;
  hasDeadFronds: boolean;
}

interface Trunk {
  /** For the palms within a few metres: round enough to have no corners. */
  closeUpShape: BufferGeometry;
  shape: BufferGeometry;
  simplerShape: BufferGeometry;
  /** Where each palm of this kind stands, how it is turned and how big it is. */
  palms: Matrix4[];
}

// They sway as they did in the usual breeze (0.66 × 1.5 is about 1), and not at all in a calm.
const FROND_SWAY = [
  '#include <begin_vertex>',
  '#ifdef USE_INSTANCING',
  ' transformed.y+=sin(uTime*1.6+instanceMatrix[3].x*1.3+instanceMatrix[3].z+position.x*.9)*.03*position.x*uWind*1.5;',
  ' transformed.z+=sin(uTime*1.1+instanceMatrix[3].x)*.017*position.x*uWind*1.5;',
  '#endif',
].join('\n');

function spread(random: Random, { from, range }: Spread): number {
  return from + random() * range;
}

function chooseKind(chance: number, kinds: readonly KindChance[]): TrunkKind {
  const choice = kinds.find(({ below }) => chance < below);
  if (choice === undefined) throw new Error('the kinds of palm do not cover every chance');
  return choice.kind;
}

function findSpots(dependencies: PalmsDependencies): PalmSpot[] {
  const { random, groundHeight, landmarks, isletZones, sandbank, isInRock } = dependencies;
  const { count, tries, ground, apart, clearOfHut, clearOfPaths } = palmsConfig;
  const { hut } = landmarks;
  const spots: PalmSpot[] = [];
  for (let attempt = 0; spots.length < count && attempt < tries; attempt++) {
    const { x, z } = landmarks.ringPoint(random);
    const chance =
      palmsConfig.plantedAnywhere + palmsConfig.plantedNearHome * landmarks.nearHome(x, z);
    if (random() > chance) continue;
    const height = groundHeight(x, z);
    if (height < ground[0] || height > ground[1]) continue;
    if (Math.hypot(x - hut.x, z - hut.z) < clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < clearOfPaths) continue;
    if (spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < apart)) continue;
    // No coconut comes up in the shade of the grove, and few stand in the salt at the hedge's front.
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    const behindOcean = isletZones.behindOceanBeach(x, z);
    if (behindOcean < palmsConfig.saltFront && random() > palmsConfig.shareInSaltFront) continue;

    spots.push({
      x,
      z,
      ground: height,
      isByLagoon: isletZones.behindLagoonBeach(x, z) < behindOcean,
    });
  }
  for (const [fromMiddleX, fromMiddleZ] of palmsConfig.onTheSandbank) {
    const x = sandbank.x + fromMiddleX;
    const z = sandbank.z + fromMiddleZ;
    spots.push({ x, z, ground: groundHeight(x, z), isByLagoon: true });
  }
  // No palm grows through a rock. They are dropped only now, so that the rest stand where they
  // would without the rocks.
  return spots.filter((spot) => !isInRock(spot.x, spot.z, palmsConfig.clearOfRocks));
}

function createFrondMaterial(
  picture: CanvasTexture,
  uniforms: Record<string, IUniform>,
): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    map: picture,
    alphaTest: FROND_CUTOFF,
    side: DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader =
      'uniform float uTime,uWind;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', FROND_SWAY);
  };
  // A frond is thin: sunlight on its upper side glows through, yellow-green, when you look up at it from below.
  return lightLeavesFromBothSides(material, 'palm fronds', [0.52, 0.6, 0.36]);
}

/** A palm on its spot: its kind, size and lean. `index` is its place among all the palms. */
function placePalm(random: Random, spot: PalmSpot, index: number): Palm {
  const { fronds } = palmsConfig;
  const isOnBeach = spot.ground < palmsConfig.beachBelow;
  const kind = chooseKind(
    random(),
    isOnBeach ? palmsConfig.kindsOnTheBeach : palmsConfig.kindsInland,
  );
  const trunk: TrunkConfig = palmsConfig.trunks[kind];
  let yaw = random() * FULL_TURN;
  const size = spread(random, trunk.size);
  if (kind === 'leaning' && isOnBeach) {
    // It leans out over the nearer water: outwards from the atoll's middle to the sea, inwards
    // to the lagoon.
    yaw =
      -Math.atan2(spot.z, spot.x) +
      (spot.isByLagoon ? FULL_TURN / 2 : 0) +
      (random() - 0.5) * palmsConfig.seawardSpread;
  }
  const leanX = (random() - 0.5) * trunk.lean;
  const leanZ = (random() - 0.5) * trunk.lean;
  // The first palm is turned in Euler order XYZ and every later one in YZX, the fronds' order.
  // Kept on purpose: every palm's lean depends on it.
  const turn = new Quaternion().setFromEuler(
    new Euler(leanX, yaw, leanZ, index === 0 ? 'XYZ' : 'YZX'),
  );
  const foot = new Vector3(spot.x, spot.ground, spot.z);
  const matrix = new Matrix4().compose(foot, turn, new Vector3(size, size, size));
  const crown = new Vector3(trunk.top[0] * size, (trunk.top[1] - fronds.belowTop) * size, 0)
    .applyQuaternion(turn)
    .add(foot);
  const crownSize = 'always' in trunk.crown ? trunk.crown.always : spread(random, trunk.crown);
  const hasDeadFronds = random() < fronds.shareOfPalmsWithDeadFronds;
  return { kind, trunk, matrix, size, crown, crownSize, hasDeadFronds };
}

/** A palm's crown of fronds, set into the fronds' mesh from instance `first` on. */
function growFronds(random: Random, palm: Palm, frondMesh: InstancedMesh, first: number): void {
  const config = palmsConfig.fronds;
  const { perPalm, tiers } = config;
  const rotation = new Euler();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const matrix = new Matrix4();
  const colour = new Color();
  for (let f = 0; f < perPalm; f++) {
    const tierIndex = f % tiers.length;
    const tier = tiers[tierIndex];
    const pitch = tier.pitch + (random() - 0.5) * config.pitchSpread;
    const roll = (random() - 0.5) * config.rollSpread;
    const turn = ((f * FULL_TURN) / perPalm) * config.turnsRound + random() * config.turnSpread;
    quaternion.setFromEuler(rotation.set(roll, turn, pitch, 'YZX'));
    const size =
      palm.size * palm.crownSize * tier.size * spread(random, config.size) * palm.trunk.frondSize;
    scale.set(size, size * spread(random, config.arch), size);
    matrix.compose(palm.crown, quaternion, scale);
    frondMesh.setMatrixAt(first + f, matrix);

    const brightness = spread(random, config.brightness);
    const isOld = tierIndex === tiers.length - 1;
    const isDead = palm.hasDeadFronds && isOld && Math.floor(f / tiers.length) % 2 === 0;
    const tint = isDead ? config.deadTint : tier.tint;
    colour.setRGB(brightness * tint[0], brightness * tint[1], brightness * tint[2]);
    frondMesh.setColorAt(first + f, colour);
  }
}

/** Where the young palms stand: each near a grown one, as nuts fall. */
function findYoungSpots(dependencies: PalmsDependencies, grown: readonly PalmSpot[]): PalmSpot[] {
  const { youngRandom: random, groundHeight, landmarks, isletZones, isInRock } = dependencies;
  const { young } = palmsConfig;
  const spots: PalmSpot[] = [];
  if (grown.length === 0) return spots;
  for (let attempt = 0; spots.length < young.count && attempt < young.tries; attempt++) {
    const parent = grown[Math.floor(random() * grown.length)];
    const way = random() * FULL_TURN;
    const away =
      young.fromAGrownPalm[0] + random() * (young.fromAGrownPalm[1] - young.fromAGrownPalm[0]);
    const x = parent.x + Math.cos(way) * away;
    const z = parent.z + Math.sin(way) * away;
    const height = groundHeight(x, z);
    if (height < young.ground[0] || height > young.ground[1]) continue;
    if (Math.hypot(x - landmarks.hut.x, z - landmarks.hut.z) < young.clearOfHut) continue;
    if (landmarks.pathDistance(x, z) < young.clearOfPaths) continue;
    if (isletZones.grove(x, z) > palmsConfig.noneUnderGrove) continue;
    if (isInRock(x, z, young.clearOfRocks)) continue;
    const isClear = (others: readonly PalmSpot[], by: number) =>
      others.every((other) => Math.hypot(other.x - x, other.z - z) >= by);
    if (!isClear(spots, young.apart) || !isClear(grown, young.fromAGrownPalm[0])) continue;
    // It asks for room as a shrub does: a fountain of fronds from the ground, twice a man's height.
    const asStanding = {
      x,
      z,
      storey: 'shrub' as const,
      wood: young.standsAs.wood,
      crown: young.standsAs.crown,
      leavesFrom: 0,
      leavesTo: young.standsAs.height,
    };
    if (!dependencies.standingRoom.hasRoomFor(asStanding)) continue;
    dependencies.standingRoom.take(asStanding);
    spots.push({ x, z, ground: height, isByLagoon: false });
  }
  return spots;
}

/** A young palm's fronds, set into the fronds' mesh from instance `first` on. */
function growYoungFronds(
  random: Random,
  spot: PalmSpot,
  frondMesh: InstancedMesh,
  first: number,
): void {
  const { young } = palmsConfig;
  const rotation = new Euler();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const matrix = new Matrix4();
  const colour = new Color();
  const foot = new Vector3(spot.x, spot.ground + young.footHeight, spot.z);
  const palmSize = spread(random, young.size);
  const firstTurn = random() * FULL_TURN;
  for (let f = 0; f < young.fronds; f++) {
    // (the middle fronds stand highest: the newest come up in the middle)
    const pitch = spread(random, young.pitch) * (0.75 + (0.5 * f) / young.fronds);
    const turn = firstTurn + f * 2.4 + (random() - 0.5) * 0.5;
    quaternion.setFromEuler(rotation.set((random() - 0.5) * 0.4, turn, pitch, 'YZX'));
    const size = palmSize * (0.8 + 0.4 * random());
    scale.set(size, size * spread(random, young.arch), size);
    matrix.compose(foot, quaternion, scale);
    frondMesh.setMatrixAt(first + f, matrix);
    const brightness = spread(random, young.brightness);
    colour.setRGB(
      brightness * young.tint[0],
      brightness * young.tint[1],
      brightness * young.tint[2],
    );
    frondMesh.setColorAt(first + f, colour);
  }
}

// How a grown palm stands, for the room it takes (standing-room.ts), as shares of its size: how
// far its swollen foot reaches, how much of its fronds' length its crown reaches level, and how
// far below the crown's middle its lowest fronds hang.
const FOOT_REACH = 0.34;
const CROWN_SHARE = 0.8;
const HANGS_BELOW_CROWN = 2.6;
/** Two palms' trunks come no nearer each other than this, anywhere along them; one that would is leaned afresh so many times. */
const TRUNKS_APART = 0.9;
const LEANS_TRIED = 4;
const SAMPLED_ALONG_A_TRUNK = 6;

/** Whether two trunks, each a line from foot to crown, come too near each other anywhere. */
function comeTooNear(footA: Vector3, crownA: Vector3, footB: Vector3, crownB: Vector3): boolean {
  if (footA.distanceTo(footB) > footA.distanceTo(crownA) + footB.distanceTo(crownB)) return false;
  for (let a = 1; a <= SAMPLED_ALONG_A_TRUNK; a++) {
    for (let b = 1; b <= SAMPLED_ALONG_A_TRUNK; b++) {
      const alongA = a / SAMPLED_ALONG_A_TRUNK;
      const alongB = b / SAMPLED_ALONG_A_TRUNK;
      const apart = Math.hypot(
        footA.x + (crownA.x - footA.x) * alongA - footB.x - (crownB.x - footB.x) * alongB,
        footA.y + (crownA.y - footA.y) * alongA - footB.y - (crownB.y - footB.y) * alongB,
        footA.z + (crownA.z - footA.z) * alongA - footB.z - (crownB.z - footB.z) * alongB,
      );
      if (apart < TRUNKS_APART) return true;
    }
  }
  return false;
}

function createTrunk(trunk: TrunkConfig): Trunk {
  const { closeUp, full, simpler } = palmsConfig.trunkDetail;
  return {
    closeUpShape: createTrunkShape(trunk, closeUp),
    shape: createTrunkShape(trunk, full),
    simplerShape: createTrunkShape(trunk, simpler),
    palms: [],
  };
}

export function createPalms(dependencies: PalmsDependencies): Palms {
  const { random, uniforms, instanceCells } = dependencies;
  const { fronds, trunks, reach, simplerBeyond, cellSize } = palmsConfig;

  const frondPicture = paintFrondPicture(random, dependencies.maxAnisotropy);
  const frondShape = createFrondShape(fronds.pieces);
  const simplerFrondShape = createFrondShape(fronds.piecesFromAfar);
  const frondMaterial = createFrondMaterial(frondPicture, uniforms);
  // A frond's shadow is cut out of its picture as the frond is.
  const frondShadowMaterial = new MeshDepthMaterial({
    depthPacking: RGBADepthPacking,
    map: frondPicture,
    alphaTest: FROND_CUTOFF,
  });
  for (let drawn = 0; drawn < DRAWN_BY_THE_PAINTED_BARK; drawn++) random();
  const { bark } = palmsConfig;
  const barkPicture = new CanvasTexture(
    tonedPicture(dependencies.photographs.coconutBark, bark.size[0], bark.size[1], bark.tone),
  );
  barkPicture.wrapS = RepeatWrapping;
  barkPicture.wrapT = RepeatWrapping;
  barkPicture.repeat.set(bark.timesAlong, bark.timesRound);
  barkPicture.anisotropy = Math.min(4, dependencies.maxAnisotropy);
  const barkMaterial = barkLaidWithoutRepeating(
    new MeshLambertMaterial({ map: barkPicture, vertexColors: true }),
    meanBrightness(barkPicture.image as HTMLCanvasElement),
  );
  const trunksByKind: Record<TrunkKind, Trunk> = {
    ordinary: createTrunk(trunks.ordinary),
    tall: createTrunk(trunks.tall),
    leaning: createTrunk(trunks.leaning),
    young: createTrunk(trunks.young),
  };

  const spots = findSpots(dependencies);
  const grownFronds = spots.length * fronds.perPalm;
  // (room for every young palm there may be: how many there are is known once the grown stand)
  const frondMesh = new InstancedMesh(
    frondShape,
    frondMaterial,
    grownFronds + palmsConfig.young.count * palmsConfig.young.fronds,
  );
  const crowns: Crown[] = [];
  const { standingRoom } = dependencies;
  // Each palm's trunk as a line from its foot to its crown: no two may cross.
  const trunkLines: { foot: Vector3; crown: Vector3 }[] = [];
  const crossesAnother = (palm: Palm, foot: Vector3): boolean =>
    trunkLines.some((other) => comeTooNear(foot, palm.crown, other.foot, other.crown));
  spots.forEach((spot, index) => {
    const foot = new Vector3(spot.x, spot.ground, spot.z);
    let palm = placePalm(random, spot, index);
    // One that would lean through another is given another lean, a few times over.
    for (let again = 0; again < LEANS_TRIED && crossesAnother(palm, foot); again++) {
      palm = placePalm(random, spot, index);
    }
    trunkLines.push({ foot, crown: palm.crown });
    const crownHeight = palm.crown.y - spot.ground;
    standingRoom.take({
      x: spot.x,
      z: spot.z,
      storey: 'tree',
      wood: FOOT_REACH * palm.size,
      crown: CROWN_SHARE * fronds.length * palm.size * palm.crownSize,
      leavesFrom: crownHeight - HANGS_BELOW_CROWN * palm.size,
      leavesTo: crownHeight + fronds.length * palm.size,
      crownsMeet: true,
    });
    trunksByKind[palm.kind].palms.push(palm.matrix);
    crowns.push({
      x: palm.crown.x,
      z: palm.crown.z,
      reach: fronds.length * palm.size * palm.crownSize,
      kind: 'palm',
    });
    growFronds(random, palm, frondMesh, index * fronds.perPalm);
  });

  const youngSpots = findYoungSpots(dependencies, spots);
  frondMesh.count = grownFronds + youngSpots.length * palmsConfig.young.fronds;
  youngSpots.forEach((spot, index) => {
    growYoungFronds(
      dependencies.youngRandom,
      spot,
      frondMesh,
      grownFronds + index * palmsConfig.young.fronds,
    );
  });

  for (const kind of TRUNK_KINDS) {
    const { closeUpShape, shape, simplerShape, palms } = trunksByKind[kind];
    if (palms.length === 0) continue;

    const mesh = new InstancedMesh(shape, barkMaterial, palms.length);
    mesh.name = 'palmTrunk';
    palms.forEach((palm, i) => {
      mesh.setMatrixAt(i, palm);
    });
    mesh.castShadow = true;
    instanceCells.split(mesh, {
      kind: 'plants',
      reach,
      simpler: { shape: simplerShape, beyond: simplerBeyond, cellSize },
      closeUp: { shape: closeUpShape, within: palmsConfig.closeUpWithin },
    });
  }
  frondMesh.name = 'palmFronds';
  frondMesh.castShadow = true;
  frondMesh.customDepthMaterial = frondShadowMaterial;
  instanceCells.split(frondMesh, {
    kind: 'plants',
    reach,
    simpler: { shape: simplerFrondShape, beyond: simplerBeyond, cellSize },
  });

  return { frondPicture, barkPicture, crowns };
}
