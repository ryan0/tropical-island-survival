import { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';
import { createRandomStreams, type Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';

// The palms' two pictures, painted on canvases from the palms' stream of random numbers.

/** A frond is drawn where its picture is more opaque than this (its materials' alphaTest). */
export const FROND_CUTOFF = 0.4;

// A frond's picture is so many dots along the frond and so many across it, drawn for a frond 4.6 m
// long and 2.6 m across its leaflets' tips: about 4.5 mm a dot along, and 10 across. (The frond
// that wears it has since grown longer: palms-config.ts.) There are several fronds in the one picture, one above another, and each frond drawn
// wears one of them (`oneFrondOfThePicture`): no two neighbours in a crown need be alike.
const FROND_WIDTH = 1024;
const FROND_HEIGHT = 256;
/**
 * It is painted so many times finer than it is measured here: a young palm's fronds hang before
 * the eye, and at a centimetre to a dot a leaflet's edge was a saw there.
 */
const PAINTED_FINER = 2;
const METRES_A_DOT = { along: 4.6 / FROND_WIDTH, across: 2.6 / FROND_HEIGHT };
/** What a frond can be: in its prime, torn by wind, old and yellowing from its leaflets' tips, young. */
interface FrondState {
  /** The shares of its leaflets that are gone, that are broken short, that have yellowed towards the tip, and whose very tip is dry. */
  missing: number;
  broken: number;
  yellowed: number;
  dried: number;
  brightness: number;
  /** Its leaflets' length beside a frond's in its prime. */
  lengths: number;
}
const FROND_STATES: readonly FrondState[] = [
  { missing: 0.03, broken: 0.04, yellowed: 0, dried: 0.35, brightness: 1, lengths: 1 },
  { missing: 0.16, broken: 0.24, yellowed: 0.1, dried: 0.6, brightness: 0.96, lengths: 1 },
  { missing: 0.09, broken: 0.12, yellowed: 0.6, dried: 0.9, brightness: 0.93, lengths: 0.97 },
  { missing: 0, broken: 0.02, yellowed: 0, dried: 0.08, brightness: 1.08, lengths: 0.9 },
];
// The midrib runs from so far along the picture to so far, so thick at its foot and at its tip
// (in dots); it bears so many leaflets a side.
const MIDRIB = { from: 14, to: 896, thick: [10, 1.8] as const };
// Its leaflets begin only so far along it: a frond stands on a bare stalk as long as an arm, and a
// crown's heart is stalks with the sky between them. (Leafed to their very feet, the fronds of a
// crown closed round its trunk like a ruff.)
const LEAFLETS_FROM = 122;
const MIDRIBS_SHADED_SIDE = 'rgba(52,58,18,0.38)';
const LEAFLETS_EACH_SIDE = 80;
// A leaflet at the frond's foot, its middle and its tip: how long it is (metres), and the angle
// it leaves the midrib at (degrees), swept forward more and more towards the tip. Each is so
// wide, in dots along the midrib: less than the room between two, so that sky shows between them.
const LEAFLET = {
  longest: 1.1,
  width: 8.4,
  leaves: [70, 34] as const,
  // One is so much longer or shorter than its place on the frond says, and swept so many degrees more or less.
  longerBy: 0.14,
  sweptBy: 4.5,
};
const YELLOWED_TIP = [196, 172, 84] as const;
// How wide a leaflet is along its length, as a share of `LEAFLET.width`: gathered in where it
// joins the midrib, widest a third of the way out, and drawn out to a long point.
const WIDE_ALONG = [
  [0, 0.55],
  [0.08, 0.85],
  [0.3, 1.08],
  [0.55, 1],
  [0.8, 0.66],
  [0.93, 0.3],
  [1, 0],
] as const;
// It is folded along its middle, so that one half is turned from the light: so much darker. Its
// own rib is a pale thread, and it joins the frond's midrib by a yellow foot, so long a share of it.
const FOLDED_HALF_IS_DARKER = 0.2;
const YELLOW_FOOT = { colour: [186, 158, 78], ends: 0.035 } as const;
// And a dry tip begins somewhere in this last part of it.
const DRY_TIP = { colour: [138, 116, 86], begins: [0.86, 0.97] } as const;
const frondStreams = createRandomStreams(482159637);
/**
 * The numbers the frond's picture drew from the palms' stream when it was one frond of triangles
 * (three for each of 78 leaflets a side). It has a stream of its own now, and those are drawn and
 * dropped, so that the palms stand where they did.
 */
const DRAWN_BY_THE_OLD_FROND = 78 * 2 * 3;

function rgb(red: number, green: number, blue: number): string {
  return `rgb(${Math.floor(red)},${Math.floor(green)},${Math.floor(blue)})`;
}

/**
 * How many dots along the frond and across it a leaflet's tip lies from its foot, for a leaflet
 * so far along the frond (0 to 1), so much longer than the usual, and swept so many degrees more.
 */
function leafletReaches(
  alongFrond: number,
  longer: number,
  swept: number,
): { along: number; across: number } {
  // Longest in the frond's middle, shorter at its foot and its tip.
  const profile =
    0.45 + 0.55 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.92 * alongFrond)), 0.6);
  const length = LEAFLET.longest * profile * longer;
  const [atFoot, atTip] = LEAFLET.leaves;
  const angle = ((atFoot + (atTip - atFoot) * alongFrond ** 1.2 + swept) * Math.PI) / 180;
  return {
    along: (length * Math.cos(angle)) / METRES_A_DOT.along,
    across: (length * Math.sin(angle)) / METRES_A_DOT.across,
  };
}

