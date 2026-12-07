import { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';
import { createRandomStreams, type Random } from '../../core/random';
import { keepCoverageFarOff } from './cut-out-mipmaps';

// The palms' two pictures, painted on canvases from the palms' stream of random numbers.

/** A frond is drawn where its picture is more opaque than this (its materials' alphaTest). */
export const FROND_CUTOFF = 0.4;

// A frond's picture is so many dots along the frond and so many across it, for a frond 4.6 m
// long and 2.6 m across its leaflets' tips (palms-config.ts): about 4.5 mm a dot along, and 10
// across. There are several fronds in the one picture, one above another, and each frond drawn
// wears one of them (`oneFrondOfThePicture`): no two neighbours in a crown need be alike.
const FROND_WIDTH = 1024;
const FROND_HEIGHT = 256;
const METRES_A_DOT = { along: 4.6 / FROND_WIDTH, across: 2.6 / FROND_HEIGHT };
/** What a frond can be: in its prime, torn by wind, old and yellowing from its leaflets' tips, young. */
interface FrondState {
  /** The shares of its leaflets that are gone, that are broken short, and that have yellowed at the tip. */
  missing: number;
  broken: number;
  yellowed: number;
  brightness: number;
  /** Its leaflets' length beside a frond's in its prime. */
  lengths: number;
}
const FROND_STATES: readonly FrondState[] = [
  { missing: 0.03, broken: 0.04, yellowed: 0, brightness: 1, lengths: 1 },
  { missing: 0.16, broken: 0.24, yellowed: 0.1, brightness: 0.96, lengths: 1 },
  { missing: 0.09, broken: 0.12, yellowed: 0.6, brightness: 0.93, lengths: 0.97 },
  { missing: 0, broken: 0.02, yellowed: 0, brightness: 1.08, lengths: 0.9 },
];
/** How many fronds the picture holds. */
export const FROND_STATES_IN_THE_PICTURE = FROND_STATES.length;
/** The torn frond: the one a frond fallen to the ground wears (things-on-the-ground.ts). */
export const TORN_FROND = 1;
// The midrib runs from so far along the picture to so far, so thick at its foot and at its tip
// (in dots); it bears so many leaflets a side.
const MIDRIB = { from: 14, to: 896, thick: [7, 1.8] as const };
const LEAFLETS_EACH_SIDE = 80;
// A leaflet at the frond's foot, its middle and its tip: how long it is (metres), and the angle
// it leaves the midrib at (degrees), swept forward more and more towards the tip. Each is so
// wide, in dots along the midrib: less than the room between two, so that sky shows between them.
const LEAFLET = { longest: 1.1, width: 8.4, leaves: [70, 34] as const };
const YELLOWED_TIP = [196, 172, 84] as const;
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
  const green = (70 + random() * 45) * state.brightness;
  const longer = 0.86 + 0.28 * random();
  const swept = (random() - 0.5) * 9;
  if (isMissing) return;

  // Longest in the frond's middle, shorter at its foot and its tip.
  const profile =
    0.45 + 0.55 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.92 * alongFrond)), 0.6);
  const length = LEAFLET.longest * state.lengths * profile * longer * (isBroken ? brokenAt : 1);
  const angle =
    ((LEAFLET.leaves[0] + (LEAFLET.leaves[1] - LEAFLET.leaves[0]) * alongFrond ** 1.2 + swept) *
      Math.PI) /
    180;
  const tipX = x + (length * Math.cos(angle)) / METRES_A_DOT.along;
  const tipY = midribY + (side * length * Math.sin(angle)) / METRES_A_DOT.across;
  const half = LEAFLET.width / 2;
  const at = (share: number): [number, number] => [
    x + (tipX - x) * share,
    midribY + (tipY - midribY) * share,
  ];
  const [shoulderX, shoulderY] = at(0.72);
  // Paler at the midrib, darker towards its point. (A grey-green, as fronds measure in
  // photographs: they are glossy, and half of what they show is the sky.)
  const shade = context.createLinearGradient(x, midribY, tipX, tipY);
  shade.addColorStop(0, rgb(green * 0.96, green * 1.17, green * 0.92));
  if (isYellowed) {
    shade.addColorStop(0.5, rgb(green * 0.8, green * 1.0, green * 0.72));
    shade.addColorStop(1, rgb(...YELLOWED_TIP));
  } else {
    shade.addColorStop(1, rgb(green * 0.64, green * 0.85, green * 0.67));
  }
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(x - half, midribY);
  context.lineTo(x + half, midribY);
  context.lineTo(shoulderX + half * 0.8, shoulderY);
  // (a broken leaflet ends square)
  if (isBroken) {
    context.lineTo(tipX + half * 0.7, tipY);
    context.lineTo(tipX - half * 0.7, tipY);
  } else {
    context.lineTo(tipX, tipY);
  }
  context.lineTo(shoulderX - half * 0.8, shoulderY);
  context.closePath();
  context.fill();
  // Its fold: a lighter line down its middle.
  context.strokeStyle = `rgba(${Math.floor(green * 1.2)},${Math.floor(green * 1.42)},${Math.floor(green * 1.02)},0.4)`;
  context.lineWidth = 1;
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
    FROND_WIDTH,
    FROND_HEIGHT * FROND_STATES.length,
    'palm fronds',
  );
  FROND_STATES.forEach((state, which) => {
    const paintedBy = frondStreams(`frond ${which}`);
    const midribY = FROND_HEIGHT * (which + 0.5);
    for (let i = 0; i < LEAFLETS_EACH_SIDE; i++) {
      const along = i / (LEAFLETS_EACH_SIDE - 1);
      const x = MIDRIB.from + along * (MIDRIB.to - MIDRIB.from);
      for (const side of [-1, 1]) {
        paintLeaflet(context, paintedBy, state, x + (paintedBy() - 0.5) * 4, midribY, side, along);
      }
    }
    // The midrib over them: thick and pale at its foot, a thread at its tip.
    const [thickAtFoot, thickAtTip] = MIDRIB.thick;
    const pale = context.createLinearGradient(MIDRIB.from, 0, MIDRIB.to, 0);
    pale.addColorStop(0, rgb(148 * state.brightness, 158 * state.brightness, 88));
    pale.addColorStop(1, rgb(112 * state.brightness, 134 * state.brightness, 66));
    context.fillStyle = pale;
    context.beginPath();
    context.moveTo(0, midribY - thickAtFoot / 2);
    context.lineTo(MIDRIB.to + 30, midribY - thickAtTip / 2);
    context.lineTo(MIDRIB.to + 30, midribY + thickAtTip / 2);
    context.lineTo(0, midribY + thickAtFoot / 2);
    context.closePath();
    context.fill();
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
