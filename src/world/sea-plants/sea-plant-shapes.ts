import { BufferAttribute, BufferGeometry } from 'three';
import { FULL_TURN, lengthOfSides, mix, type Triple } from '../../core/maths';
import { within, type Random, type RandomStreams, type Range } from '../../core/random';
import type { SeaPlantKind } from './sea-plants-config';

// What grows under the sea, built leaf by leaf of a few triangles each, with their colours on
// their corners: no picture is cut out, so nothing is drawn that is not there and no edge of one
// shimmers. Each is a tuft or a cushion a few hands across, standing on y = 0.
// (reference-photos/coral: seagrass-thalassia-sand-floor-vanuatu,
// seagrass-thalassia-on-rubble-with-turf-indonesia, which has sea grapes behind the leaves.)

interface PlantMesh {
  places: number[];
  facings: number[];
  paint: number[];
  triangles: number[];
}

/** A leaf looks mostly up, whichever way it leans: the light under water comes from above, and through a thin leaf. */
const LOOKS_UP = 0.72;
const UPWARDS: Triple = [0, 0, 0];

function addCorner(mesh: PlantMesh, place: Triple, facing: Triple, paint: Triple): number {
  const [x, y, z] = [facing[0] * (1 - LOOKS_UP), LOOKS_UP, facing[2] * (1 - LOOKS_UP)];
  const length = lengthOfSides(x, y, z);
  mesh.places.push(...place);
  mesh.facings.push(x / length, y / length, z / length);
  mesh.paint.push(...paint);
  return mesh.places.length / 3 - 1;
}

function finishedPlant(mesh: PlantMesh): BufferGeometry {
  const plant = new BufferGeometry();
  const corners = mesh.places.length / 3;
  plant.setAttribute('position', new BufferAttribute(Float32Array.from(mesh.places), 3));
  plant.setAttribute('normal', new BufferAttribute(Float32Array.from(mesh.facings), 3));
  plant.setAttribute('color', new BufferAttribute(Float32Array.from(mesh.paint), 3));
  // (the coral's shader draws them, by a skin of no pattern: reef-material.ts)
  plant.setAttribute('surface', new BufferAttribute(new Float32Array(corners * 3), 3));
  plant.setIndex(new BufferAttribute(Uint16Array.from(mesh.triangles), 1));
  return plant;
}

const shaded = (paint: Triple, shade: number): Triple => [
  paint[0] * shade,
  paint[1] * shade,
  paint[2] * shade,
];

interface Leaf {
  foot: readonly [x: number, z: number];
  /** The way it leans, how far from upright its foot does (radians), and how much further it has bent by its tip. */
  way: number;
  leans: number;
  bends: number;
  length: number;
  width: number;
  /** Its rings, from its foot to its tip: how far along, how wide there as a share of `width`, and its paint. */
  rings: readonly { along: number; wide: number; paint: Triple }[];
}

/** A strap that rises from its foot and arches over in one smooth curve. A last ring of no width is a point. */
function addLeaf(mesh: PlantMesh, leaf: Leaf): void {
  const { foot, way, leans, bends, length, width, rings } = leaf;
  const [outX, outZ] = [Math.cos(way), Math.sin(way)];
  let [out, up, along, before] = [0, -0.01, 0, -1];
  for (const ring of rings) {
    const middle = leans + (bends * (along + ring.along)) / 2;
    out += Math.sin(middle) * length * (ring.along - along);
    up += Math.cos(middle) * length * (ring.along - along);
    along = ring.along;
    const half = (width * ring.wide) / 2;
    const [x, z] = [foot[0] + outX * out, foot[1] + outZ * out];
    const facing: Triple = [-outX, 0, -outZ];
    const left = addCorner(mesh, [x - outZ * half, up, z + outX * half], facing, ring.paint);
    if (half > 0) {
      addCorner(mesh, [x + outZ * half, up, z - outX * half], facing, ring.paint);
      if (before >= 0) mesh.triangles.push(before, before + 1, left, left, before + 1, left + 1);
    } else mesh.triangles.push(before, before + 1, left);
    before = left;
  }
}

