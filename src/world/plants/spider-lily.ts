import { FULL_TURN, GOLDEN_ANGLE, mix, type Triple } from '../../core/maths';
import type { Random } from '../../core/random';
import type { PlantModel } from './plant-shape';
import { createTriangles, type Corner, type Triangles } from './plant-triangles';
import { addFlowerHead } from './spider-lily-flowers';
import { IN_THE_PICTURE } from './spider-lily-picture';
import { addStrapLeaf, addStrapStem, createLeafRandom } from './strap-leaves';

// The spider lily (Crinum asiaticum; docs/ISLET.md): a fountain of broad strap leaves as long as
// an arm, from a neck as thick as a wrist. The young leaves in its middle stand nearly upright;
// the rest lean out all round and arch over, each a channel along its midrib; the oldest lie on
// the ground and turn yellow and brown. A grown one carries a head of white flowers on a stalk
// among its leaves. Its leaves are cut from a photograph (pictures/crinum.webp).
// (It was a low star of plain green blades with a sparkle on a stick: "an agave".)

const LILY = {
  /** Its neck, the bases of its leaves wrapped together: how tall, and its radius at the ground and at its top (m). */
  // (short, and the pale tan of old leaf bases: tall and green it was "a fan on a post". A
  // forearm tall since its leaves spring from all along it, the outer ones from low down: from
  // one point at the ground they were "a spearhead" each, and the plant knee high.)
  neck: { height: 0.23, radius: [0.105, 0.085], sides: 8 },
  /**
   * What the neck's colour is multiplied by, where so high (m) and so thick beside its own
   * thickness: dry brown sheaths about its foot, paler and greener up to where its leaves part.
   * (One yellow-green from end to end, it was "a carrot".)
   */
  neckIs: [
    { up: -0.05, thick: 1.3, tint: [1.1, 0.78, 1.2] },
    { up: 0.03, thick: 1.15, tint: [1.45, 1.02, 1.5] },
    { up: 0.12, thick: 0.98, tint: [1.6, 1.15, 1.5] },
    { up: 0.23, thick: 0.85, tint: [1.1, 1.05, 0.9] },
  ] as readonly { up: number; thick: number; tint: Triple }[],
  /** Dry sheaths and dead leaves about its foot: so many, as short and as narrow as this beside a living leaf, and their colours at foot and tip. */
  dry: {
    count: 12,
    length: [0.3, 0.62],
    width: [0.075, 0.13],
    rises: [1.5, 0.9],
    bendsOver: [2.2, 3],
    tint: [
      [1.45, 1.06, 1.6],
      [1.1, 0.76, 1.2],
    ] as readonly [Triple, Triple],
  },
  // (a clump of them: with two dozen it was "a yucca-like fan of a few narrow leaves")
  leaves: 40,
  /** A leaf's length and its greatest width (m), the innermost and the outermost. */
  // (long enough to fall over: an arm's length, they stood out like blades)
  length: [0.9, 1.5],
  // (a hand wide and more: narrower and folded to a channel, they were "narrow daggers in a
  // star like an agave")
  width: [0.145, 0.2],
  /** How far it rises from level where it leaves the neck (radians), the innermost and the outermost. */
  // (steeply, all of them, and arching over in their outer half: rising a little and bending
  // from the foot, they lay out flat round the neck, "a stiff, spiky agave-like rosette" from
  // above however floppy)
  rises: [1.52, 1.1],
  /** How far it has bent over by its tip (radians), the innermost and the outermost. */
  bendsOver: [0.85, 2.55],
  bendsLate: 1.9,
  /**
   * How far round it a lily asks for room (m): as far as its leaves reached when they all arched
   * alike. Measured from leaves that wander, every lily's spot was another.
   */
  asksForRoom: 1.20623,
  /** So many lengths to a leaf near the eye, and to one further off. */
  // (of five even lengths, and then of eight, an arching leaf was "faceted", "strips with
  // visible polygon elbows"; of sixteen it was "one continuous curved strap" to a fresh judge
  // shown both, and cost a frame 67 thousand triangles in the clearing. Ten that shorten
  // towards the tip turn less at the worst than sixteen even ones. And of three even lengths further
  // off, each leaf stood stiff to an elbow: an agave, that turned into a lily twelve metres from the eye.)
  pieces: [10, 4],
  /**
   * A leaf's lengths shorten towards its tip, where it bends: the share of the way
   * along that each ends at is raised to this, so that each turns about as far as the last
   * (one over `bendsLate`).
   */
  lengthsGather: 0.53,
  /** A leaf wears its picture there and back so many times, near the eye and further off. */
  // (eight, as when it had eight lengths: over each of fourteen it was "blotchy, a mottling")
  pictureStretches: [8, 3],
  /** Its edges stand this share of its half width above its midrib: a channel. */
  channel: 0.16,
  /** Its width at its foot, as a share of its greatest, which it reaches this far along. */
  // (nearly its full width from the foot: a strap's edges run side by side)
  footWidth: 0.84,
  // (widest a third of the way along, and a long point from there: widest half way and blunt,
  // a leaf was a paddle)
  // (and, the fourth time it was "an agave... narrow and pointed": a strap, as wide for most
  // of its length as it is at its widest, and a short point)
  widestAt: 0.36,
  tapers: 5,
  /** The outermost so many are old: what their colour is multiplied by at foot and tip, and how far they droop more. */
  // (a dull straw at the foot and brown by the tip, lying out on the ground: the photographs'
  // clumps all have a few. Six of a bright yellow were a skirt round every lily alike.)
  old: 4,
  oldTint: [
    [1.55, 1.3, 0.8],
    [1.5, 0.95, 1.1],
  ] as readonly [Triple, Triple],
  /** A living leaf's shade at its foot, down among the others, and along the rest of it. */
  // (dark down in the heart, and light again by half way along. At four fifths, light by a
  // third of the way, the heart was "one unshaded green mass", a thing of plastic.)
  shade: [0.5, 1],
  lightBy: 0.5,
  /** The lowest leaves lie in the shade of the rest: the outermost have this share of the innermost's light. */
  outermostLight: 0.72,
  /** Its midrib is lighter than its blade, and its edges darker, by this share. */
  ribShows: 0.13,
  /**
   * What a living leaf's colour is multiplied by. (Its picture is of a leaf with the sun behind
   * it, which has next to no blue, and that is put back in the picture itself,
   * `looksConfig.blueOfGreen`. Lighter than the picture: in shade the lily was "a heavy
   * mid-green" and "dark olive", 0.38 as light as the sand beside it where its photographs
   * have 0.46 to 0.56, and a fresh judge shown it two fifths lighter chose that in five pairs
   * of five. But two fifths put it at 0.60 in the sun, lighter than any photograph: this
   * measures 0.57 there and 0.43 in shade. `tools/look/leaf-colour.ts`.)
   */
  green: [1.28, 1.28, 1.28] as Triple,
  /**
   * How its leaves differ (`StrapLeaf.differs`). All of them arching alike in planes through its
   * middle, the plant was turned on a lathe: "one moulded plastic fountain". In photographs a
   * leaf wanders to one side, rolls over as it goes, and one in seven has folded over. (Folded at
   * one crease, its end hung behind it, and it was a leaf cut off square.)
   */
  differs: {
    sways: 0.5,
    rolls: 0.75,
    long: 0.16,
    folded: { share: 0.14, from: 0.46, until: 0.74, by: 1.1 },
  },
  /** The stalk of flowers: where its head is (m), and its thickness. */
  // (stout, and over the leaves: at their height its head was "a white puff" among them)
  stalk: { head: [0.14, 1.3, 0.07] as Triple, radius: 0.018 },
} as const;

