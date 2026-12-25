import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN } from '../../core/maths';
import { createRandomStreams } from '../../core/random';
import { BLADE_STRIPS, BLADES_PICTURE_DARKER_BY, STRIP_SHARE_WORN } from './grass-blades';
import type { CrossedCards, Tussock } from './grass-config';
import { chooseBlade, HEART, type Blade, type BladeKind } from './tussocks-blades';

// A tussock of grass as its blades stand, for the nearest of it; further off it is crossed cards
// (grass-cards.ts).

// A blade is a ribbon of four lengths, its rings closer at its foot, where it leaves its sheath,
// than at its tip. It is lance-shaped: half as wide at its foot as where it is widest, a third
// to a half of the way up, and from there to a point. (Widest at its foot and narrowing evenly,
// it was a spike.)
const BLADE_RINGS_AT = [0, 0.2, 0.45, 0.75, 1];
const BLADE_FOOT_SHARE = 0.45;
const BLADE_TIP_SHARE = 0.04;

// (it stands without its cards near the eye, with sand and not a card behind its feet: at two
// fifths, its green blades were black at the foot)
const BLADE_FOOT_SHADE = 0.66;
// How far a blade faces as it leans, the rest of the way as the ground does. (Half and half,
// alone on the sand, the blades on the side away from the sun were black; at two fifths they
// were "bottle-green, near black in shade" beside cards that are lit as the ground is.)
const FACES_AS_IT_LEANS = 0.25;

// (how far a blade's facing follows its twist: at 1, one edge on to the sun would be black)
const TWIST_SHOWS_IN_ITS_LIGHT = 0.5;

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

  /** Adds a blade. Gives where it ends, and the way it goes there. */
  function addBlade(blade: Blade): { x: number; y: number; z: number; way: number } {
    const { leans, bendsOver, length, width, widestAt, twists, kink, light, tint, strip } = blade;
    let { way } = blade;
    let { x, z } = blade.foot;
    let y = 0;
    const first = positions.length / 3;
    for (let ring = 0; ring <= lengths; ring++) {
      const along = BLADE_RINGS_AT[ring];
      const runsFor = ring < lengths ? BLADE_RINGS_AT[ring + 1] - along : 0;
      const slope = Math.min(1.9, leans + bendsOver * (along + runsFor / 2) ** 1.5);
      const half =
        (width / 2) * (widestAt === null ? 1 - 0.5 * along : bladesWidthAt(along, widestAt));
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
      if (ring === kink?.at) way += kink.turnsAside;
      const kinked = kink !== null && ring >= kink.at ? 0.5 : 0;
      const goes = Math.min(1.9, slope + kinked);
      const out = Math.min(reach, Math.sin(goes) * length * runsFor);
      x += Math.cos(way) * out;
      z += Math.sin(way) * out;
      y = Math.max(0.015, y + Math.cos(goes) * length * runsFor);
      const at = first + ring * 2;
      corners.push(at, at + 1, at + 3, at, at + 3, at + 2);
    }
    return { x, y, z, way };
  }

  /** A stalk, and at its tip a seed head: a narrow diamond. */
  function addStalk(stalk: Blade): void {
    const { x, y, z, way } = addBlade(stalk);
    const { light } = stalk;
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

  const choose = (kind: BladeKind) => chooseBlade(kind, random, cards, tussock, footAcross);
  for (let blade = 0; blade < tussock.blades; blade++) addBlade(choose('blade'));
  for (let stem = 0; stem < tussock.deadStems; stem++) addBlade(choose('dead stem'));
  for (let stalk = 0; stalk < tussock.stalks; stalk++) addStalk(choose('stalk'));
  for (let blade = 0; blade < tussock.thatch; blade++) addBlade(choose('thatch'));
  for (let blade = 0; blade < tussock.heart; blade++) addBlade(choose('heart'));
  if (tussock.heart > 0) addMound();

  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  shape.setIndex(corners);
  return shape;
}