const SEAGRASS = {
  /** Shoots in a tuft this far across (m), and leaves to a shoot, all from one foot. */
  // (a tuft is wider than its share of a bed, so that tufts run together, and its leaves long enough to
  // arch over into the next: close, short and upright they were "planted seedlings", for as many triangles)
  shoots: 7,
  across: 0.62,
  leaves: [2, 5] as Range,
  lengths: [0.13, 0.33] as Range,
  width: 0.0125,
  leans: [0.05, 0.4] as Range,
  bends: [0.5, 2.1] as Range,
  /** How far along each of a leaf's rings is, and how wide it is there: a strap with a rounded end. */
  rings: [
    [0, 0.8],
    [0.34, 1],
    [0.68, 0.98],
    [0.93, 0.7],
    [1, 0],
  ],
  simplerRings: [
    [0, 0.8],
    [0.6, 1.1],
    [1, 0],
  ],
  // (as the photographs measure them beside their sand: half to two thirds of its red, two thirds
  // to nine tenths of its green, about half of its blue)
  living: [0.31, 0.385, 0.2] as Triple,
  /** An old leaf is olive to brown, and furred over at its end with a pale crust. */
  old: [0.33, 0.31, 0.19] as Triple,
  crust: [0.52, 0.5, 0.42] as Triple,
  oldShare: 0.35,
} as const;

/** A tuft of turtle grass. The simpler one has the same shoots, with half as many leaves, wider and of fewer pieces. */
function seagrass(random: Random, isSimpler: boolean): BufferGeometry {
  const mesh: PlantMesh = { places: [], facings: [], paint: [], triangles: [] };
  for (let shoot = 0; shoot < SEAGRASS.shoots; shoot++) {
    const around = shoot * FULL_TURN * 0.382 + random();
    const out = Math.sqrt((shoot + 0.3) / SEAGRASS.shoots) * (SEAGRASS.across / 2);
    const foot = [Math.cos(around) * out, Math.sin(around) * out] as const;
    const leaves = Math.round(within(random, SEAGRASS.leaves));
    const turned = random() * FULL_TURN;
    for (let leaf = 0; leaf < leaves; leaf++) {
      // (a shoot's leaves stand in two ranks, one to each side by turns, the oldest outermost)
      const outermost = (leaf + 0.5) / leaves;
      const way = turned + (leaf % 2) * (FULL_TURN / 2) + 0.9 * (random() - 0.5);
      const length = within(random, SEAGRASS.lengths) * (1.15 - 0.35 * outermost);
      const leans = mix(SEAGRASS.leans[0], SEAGRASS.leans[1], outermost) + 0.12 * random();
      const bends = within(random, SEAGRASS.bends) * (0.6 + 0.5 * outermost);
      const isOld = outermost > 1 - 1.4 * SEAGRASS.oldShare && random() < 0.75;
      const shade = 0.86 + 0.28 * random();
      const width = SEAGRASS.width * (0.85 + 0.3 * random());
      if (isSimpler && leaf % 2 === 1) continue;
      const paintAt = (along: number): Triple => {
        const lit = shade * mix(0.72, 1.12, along);
        if (!isOld) return shaded(SEAGRASS.living, lit);
        const crusted = Math.max(0, (along - 0.45) / 0.55);
        return shaded(
          [0, 1, 2].map((i) =>
            mix(SEAGRASS.old[i], SEAGRASS.crust[i], crusted),
          ) as unknown as Triple,
          lit,
        );
      };
      addLeaf(mesh, {
        foot,
        way,
        leans,
        bends,
        length,
        width: width * (isSimpler ? 1.7 : 1),
        rings: (isSimpler ? SEAGRASS.simplerRings : SEAGRASS.rings).map(([along, wide]) => ({
          along,
          wide,
          paint: paintAt(along),
        })),
      });
    }
  }
  return finishedPlant(mesh);
}

const HALIMEDA = {
  stems: 13,
  plates: 4,
  /** Each plate's length and width (m): a stem is a chain of them. */
  plate: { long: 0.026, wide: 0.024 },
  paint: [0.36, 0.45, 0.27] as Triple,
  edge: [0.6, 0.66, 0.5] as Triple,
};