/** The picture is empty beyond this share of its length. */
export const FROND_ENDS = 0.985;
// (from afar the picture is read blurred, and its leaves reach that much further)
const BLURS_OUT_BY = 0.07;

/**
 * How far from the midrib the leaflets reach at this share of the picture's length: a share of
 * the way to the picture's edge. By the rule they are painted by, each as long as one can be.
 * (The strip a frond is drawn on is cut to this: three quarters of it was empty, and every empty
 * dot is paid for.)
 */
export function frondReachesOut(alongPicture: number): number {
  const here = alongPicture * FROND_WIDTH;
  let furthest = 0;
  for (let l = 0; l < LEAFLETS_EACH_SIDE; l++) {
    const alongFrond = l / (LEAFLETS_EACH_SIDE - 1);
    const foot = LEAFLETS_FROM + (MIDRIB.to - LEAFLETS_FROM) * alongFrond;
    for (const swept of [-LEAFLET.sweptBy, LEAFLET.sweptBy]) {
      const tip = leafletReaches(alongFrond, 1 + LEAFLET.longerBy, swept);
      const share = (here - foot + LEAFLET.width) / tip.along;
      if (share >= 0 && here - LEAFLET.width <= foot + tip.along) {
        furthest = Math.max(furthest, Math.min(1, share) * tip.across);
      }
    }
  }
  return Math.min(1, furthest / (FROND_HEIGHT / 2) + BLURS_OUT_BY);
}

/** One leaflet: a blade from the midrib at `x`, swept towards the frond's tip, pointed at its end. */
function paintLeaflet(
  context: CanvasRenderingContext2D,
  random: Random,
  state: FrondState,
  x: number,
  midribY: number,
  side: number,
  alongFrond: number,
): void {
  // (every leaflet draws the same numbers, whatever becomes of it)
  const isMissing = random() < state.missing;
  const isBroken = random() < state.broken;
  const brokenAt = 0.3 + 0.45 * random();
  const isYellowed = random() < state.yellowed;
  const isDry = (brokenAt * 3.7) % 1 < state.dried;
  const green = (74 + random() * 47) * state.brightness;
  const longer = 1 + LEAFLET.longerBy * (2 * random() - 1);
  const swept = (2 * random() - 1) * LEAFLET.sweptBy;
  if (isMissing) return;

  const reaches = leafletReaches(
    alongFrond,
    state.lengths * longer * (isBroken ? brokenAt : 1),
    swept,
  );
  const tipX = x + reaches.along;
  const tipY = midribY + side * reaches.across;
  const at = (share: number): [number, number] => [
    x + (tipX - x) * share,
    midribY + (tipY - midribY) * share,
  ];
  // (a broken leaflet ends square)
  const wide = WIDE_ALONG.map(
    ([share, width]) =>
      [share, (LEAFLET.width / 2) * (isBroken ? Math.max(width, 0.7) : width)] as const,
  );
  /** Its outline to one side of its middle, or with its other side too. */
  const outline = (hasBothSides: boolean) => {
    context.beginPath();
    context.moveTo(...at(0));
    for (const [share, half] of wide) context.lineTo(at(share)[0] + half, at(share)[1]);
    context.lineTo(...at(1));
    if (hasBothSides) {
      for (const [share, half] of [...wide].reverse()) {
        context.lineTo(at(share)[0] - half, at(share)[1]);
      }
    }
    context.closePath();
  };
  // Paler at the midrib, darker towards its point. (A grey-green, as fronds measure in
  // photographs: they are glossy, and half of what they show is the sky.)
  const shade = context.createLinearGradient(x, midribY, tipX, tipY);
  shade.addColorStop(0, rgb(...YELLOW_FOOT.colour));
  shade.addColorStop(YELLOW_FOOT.ends, rgb(green * 0.96, green * 1.17, green * 0.92));
  const [driesFrom, driesTo] = DRY_TIP.begins;
  const dryFrom = driesFrom + (driesTo - driesFrom) * brokenAt;
  if (isYellowed) {
    shade.addColorStop(0.5, rgb(green * 0.8, green * 1.0, green * 0.72));
    shade.addColorStop(dryFrom - 0.04, rgb(...YELLOWED_TIP));
  } else {
    shade.addColorStop(dryFrom - 0.04, rgb(green * 0.68, green * 0.89, green * 0.71));
  }
  if (isDry) shade.addColorStop(dryFrom, rgb(...DRY_TIP.colour));
  context.fillStyle = shade;
  outline(true);
  context.fill();
  // (the half that is turned away: what is lost by it the whole has been given back)
  context.fillStyle = `rgba(12,22,10,${FOLDED_HALF_IS_DARKER})`;
  outline(false);
  context.fill();
  context.strokeStyle = `rgba(${Math.floor(green * 1.45)},${Math.floor(green * 1.6)},${Math.floor(green * 1.05)},0.6)`;
  context.lineWidth = 0.8;
  context.beginPath();
  context.moveTo(x, midribY);
  context.lineTo(...at(0.9));
  context.stroke();
}