/** The lily's neck: leaf bases wrapped together, in dry sheaths at the foot. */
function addNeck(triangles: Triangles, sides: number): void {
  const { neckIs, neck } = LILY;
  const [alongFrom, alongTo] = IN_THE_PICTURE.leafAlong;
  const [edge, otherEdge] = IN_THE_PICTURE.leafAcross;
  const rings = neckIs.map(({ up, thick, tint }) =>
    Array.from({ length: sides + 1 }, (_, side): Corner => {
      const round = (side / sides) * FULL_TURN;
      const [cos, sin] = [Math.cos(round), Math.sin(round)];
      const radius = neck.radius[0] * thick;
      const u = mix(alongFrom, alongTo, (up / neck.height) * 0.4 + 0.1);
      const v = mix(edge, otherEdge, side / sides);
      return [cos * radius, up, sin * radius, u, v, cos, 0.25, sin, tint];
    }),
  );
  for (let ring = 0; ring + 1 < rings.length; ring++) {
    const [foot, top] = [rings[ring], rings[ring + 1]];
    for (let side = 0; side < sides; side++) {
      triangles.add(foot[side], top[side + 1], foot[side + 1]);
      triangles.add(foot[side], top[side], top[side + 1]);
    }
  }
}

function lilyShape(random: Random, isInFlower: boolean, isNear: boolean): Triangles {
  const triangles = createTriangles();
  const { neck } = LILY;
  // (its dry sheaths draw from a stream of their own: the leaves stand as they did)
  const dryOnes = createLeafRandom(() => 0.37);
  addNeck(triangles, isNear ? neck.sides : 5);
  // Further off, every other leaf, half as wide again.
  const each = isNear ? 1 : 2;
  const wider = isNear ? 1 : 1.5;
  const firstWay = random() * FULL_TURN;
  for (let leaf = 0; leaf < LILY.leaves; leaf++) {
    // (the same draws whether or not it is drawn, so that both shapes are the one plant)
    const way = firstWay + leaf * GOLDEN_ANGLE + (random() - 0.5) * 0.5;
    const leafsOwn = createLeafRandom(random);
    if (leaf % each !== 0) continue;
    addStrapLeaf(
      triangles,
      leafsOwn,
      {
        ...LILY,
        // (the young ones from the neck's top, the old from low on it)
        springsFrom: mix(LILY.neck.height - 0.03, 0.05, leaf / (LILY.leaves - 1)),
        springsOut: LILY.neck.radius[1] * 0.8,
        pictureStretches: LILY.pictureStretches[isNear ? 0 : 1],
      },
      {
        way,
        outwards: leaf / (LILY.leaves - 1),
        isOld: leaf >= LILY.leaves - LILY.old,
        pieces: LILY.pieces[isNear ? 0 : 1],
        widthTimes: wider,
      },
    );
  }
  const { dry } = LILY;
  for (let sheath = 0; sheath < dry.count; sheath++) {
    const way = firstWay + 1.1 + sheath * GOLDEN_ANGLE;
    const its = createLeafRandom(dryOnes);
    if (sheath % each !== 0) continue;
    addStrapLeaf(
      triangles,
      its,
      {
        ...LILY,
        ...dry,
        oldTint: dry.tint,
        springsFrom: 0.03 + 0.1 * its(),
        springsOut: LILY.neck.radius[0] * 0.9,
        pictureStretches: 2,
        lengthsGather: 1,
      },
      {
        way,
        outwards: sheath / (dry.count - 1),
        isOld: true,
        pieces: isNear ? 5 : 2,
        widthTimes: wider,
      },
    );
  }
  if (isInFlower) {
    const { head, radius } = LILY.stalk;
    addStrapStem(
      triangles,
      [0.02, neck.height - 0.04, 0.01],
      head,
      [radius, radius * 0.8],
      4,
      [0.85, 0.95, 0.7],
    );
    addFlowerHead(
      triangles,
      createLeafRandom(() => 0.61),
      head,
      isNear,
    );
  }
  return triangles;
}

/** A spider lily: its shape near the eye and from further off; `isInFlower` for a grown one. */
export function spiderLily(createRandom: () => Random, isInFlower: boolean): PlantModel {
  return {
    full: lilyShape(createRandom(), isInFlower, true).geometry(),
    simpler: lilyShape(createRandom(), isInFlower, false).geometry(),
    extent: { level: LILY.asksForRoom, highestFromAfar: LILY.stalk.head[1] },
  };
}