/** A cushion of Halimeda: chains of little chalky plates, each turned a little from the last. */
function halimeda(random: Random): BufferGeometry {
  const mesh: PlantMesh = { places: [], facings: [], paint: [], triangles: [] };
  const { long, wide } = HALIMEDA.plate;
  for (let stem = 0; stem < HALIMEDA.stems; stem++) {
    const angle = stem * FULL_TURN * 0.382 + random() * 0.8;
    const outwards = Math.sqrt((stem + 0.5) / HALIMEDA.stems);
    const lean = outwards * 1.05;
    const at = {
      x: Math.cos(angle) * outwards * 0.045,
      y: -0.008,
      z: Math.sin(angle) * outwards * 0.045,
    };
    for (let plate = 0; plate < HALIMEDA.plates; plate++) {
      const way = angle + (random() - 0.5) * 1.1;
      const tipped = lean * (0.75 + 0.5 * random());
      const size = 0.85 + 0.4 * random();
      const out = Math.sin(tipped) * long * size;
      const up = Math.cos(tipped) * long * size;
      const [x, z] = [Math.cos(way), Math.sin(way)];
      const half = (wide * size) / 2;
      const facing: Triple = [-x, 0, -z];
      const shade = 0.6 + (0.45 * plate) / (HALIMEDA.plates - 1) + 0.12 * random();
      // (narrow at its foot, broad across its middle)
      const footCorner = addCorner(
        mesh,
        [at.x, at.y, at.z],
        facing,
        shaded(HALIMEDA.paint, shade * 0.8),
      );
      const middle: Triple = [at.x + x * out * 0.62, at.y + up * 0.62, at.z + z * out * 0.62];
      addCorner(
        mesh,
        [middle[0] - z * half, middle[1], middle[2] + x * half],
        facing,
        shaded(HALIMEDA.edge, shade),
      );
      addCorner(
        mesh,
        [middle[0] + z * half, middle[1], middle[2] - x * half],
        facing,
        shaded(HALIMEDA.edge, shade),
      );
      addCorner(
        mesh,
        [at.x + x * out * 1.1, at.y + up * 1.1, at.z + z * out * 1.1],
        facing,
        shaded(HALIMEDA.edge, shade),
      );
      mesh.triangles.push(
        footCorner,
        footCorner + 2,
        footCorner + 1,
        footCorner + 1,
        footCorner + 2,
        footCorner + 3,
      );
      at.x += x * out;
      at.y += up;
      at.z += z * out;
    }
  }
  return finishedPlant(mesh);
}

const SEA_GRAPES = {
  bunches: 17,
  across: 0.18,
  heights: [0.02, 0.05] as Range,
  thick: 0.0125,
  paint: [0.33, 0.45, 0.12] as Triple,
};

/** Sea grapes: stubby bunches of beads that stand up from runners over the floor, packed into a mat. */
function seaGrapes(random: Random): BufferGeometry {
  const mesh: PlantMesh = { places: [], facings: [], paint: [], triangles: [] };
  const { bunches, across, heights } = SEA_GRAPES;
  const sides = 3;
  for (let bunch = 0; bunch < bunches; bunch++) {
    const out = Math.sqrt((bunch + 0.5) / bunches);
    const way = bunch * FULL_TURN * 0.382 + 0.8 * random();
    // (longer one way than the other, and thinning out at its edge)
    const x = Math.cos(way) * out ** 1.25 * across * 0.62;
    const z = Math.sin(way) * out ** 1.25 * across * 0.4;
    const height = within(random, heights) * mix(1.15, 0.7, out);
    const thick = SEA_GRAPES.thick * (0.8 + 0.5 * random());
    const shade = 0.75 + 0.45 * random();
    const turned = random() * FULL_TURN;
    const top = addCorner(
      mesh,
      [x + 0.01 * (random() - 0.5), height, z + 0.01 * (random() - 0.5)],
      UPWARDS,
      shaded(SEA_GRAPES.paint, 1.4 * shade),
    );
    // (as thick as its beads from its foot to near its top, where it is rounded off)
    for (const { up, reach, light } of [
      { up: 0.68, reach: 1, light: 1 },
      { up: -0.1, reach: 0.8, light: 0.42 },
    ]) {
      for (let side = 0; side < sides; side++) {
        const angle = turned + (side * FULL_TURN) / sides + up;
        const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
        addCorner(
          mesh,
          [x + outX * thick * reach, height * up, z + outZ * thick * reach],
          [outX * 2, 0, outZ * 2],
          shaded(SEA_GRAPES.paint, light * shade * (0.8 + 0.35 * random())),
        );
      }
    }
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      const [a, b] = [top + 1 + side, top + 1 + next];
      mesh.triangles.push(top, b, a, a, b, a + sides, b, b + sides, a + sides);
    }
  }
  return finishedPlant(mesh);
}

