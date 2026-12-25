import { BufferGeometry, Float32BufferAttribute } from 'three';
import { FULL_TURN, GOLDEN_ANGLE, type Triple } from '../../core/maths';
import { createRandomStreams, type Random } from '../../core/random';
import { addPlain, plainSpotOf } from './plain-patch';
import { addLeaf, type Gathered, type RosetteLeaf } from './rosette-leaf';

// A rosette of a plant's own leaves round a twig's end, for the rosettes within a few metres of
// the eye (near-instances.ts draws it there over the plant's own shape) and, laid open, for the
// picture its card bears further off (rosette-pictures.ts). Each leaf is a shape of its own, bent
// along its length and folded a little along its midrib, and its outline is the outline of the
// leaf in the photograph its face is read from: there is no cut-out edge to show its dots, and
// each leaf takes the light as it faces. What a kind's leaf is, is in its own file
// (naupaka-leaves.ts, heliotrope-leaves.ts).

/** A leaf's green, so much warmer than its kind's (cooler, below 0). */
export const ofItsOwnGreen = (warmer: number): Triple => [1 + warmer, 1 + warmer * 0.3, 1 - warmer];

/**
 * An old leaf hangs so much lower than its fellows (radians), under the whorl, as it does the week
 * before it falls. (Held up among them it was a yellow tongue out of every fourth rosette alike.)
 */
export const AN_OLD_LEAF_HANGS = 1.15;

/**
 * One leaf's green against the next: warmer or cooler by up to this (red and blue the other way
 * about), and lighter or darker. A photograph's leaves are of every age, from a young yellow-green
 * to an old dark one, and ours were all one paint.
 */
export const LEAVES_DIFFER = { warmth: 0.08, lightness: 0.12 };

/** How many shapes of rosette a kind has: one for each of a leaf atlas's four sprigs. */
export const ROSETTE_SHAPES = 4;

const rosetteStreams = createRandomStreams(192837465);

/** The shoot a spray's leaves stand along: a strip seen from above and below, and one seen from the side. */
function addShoot(
  gathered: Gathered,
  { from, to, twig }: NonNullable<RosetteLeaf['alongAShoot']>,
  readAt: readonly [number, number],
): void {
  const thick = 0.022;
  const foot = from - 0.12;
  const strips: readonly (readonly [across: Triple, normal: Triple])[] = [
    [
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [0, 0, 1],
    ],
  ];
  for (const [across, normal] of strips) {
    const corner = (along: number, side: number, share: number): [Triple, Triple] => [
      [along, across[1] * thick * side * share - 0.01, across[2] * thick * side * share],
      twig,
    ];
    addPlain(
      gathered,
      [corner(foot, -1, 1), corner(foot, 1, 1), corner(to, 1, 0.5)],
      normal,
      readAt,
    );
    addPlain(
      gathered,
      [corner(foot, -1, 1), corner(to, 1, 0.5), corner(to, -1, 0.5)],
      normal,
      readAt,
    );
  }
}

/**
 * A rosette of leaves round an upright stalk's end, its middle at the origin: the longest leaf is
 * one long, so a rosette drawn at a size is about that far across from middle to leaf tip.
 * `isLaidOpen` gives the same leaves pressed nearly flat, for the rosette's picture. `adorn` adds
 * what else the rosette bears, its flowers or its fruit, after the leaves.
 */
export function createRosette(
  kind: RosetteLeaf,
  which: number,
  isLaidOpen: boolean,
  adorn?: (gathered: Gathered, which: number, random: Random) => void,
): BufferGeometry {
  const rises = isLaidOpen ? kind.laidOpen.rises : kind.rises;
  const bends = isLaidOpen ? kind.laidOpen.bendsBack : 1;
  const shades = isLaidOpen ? (kind.laidOpen.shades ?? kind.shades) : kind.shades;
  const wide = isLaidOpen ? (kind.laidOpen.narrower ?? 1) : 1;
  const drawnKind =
    wide === 1
      ? kind
      : { ...kind, outline: kind.outline.map(([along, edge]) => [along, edge * wide] as const) };
  const random = rosetteStreams(`${kind.name}, ${which}`);
  // (and how its leaves differ from another stream, so that they stand where they stood)
  const differs = rosetteStreams(`${kind.name}, ${which}, how its leaves differ`);
  const upTo = (most: number) => (differs() * 2 - 1) * most;
  const gathered: Gathered = { positions: [], uvs: [], normals: [], colours: [] };
  const shoot = kind.alongAShoot;
  for (let leaf = 0; leaf < kind.leaves; leaf++) {
    const outward = leaf / (kind.leaves - 1);
    const mixed = ([inner, outer]: readonly [number, number]) => inner + (outer - inner) * outward;
    const toOneSide = leaf % 2 === 0 ? 1 : -1;
    // (the leaf's own numbers, drawn in the order they always were)
    const round = random();
    const rise = mixed(rises) + (random() - 0.5) * 0.4;
    const length = mixed(kind.lengths) * (0.8 + random() * 0.4);
    const bendsBack = mixed(kind.bendsBack) * (0.5 + random()) * bends;
    const shade = mixed(shades) + (random() - 0.5) * 0.08;
    const isOld = outward > 0.6 && random() < kind.yellowed.share;
    const goes = leaf * GOLDEN_ANGLE + (round - 0.5) * 0.55;
    const clasps = isLaidOpen ? undefined : kind.claspsItsShoot;
    const offTheShoot = clasps === undefined ? 0 : mixed(clasps.out);
    const inAWhorl: Triple = [
      Math.cos(goes) * offTheShoot,
      clasps === undefined ? 0 : -clasps.down * outward,
      Math.sin(goes) * offTheShoot,
    ];
    addLeaf(
      drawnKind,
      gathered,
      // (along a shoot, each to a side of its own and any way from nearly along it to as far
      // round as the splay: evenly fanned, a spray was "a hand", a schefflera's leaf)
      shoot === undefined ? goes : toOneSide * shoot.splay * (0.18 + 0.82 * round),
      isOld && !isLaidOpen ? rise - AN_OLD_LEAF_HANGS : rise,
      length,
      bendsBack,
      // (the young leaves in the middle are the lightest: pale, tight, standing up)
      shade * (1 + upTo(LEAVES_DIFFER.lightness)),
      isOld ? kind.yellowed.tint : ofItsOwnGreen(upTo(LEAVES_DIFFER.warmth)),
      shoot === undefined ? inAWhorl : [shoot.to + (shoot.from - shoot.to) * outward, 0, 0],
      {
        sways: upTo(kind.differs.sways),
        rolls: upTo(kind.differs.rolls),
        waves: kind.differs.waves * (0.4 + 0.6 * differs()),
        wavesFrom: differs() * FULL_TURN,
      },
    );
  }
  if (shoot !== undefined) addShoot(gathered, shoot, plainSpotOf(kind.picture));
  // (after the leaves, so that they are the leaves they were before there were flowers)
  adorn?.(gathered, which, random);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(gathered.positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(gathered.uvs, 2));
  shape.setAttribute('normal', new Float32BufferAttribute(gathered.normals, 3));
  shape.setAttribute('color', new Float32BufferAttribute(gathered.colours, 3));
  return shape;
}
