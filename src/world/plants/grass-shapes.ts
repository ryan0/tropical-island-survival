import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  MeshLambertMaterial,
  type IUniform,
} from 'three';
import { FULL_TURN, type Triple } from '../../core/maths';
import { createRandomStreams } from '../../core/random';
import { changingPlacesNear, type ChangesPlaces } from '../dissolving';
import { keepCoverageFarOff } from './cut-out-mipmaps';
import { BLADE_STRIPS, BLADES_PICTURE_DARKER_BY, STRIP_SHARE_WORN } from './grass-blades';
import type { CrossedCards, Tussock } from './grass-config';
import { lightLeavesFromBothSides } from './leaf-light';
import { EDGE_OF, smoothEdged } from './smooth-edges';
import { blownBy } from './wind-in-plants';

/** Which way each of so many crossed cards runs from the middle to its right edge (radians, from x towards z). */
export function cardDirections(count: number): number[] {
  return Array.from({ length: count }, (_, card) => (card * Math.PI) / count + 0.3);
}

/** Flat cards, four corners each in turn from the picture's bottom left, lit as the ground they stand on is. */
function createCards(
  cards: readonly { corners: readonly Triple[]; left: number; right: number }[],
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const corners: number[] = [];
  for (const [card, { corners: four, left, right }] of cards.entries()) {
    for (const corner of four) positions.push(...corner);
    uvs.push(left, 0, right, 0, right, 1, left, 1);
    // Pointing up, not out of the card: a tuft takes the light as the ground it grows from does.
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    // Each card is one face, seen from both sides: the material is two-sided and lit the same on each.
    const first = card * 4;
    corners.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setIndex(corners);
  return shape;
}

function uprightCard(direction: number, width: number, height: number): Triple[] {
  const x = (Math.cos(direction) * width) / 2;
  const z = (Math.sin(direction) * width) / 2;
  return [
    [-x, 0, -z],
    [x, 0, z],
    [x, height, z],
    [-x, height, -z],
  ];
}

/** Upright cards crossed at the middle, standing on y = 0, each bearing the whole picture. */
export function createCrossedCards({ count, width, height }: CrossedCards): BufferGeometry {
  return createCards(
    cardDirections(count).map((direction) => ({
      corners: uprightCard(direction, width, height),
      left: 0,
      right: 1,
    })),
  );
}

/** How high over the ground a tussock's lying card is (m): over the sand where that is not quite level. */
const LYING_CARD_HEIGHT = 0.05;

/**
 * A tussock's cards: so many upright, crossed at its middle, and one lying on the ground, which
 * has the blades that lie out over the sand. Each bears its own part of the picture, the
 * upright ones' in turn from the left and the lying one's last (grass-pictures.ts,
 * `drawTussockOnCards`).
 */
export function createTussocksCards({ count, width, height }: CrossedCards): BufferGeometry {
  const share = 1 / (count + 1);
  const half = width / 2;
  return createCards([
    ...cardDirections(count).map((direction, card) => ({
      corners: uprightCard(direction, width, height),
      left: card * share,
      right: (card + 1) * share,
    })),
    {
      corners: [
        [-half, LYING_CARD_HEIGHT, half],
        [half, LYING_CARD_HEIGHT, half],
        [half, LYING_CARD_HEIGHT, -half],
        [-half, LYING_CARD_HEIGHT, -half],
      ],
      left: count * share,
      right: 1,
    },
  ]);
}

// A blade is a ribbon of four lengths, its rings closer at its foot, where it leaves its sheath,
// than at its tip. It is lance-shaped: half as wide at its foot as where it is widest, a third
// to a half of the way up, and from there to a point. (Widest at its foot and narrowing evenly,
// it was a spike.)
const BLADE_RINGS_AT = [0, 0.2, 0.45, 0.75, 1];
const BLADE_FOOT_SHARE = 0.45;
const BLADE_TIP_SHARE = 0.04;
const BLADE_WIDEST_AT = { least: 0.3, spread: 0.2 };
// (it stands without its cards near the eye, with sand and not a card behind its feet: at two
// fifths, its green blades were black at the foot)
const BLADE_FOOT_SHADE = 0.66;
// How far a blade faces as it leans, the rest of the way as the ground does. (Half and half,
// alone on the sand, the blades on the side away from the sun were black; at two fifths they
// were "bottle-green, near black in shade" beside cards that are lit as the ground is.)
const FACES_AS_IT_LEANS = 0.25;
// A dead blade is so much narrower than a living one, and curls over so much more: it has
// dried and rolled. (Of a living blade's shape it was "a cream-white paper strip".)
const A_DEAD_BLADE = { narrower: 0.62, curlsMore: 1.7 } as const;
// A blade's length is its tussock's height times this: the least, and so much more for the
// longest, most of them nearer the least. ("Stiff straight spokes of nearly one length, like a
// yucca or a sea urchin", where the real ones are "very unequal... long blades arching over and
// trailing on the sand".)
// (With most of them short, a tussock of as many blades was "meagre... far too few blades".)
const BLADE_LENGTHS = { least: 0.5, more: 0.95, mostlyShort: 1.25 } as const;
// The heart of a tussock: old thatch, brown and dark, packed over a low mound of it so many
// corners round, this share of the foot across and of the tussock's height high.
// (Browner and lighter, and the mound two thirds as wide, the heart was "rust-orange where the
// photographs show dark grey-brown" and "ground shows through".)
const HEART = {
  tint: [0.84, 0.76, 0.68],
  light: 0.44,
  mound: { corners: 8, across: 1, high: 0.1 },
} as const;
// From its foot to its tip a living blade turns about its own length by up to this either way
// (radians), and a dead one by up to this: a dead blade is twisted, and a living one is seldom
// quite flat to the eye.
const BLADE_TWISTS = { living: 1.2, dead: 5 };
// (how far a blade's facing follows its twist: at 1, one edge on to the sun would be black)
const TWIST_SHOWS_IN_ITS_LIGHT = 0.5;
const WHITE = [1, 1, 1] as const;
// (the tussocks' blades are placed by a stream of their own: the grass's one stream goes on as it did)
const tussockStreams = createRandomStreams(718293645);

function bladesWidthAt(along: number, widestAt: number): number {
  if (along <= widestAt) {
    return BLADE_FOOT_SHARE + (1 - BLADE_FOOT_SHARE) * Math.sin(((along / widestAt) * Math.PI) / 2);
  }
  return Math.max(BLADE_TIP_SHARE, 1 - ((along - widestAt) / (1 - widestAt)) ** 2);
}

/**
 * A tussock of bunchgrass, standing on y = 0 in the room the tuft's cards take: a low dome,
 * wider than it is tall. Its blades rise from a foot a hand or two across at every angle from
 * upright to lying out on the sand, the upright ones the shorter, and arch over; some are
 * kinked; the lower and the further out a blade lies the likelier it is dead and the colour of
 * straw; dead stems stand grey in its middle; and short dead blades lie out flat round its foot,
 * its thatch. (A mat drawn under it as one flat shape was a sheet of green paper.) On some kinds
 * stalks end in a seed head. Each blade wears the picture of a real one (grass-blades.ts), a
 * living blade a living one's and a dead blade a dead one's; its corners carry its shade alone.
 *
 * (It was a vase: a few dozen broad straight green blades up and out from one point, the same on
 * every beach. "Every tuft is the same neat all-green shuttlecock... with clean sand right up
 * to its foot", where the real tussock is "two to three times wider than tall", "hundreds of"
 * blades "at every angle from upright to lying on the sand", "a third of the plant to all of
 * it" straw, on "a broad dark mat of thatch": a critic shown both, 8 December 2026.)
 */
export function createTussock(kind: string, cards: CrossedCards, tussock: Tussock): BufferGeometry {
  const random = tussockStreams(kind);
  const positions: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const uvs: number[] = [];
  const corners: number[] = [];
  const reach = cards.width / 2;
  const footAcross = tussock.footAcross * cards.width;
  const lengths = BLADE_RINGS_AT.length - 1;
  const pick = (strips: readonly number[]) => strips[Math.floor(random() * strips.length)];

  function addBlade(as: 'blade' | 'stalk' | 'thatch' | 'dead stem' | 'heart'): void {
    const isStalk = as === 'stalk';
    const isThatch = as === 'thatch';
    const isDeadStem = as === 'dead stem';
    // (the heart: short dead blades packed in its middle at every angle, old and dark)
    const isHeart = as === 'heart';
    let way = random() * FULL_TURN;
    // From upright: a stalk stands, and a dead stem nearly; a blade leans out, as many of them
    // far as a little; the thatch lies out nearly flat.
    const leans = isStalk
      ? random() * 0.25
      : isDeadStem
        ? 0.1 + 0.5 * random()
        : isThatch
          ? 1.15 + 0.4 * random()
          : isHeart
            ? 0.15 + 1.1 * random()
            : 0.12 + tussock.liesOut * random() ** 0.85;
    const lyingOut = Math.min(1, leans / 1.4);
    const longer = BLADE_LENGTHS.least + BLADE_LENGTHS.more * random() ** BLADE_LENGTHS.mostlyShort;
    // (an upright blade is the shorter: so the tussock is a dome and not a vase. Its blades
    // most of them short and a few thrown far out, from several shoots and longer to one side,
    // were tried for raggedness and passed over blind in five pairs of five: with fewer long
    // blades to fill it a tussock was "a few broad, stiff blades... small agaves".)
    const length =
      cards.height *
      (isStalk
        ? 1.05
        : isDeadStem
          ? 0.45 + 0.3 * random()
          : isThatch
            ? 0.3 + 0.35 * random()
            : isHeart
              ? 0.16 + 0.24 * random()
              : longer * (0.62 + 0.38 * lyingOut));
    const isDead =
      isThatch ||
      isDeadStem ||
      isHeart ||
      (!isStalk && random() < tussock.deadShare * (0.45 + 1.1 * lyingOut));
    // (a long blade arches the further, down to the sand, and a dead one curls)
    const bendsOver =
      isStalk || isDeadStem
        ? 0.15
        : tussock.bendsOver *
          (0.5 + random()) *
          (as === 'blade' ? 0.6 + 0.5 * longer : 1) *
          (isDead ? A_DEAD_BLADE.curlsMore : 1);
    // (the thatch and the dead stems are old and greyed)
    const light =
      BLADES_PICTURE_DARKER_BY *
      (0.82 + random() * 0.34) *
      (isThatch ? 0.8 : isDeadStem ? 0.72 : isHeart ? HEART.light : 1);
    const width =
      (isStalk || isDeadStem ? 0.4 : 0.6 + random() * 0.6) *
      (isDead && !isHeart ? A_DEAD_BLADE.narrower : 1) *
      tussock.bladeWidth;
    const tint = isHeart ? HEART.tint : WHITE;
    const strip =
      isStalk || isDeadStem
        ? BLADE_STRIPS.sheath
        : pick(isDead ? BLADE_STRIPS.dead : BLADE_STRIPS.living);
    const widestAt = BLADE_WIDEST_AT.least + BLADE_WIDEST_AT.spread * random();
    const twists = (random() * 2 - 1) * (isDead ? BLADE_TWISTS.dead : BLADE_TWISTS.living);
    // (a tussock is many shoots side by side: its blades rise from a foot a hand or two across)
    const fromMiddle = Math.sqrt(random()) * (isStalk ? 0.2 : 0.5) * footAcross;
    const footWay = random() * FULL_TURN;
    let x = Math.cos(footWay) * fromMiddle;
    let y = 0;
    let z = Math.sin(footWay) * fromMiddle;
    const kinksAt = !isStalk && random() < tussock.kinked ? 1 + Math.floor(random() * 2) : -1;
    const first = positions.length / 3;
    for (let ring = 0; ring <= lengths; ring++) {
      const along = BLADE_RINGS_AT[ring];
      const runsFor = ring < lengths ? BLADE_RINGS_AT[ring + 1] - along : 0;
      const slope = Math.min(1.9, leans + bendsOver * (along + runsFor / 2) ** 1.5);
      // (a stalk and a dead stem are of one width to their ends)
      const half =
        (width / 2) * (isStalk || isDeadStem ? 1 - 0.5 * along : bladesWidthAt(along, widestAt));
      const shade = light * (BLADE_FOOT_SHADE + (1 - BLADE_FOOT_SHADE) * Math.sqrt(along));
      // The blade's own frame here: the way it runs, and square to that, level and upward.
      const runs = Math.min(slope, Math.PI / 2);
      const levelX = -Math.sin(way);
      const levelZ = Math.cos(way);
      const upwardX = -Math.cos(runs) * Math.cos(way);
      const upwardY = Math.sin(runs);
      const upwardZ = -Math.cos(runs) * Math.sin(way);
      const turned = twists * along;
      const acrossX = levelX * Math.cos(turned) + upwardX * Math.sin(turned);
      const acrossY = upwardY * Math.sin(turned);
      const acrossZ = levelZ * Math.cos(turned) + upwardZ * Math.sin(turned);
      for (const side of [-1, 1]) {
        positions.push(
          x + acrossX * half * side,
          Math.max(0.004, y + acrossY * half * side),
          z + acrossZ * half * side,
        );
        // (each blade faces as it leans: an upright one out from the tussock, one lying out
        // the sky; half way to the ground's own facing, so that a tussock has a lit side and
        // a shaded one and is not cut paper. Lit as the ground alone, every blade was "one
        // even tone". And as it twists it faces a little aside, so that one blade is not of
        // one light from foot to tip.)
        const upright = Math.cos(runs);
        const aside = Math.sin(turned) * TWIST_SHOWS_IN_ITS_LIGHT;
        normals.push(
          Math.cos(way) * upright * FACES_AS_IT_LEANS + levelX * aside,
          1 - FACES_AS_IT_LEANS + FACES_AS_IT_LEANS * Math.sin(runs),
          Math.sin(way) * upright * FACES_AS_IT_LEANS + levelZ * aside,
        );
        colours.push(shade * tint[0], shade * tint[1], shade * tint[2]);
        uvs.push((strip + 0.5 + (side * STRIP_SHARE_WORN) / 2) / BLADE_STRIPS.across, along);
      }
      if (ring === lengths) break;
      // (a kinked blade turns aside and down where it has broken)
      if (ring === kinksAt) way += (random() - 0.5) * 1.6;
      const kinked = ring >= kinksAt && kinksAt >= 0 ? 0.5 : 0;
      const goes = Math.min(1.9, slope + kinked);
      const out = Math.min(reach, Math.sin(goes) * length * runsFor);
      x += Math.cos(way) * out;
      z += Math.sin(way) * out;
      y = Math.max(0.015, y + Math.cos(goes) * length * runsFor);
      const at = first + ring * 2;
      corners.push(at, at + 1, at + 3, at, at + 3, at + 2);
    }
    if (!isStalk) return;
    // A seed head: a narrow diamond at the stalk's tip.
    const head = positions.length / 3;
    const size = tussock.seedHead;
    const acrossX = -Math.sin(way);
    const acrossZ = Math.cos(way);
    positions.push(x, y - size, z, x + acrossX * size * 0.22, y, z + acrossZ * size * 0.22);
    positions.push(x, y + size * 3, z, x - acrossX * size * 0.22, y, z - acrossZ * size * 0.22);
    for (let corner = 0; corner < 4; corner++) {
      normals.push(0, 1, 0);
      colours.push(light * 1.05, light * 1.05, light);
      uvs.push((BLADE_STRIPS.sheath + 0.5) / BLADE_STRIPS.across, 0.5);
    }
    corners.push(head, head + 1, head + 2, head, head + 2, head + 3);
  }

  /** The low mound of old thatch its heart stands on: sand showed "through the middle" of a tussock of blades alone. */
  function addMound(): void {
    const { corners: round, across, high } = HEART.mound;
    const middle = positions.length / 3;
    const light = BLADES_PICTURE_DARKER_BY * HEART.light * 0.8;
    const put = (x: number, y: number, z: number, along: number): void => {
      positions.push(x, y, z);
      normals.push(0, 1, 0);
      colours.push(light * HEART.tint[0], light * HEART.tint[1], light * HEART.tint[2]);
      uvs.push((BLADE_STRIPS.dead[0] + 0.5) / BLADE_STRIPS.across, along);
    };
    put(0, high * cards.height, 0, 0.5);
    for (let corner = 0; corner < round; corner++) {
      const way = (corner / round) * FULL_TURN;
      const out = (across * footAcross * (0.8 + 0.4 * random())) / 2;
      put(Math.cos(way) * out, 0.004, Math.sin(way) * out, 0.2 + 0.6 * random());
      corners.push(middle, middle + 1 + ((corner + 1) % round), middle + 1 + corner);
    }
  }

  for (let blade = 0; blade < tussock.blades; blade++) addBlade('blade');
  for (let stem = 0; stem < tussock.deadStems; stem++) addBlade('dead stem');
  for (let stalk = 0; stalk < tussock.stalks; stalk++) addBlade('stalk');
  for (let blade = 0; blade < tussock.thatch; blade++) addBlade('thatch');
  for (let blade = 0; blade < tussock.heart; blade++) addBlade('heart');
  if (tussock.heart > 0) addMound();

  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setIndex(corners);
  return shape;
}

/** How far a blade's tip a metre up is laid over by a full wind, for a grass whose `sway` is 1 (m). */
const GIVES_BEFORE_THE_WIND = 3.4;

/**
 * Each tuft is laid over down the wind, all by the one gust that goes through the trees, and
 * trembles on a beat of its own, set by where it stands. The bend grows with the square of the
 * height, so the foot stays put and the tips move most; and a blade laid over reaches less high.
 * (Each swung to and fro across itself, and no tuft the way of its neighbour: none leant, and a
 * gust was never seen to pass over them.)
 */
function swayInTheWind(sway: number): string {
  return `#include <begin_vertex>
#ifdef USE_INSTANCING
 vec2 tuftAt = instanceMatrix[3].xz;
 mat3 tuftLies = mat3( instanceMatrix );
 vec3 laidOver = ( laidOverAt( tuftAt, dot( tuftAt, vec2( 0.35, 0.27 ) ) * 6.0 ) * tuftLies ) * ( inversesqrt( dot( tuftLies[0], tuftLies[0] ) ) * position.y * position.y * ${(GIVES_BEFORE_THE_WIND * sway).toFixed(3)} );
 transformed += laidOver;
 transformed.y -= 0.5 * dot( laidOver, laidOver ) / max( position.y, 0.05 );
#endif`;
}

/** A tuft is drawn where its picture is more opaque than this. */
const TUFT_CUTOFF = 0.45;

/**
 * The material of one kind of tuft: its picture, cut out where the picture is clear, lit the same
 * from both sides and bent by the wind. `name` must differ for each kind (leaf-light.ts says
 * why). `uniforms` are the ones every shader shares, read when the tuft is first drawn.
 *
 * With `givesWay`, a tuft's cards give way as the eye comes near to its tussock of blades
 * (`createSwayingBlades`, which is given the same).
 */
export function createSwayingMaterial(
  picture: HTMLCanvasElement,
  sway: number,
  name: string,
  uniforms: Record<string, IUniform>,
  givesWay: ChangesPlaces | null = null,
): MeshLambertMaterial {
  const map = new CanvasTexture(picture);
  // (a tuft's blades are a dot or two across in its picture: coloured to their edges)
  keepCoverageFarOff(map, TUFT_CUTOFF, true);
  const material = lightLeavesFromBothSides(
    smoothEdged(
      new MeshLambertMaterial({ map, alphaTest: TUFT_CUTOFF, side: DoubleSide }),
      EDGE_OF.aLeaflet,
    ),
    name,
  );
  const lightLeaves = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    lightLeaves(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      swayInTheWind(sway),
    );
    blownBy(shader, uniforms);
  };
  if (givesWay !== null) changingPlacesNear(material, 'further', givesWay);
  return material;
}

/**
 * The material of a tussock's blades (`createTussock`): the picture of real blades in the
 * grass's colours (`bladesInItsColours`), lit the same from both sides and bent by the wind as
 * the tuft's cards are. `name` must differ for each kind.
 */
export function createSwayingBlades(
  picture: HTMLCanvasElement,
  sway: number,
  name: string,
  uniforms: Record<string, IUniform>,
  /** Where it takes the place of the tuft's cards. */
  takesTheirPlace: ChangesPlaces,
): MeshLambertMaterial {
  const material = lightLeavesFromBothSides(
    new MeshLambertMaterial({
      map: new CanvasTexture(picture),
      vertexColors: true,
      side: DoubleSide,
    }),
    name,
  );
  const lightLeaves = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    lightLeaves(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      swayInTheWind(sway),
    );
    blownBy(shader, uniforms);
  };
  changingPlacesNear(material, 'nearer', takesTheirPlace);
  return material;
}