const BROWN_WEED = {
  stalks: 7,
  /** Whorls of blades up a stalk, and blades to a whorl. */
  whorls: 5,
  blades: 3,
  heights: [0.1, 0.2] as Range,
  blade: { long: 0.034, wide: 0.022 },
  paint: [0.33, 0.23, 0.1] as Triple,
  edge: [0.55, 0.41, 0.18] as Triple,
};

/** Turbinaria: a clump of stalks, each packed from foot to top with stiff blades, broad at their ends and ragged there. */
function brownWeed(random: Random): BufferGeometry {
  const mesh: PlantMesh = { places: [], facings: [], paint: [], triangles: [] };
  const { long, wide } = BROWN_WEED.blade;
  for (let stalk = 0; stalk < BROWN_WEED.stalks; stalk++) {
    const angle = stalk * FULL_TURN * 0.382 + random() * 0.7;
    const outwards = Math.sqrt((stalk + 0.4) / BROWN_WEED.stalks);
    const height = within(random, BROWN_WEED.heights) * mix(1.1, 0.7, outwards);
    const foot = 0.045 * outwards;
    const lean = 0.55 * outwards;
    const at = (along: number): Triple => {
      const out = foot + height * lean * along;
      return [Math.cos(angle) * out, height * along - 0.015, Math.sin(angle) * out];
    };
    addLeaf(mesh, {
      foot: [Math.cos(angle) * foot, Math.sin(angle) * foot],
      way: angle,
      leans: Math.atan(lean),
      bends: 0,
      length: height * 0.95,
      width: 0.009,
      rings: [
        { along: 0, wide: 1, paint: shaded(BROWN_WEED.paint, 0.5) },
        { along: 1, wide: 0.5, paint: BROWN_WEED.paint },
      ],
    });
    for (let whorl = 0; whorl < BROWN_WEED.whorls; whorl++) {
      const along = (whorl + 0.7) / BROWN_WEED.whorls;
      const stem = at(along);
      for (let blade = 0; blade < BROWN_WEED.blades; blade++) {
        const way = (blade * FULL_TURN) / BROWN_WEED.blades + whorl * 1.1 + random() * 0.6;
        const [x, z] = [Math.cos(way), Math.sin(way)];
        const size = mix(1.1, 0.75, along) * (0.8 + 0.4 * random());
        const rise = (0.35 + 0.6 * along) * long * size;
        const half = (wide * size) / 2;
        const shade = mix(0.45, 1.15, along) * (0.85 + 0.3 * random());
        const facing: Triple = [x * 0.6, 0, z * 0.6];
        const end: Triple = [stem[0] + x * long * size, stem[1] + rise, stem[2] + z * long * size];
        const first = addCorner(mesh, stem, facing, shaded(BROWN_WEED.paint, shade * 0.7));
        addCorner(
          mesh,
          [end[0] - z * half, end[1], end[2] + x * half],
          facing,
          shaded(BROWN_WEED.edge, shade),
        );
        addCorner(
          mesh,
          [end[0] + z * half, end[1] + 0.006, end[2] - x * half],
          facing,
          shaded(BROWN_WEED.edge, shade),
        );
        mesh.triangles.push(first, first + 2, first + 1);
      }
    }
  }
  return finishedPlant(mesh);
}

export interface SeaPlantShapes {
  shape: BufferGeometry;
  /** For a kind that is seen from far off: the same plant of fewer, wider leaves. */
  simpler?: BufferGeometry;
}

export function createSeaPlantShapes(
  randomStream: RandomStreams,
): Record<SeaPlantKind, SeaPlantShapes> {
  const stream = (kind: SeaPlantKind) => randomStream(`sea plant shape ${kind}`);
  return {
    seagrass: {
      shape: seagrass(stream('seagrass'), false),
      simpler: seagrass(stream('seagrass'), true),
    },
    halimeda: { shape: halimeda(stream('halimeda')) },
    seaGrapes: { shape: seaGrapes(stream('seaGrapes')) },
    brownWeed: { shape: brownWeed(stream('brownWeed')) },
  };
}