/**
 * The picture of the fronds: each a feather, its midrib along the picture with separate leaflets
 * either side swept towards its tip, its foot on the left; one above another, a frond in each
 * state a frond can be in. `random` is the palms' stream, which the old picture drew from.
 */
export function paintFrondPicture(random: Random, maxAnisotropy: number): CanvasTexture {
  const { canvas, context } = createCanvas(
    FROND_WIDTH * PAINTED_FINER,
    FROND_HEIGHT * FROND_STATES.length * PAINTED_FINER,
    'palm fronds',
  );
  context.scale(PAINTED_FINER, PAINTED_FINER);
  FROND_STATES.forEach((state, which) => {
    const paintedBy = frondStreams(`frond ${which}`);
    const midribY = FROND_HEIGHT * (which + 0.5);
    for (let i = 0; i < LEAFLETS_EACH_SIDE; i++) {
      const along = i / (LEAFLETS_EACH_SIDE - 1);
      const x = LEAFLETS_FROM + along * (MIDRIB.to - LEAFLETS_FROM);
      for (const side of [-1, 1]) {
        paintLeaflet(context, paintedBy, state, x + (paintedBy() - 0.5) * 4, midribY, side, along);
      }
    }
    // The midrib over them: thick and pale at its foot, a thread at its tip.
    const [thickAtFoot, thickAtTip] = MIDRIB.thick;
    const pale = context.createLinearGradient(MIDRIB.from, 0, MIDRIB.to, 0);
    pale.addColorStop(0, rgb(166 * state.brightness, 154 * state.brightness, 88));
    pale.addColorStop(1, rgb(126 * state.brightness, 134 * state.brightness, 72));
    context.fillStyle = pale;
    context.beginPath();
    context.moveTo(0, midribY - thickAtFoot / 2);
    context.lineTo(MIDRIB.to + 30, midribY - thickAtTip / 2);
    context.lineTo(MIDRIB.to + 30, midribY + thickAtTip / 2);
    context.lineTo(0, midribY + thickAtFoot / 2);
    context.closePath();
    context.fill();
    // (rounded: one colour across, before the eye it was a plank)
    context.fillStyle = MIDRIBS_SHADED_SIDE;
    for (const side of [-1, 1]) {
      context.beginPath();
      context.moveTo(0, midribY + (side * thickAtFoot) / 2);
      context.lineTo(MIDRIB.to + 30, midribY + (side * thickAtTip) / 2);
      context.lineTo(MIDRIB.to + 30, midribY + side * thickAtTip * 0.25);
      context.lineTo(0, midribY + side * thickAtFoot * 0.24);
      context.closePath();
      context.fill();
    }
  });
  for (let drawn = 0; drawn < DRAWN_BY_THE_OLD_FROND; drawn++) random();

  const picture = new CanvasTexture(canvas);
  picture.anisotropy = Math.min(4, maxAnisotropy);
  keepCoverageFarOff(picture, FROND_CUTOFF);
  return picture;
}

/**
 * Has a material that draws fronds show each frond one of the picture's fronds, chosen by the
 * way the frond lies (which no other frond of its crown shares). For the fronds' material and
 * for their shadows', which is cut out of the same picture.
 */
export function oneFrondOfThePicture(vertexShader: string): string {
  return vertexShader.replace(
    '#include <uv_vertex>',
    [
      '#include <uv_vertex>',
      '#ifdef USE_INSTANCING',
      ' float frondOfItsOwn = fract( sin( dot( instanceMatrix[0].xyz, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );',
      ` vUv.y = ( vUv.y + floor( frondOfItsOwn * ${FROND_STATES.length.toFixed(1)} ) ) / ${FROND_STATES.length.toFixed(1)};`,
      '#endif',
    ].join('\n'),
  );
}

/**
 * The numbers the bark's picture drew from the palms' stream when it was painted (a shade for
 * each of its columns and five for each of its streaks). The bark is a photograph now
 * (photographs.ts), and the numbers are drawn and dropped, so that the palms stand where they did.
 */
export const DRAWN_BY_THE_PAINTED_BARK = 256 + 60 * 5;
