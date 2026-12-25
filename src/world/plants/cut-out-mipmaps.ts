import type { CanvasTexture } from 'three';
import { createCanvas } from '../../core/canvas';

// A leaf picture is cut out where it is clear: a dot is drawn where the picture is more opaque
// than a cutoff, and not drawn where it is less. Far off, the graphics card reads a smaller copy
// of the picture, each dot of it the average of many, and an average of leaf and gap falls under
// the cutoff more often than not: thin leaves vanish, and far palms and shrubs look sparser than
// near ones. So the smaller copies are made here, each with its opacity raised until as much of
// it passes the cutoff as passes in the full picture.

/** The opacity (0 to 255) that `share` of the dots are at or above. */
function opacityReachedBy(share: number, opacities: Uint8ClampedArray, dots: number): number {
  const howManyAt = new Uint32Array(256);
  for (let dot = 0; dot < dots; dot++) howManyAt[opacities[dot * 4 + 3]]++;
  let above = 0;
  for (let opacity = 255; opacity > 0; opacity--) {
    above += howManyAt[opacity];
    if (above >= share * dots) return opacity;
  }
  return 1;
}

/**
 * Gives every clear dot beside a drawn one the colour of the drawn dots round it, so many dots
 * out. A canvas keeps no colour where it is clear, so a clear dot is black; and the graphics
 * card, drawing a picture larger than it is, mixes each dot with the next: the rim of a thing
 * cut out was mixed with black, a dark line round every blade as thin as two dots.
 */
function colourTheClearBesideTheDrawn(dots: ImageData, dotsOut: number): void {
  const { data, width, height } = dots;
  // The ring that coloured each dot: 0 for a drawn one. One coloured in this ring gives none of its colour in it.
  const colouredIn = new Uint8Array(width * height).fill(NOT_COLOURED);
  for (let dot = 0; dot < colouredIn.length; dot++) if (data[dot * 4 + 3] > 0) colouredIn[dot] = 0;
  for (let ring = 1; ring <= dotsOut; ring++) {
    for (let dot = 0; dot < colouredIn.length; dot++) {
      if (colouredIn[dot] !== NOT_COLOURED) continue;
      const x = dot % width;
      const hasLeft = x > 0 && colouredIn[dot - 1] < ring;
      const hasRight = x < width - 1 && colouredIn[dot + 1] < ring;
      // (past the first or the last row there is no such dot, and undefined is less than nothing)
      const hasAbove = colouredIn[dot - width] < ring;
      const hasBelow = colouredIn[dot + width] < ring;
      const beside = Number(hasLeft) + Number(hasRight) + Number(hasAbove) + Number(hasBelow);
      if (beside === 0) continue;
      const at = dot * 4;
      for (let channel = at; channel < at + 3; channel++) {
        let sum = 0;
        if (hasLeft) sum += data[channel - 4];
        if (hasRight) sum += data[channel + 4];
        if (hasAbove) sum += data[channel - width * 4];
        if (hasBelow) sum += data[channel + width * 4];
        data[channel] = sum / beside;
      }
      colouredIn[dot] = ring;
    }
  }
}
const NOT_COLOURED = 255;
/** How many dots out from a drawn one the clear ones are coloured: the card reads the next dot, and its smaller copies' next. */
const COLOURED_OUT_BY = 2;

/** A cut-out's edge goes from clear to solid over about this many dots to either side. */
const EDGE_SPREAD_OVER = 1.2;

/**
 * Spreads the opacity of a picture's edges over a dot or two, and leaves the colours sharp. The
 * graphics card finds where a leaf ends by mixing one dot's opacity with the next: where it goes
 * from clear to solid within a single dot, a slanting edge before the eye follows the dots' own
 * corners, a saw whatever the picture's size.
 */
function softenEdges(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
  const sharp = createCanvas(canvas.width, canvas.height, 'a cut-out picture before softening');
  sharp.context.drawImage(canvas, 0, 0);
  context.save();
  context.resetTransform();
  context.globalCompositeOperation = 'copy';
  context.filter = `blur(${EDGE_SPREAD_OVER}px)`;
  context.drawImage(sharp.canvas, 0, 0);
  context.filter = 'none';
  context.globalCompositeOperation = 'source-atop';
  context.drawImage(sharp.canvas, 0, 0);
  context.restore();
}

/**
 * A picture half as wide and half as high, each dot the mean of four; of their colours, each counts for as much as it is
 * opaque. (Not left to the browser, whose own halving rounds down: a little darker at every step, and by how much
 * differs from one machine to the next.)
 */
function halve({ data, width, height }: ImageData): ImageData {
  const halved = new ImageData(Math.max(1, width >> 1), Math.max(1, height >> 1));
  const toNext = width > 1 ? 4 : 0;
  const toBelow = height > 1 ? width * 4 : 0;
  for (let y = 0; y < halved.height; y++) {
    for (let x = 0; x < halved.width; x++) {
      const a = (2 * y * width + 2 * x) * 4;
      const b = a + toNext;
      const c = a + toBelow;
      const d = c + toNext;
      const opacity = data[a + 3] + data[b + 3] + data[c + 3] + data[d + 3];
      if (opacity === 0) continue;
      const to = (y * halved.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const sum =
          data[a + channel] * data[a + 3] +
          data[b + channel] * data[b + 3] +
          data[c + channel] * data[c + 3] +
          data[d + channel] * data[d + 3];
        halved.data[to + channel] = sum / opacity;
      }
      halved.data[to + 3] = opacity / 4;
    }
  }
  return halved;
}

/** A copy of a picture with its opacity raised until `share` of its dots are at the cutoff (0 to 255) or above. */
function raisedToKeep(
  share: number,
  { data, width, height }: ImageData,
  cutoff: number,
): ImageData {
  const raised = new ImageData(new Uint8ClampedArray(data), width, height);
  const raise = cutoff / opacityReachedBy(share, data, width * height);
  // (never lowered: a copy with more of it drawn than the full picture is left as it is)
  if (raise > 1) for (let i = 3; i < raised.data.length; i += 4) raised.data[i] *= raise;
  return raised;
}

/**
 * Gives a cut-out picture smaller copies that keep as much of it drawn as the full picture has.
 * `cutoff` is the material's alphaTest. Call it before the picture is first drawn.
 *
 * With `colouredToItsEdges`, the clear dots beside a drawn one are coloured as it is, in the picture
 * and its copies (`colourTheClearBesideTheDrawn`): for a picture of things a dot or two across.
 */
export function keepCoverageFarOff(
  picture: CanvasTexture,
  cutoff: number,
  colouredToItsEdges = false,
): void {
  const full = picture.image as HTMLCanvasElement;
  const context = full.getContext('2d');
  if (context === null) throw new Error('a cut-out picture that cannot be read');
  softenEdges(full, context);
  const fullDots = context.getImageData(0, 0, full.width, full.height);
  const cutoffOpacity = cutoff * 255;
  let drawn = 0;
  for (let i = 3; i < fullDots.data.length; i += 4) if (fullDots.data[i] >= cutoffOpacity) drawn++;
  const shareDrawn = drawn / (full.width * full.height);

  const copies: ImageData[] = [];
  // (each copy is halved from the last one as it was before its opacity was raised)
  let halved = fullDots;
  while (halved.width > 1 || halved.height > 1) {
    halved = halve(halved);
    copies.push(raisedToKeep(shareDrawn, halved, cutoffOpacity));
  }
  if (colouredToItsEdges) {
    for (const dots of [fullDots, ...copies]) colourTheClearBesideTheDrawn(dots, COLOURED_OUT_BY);
  }
  // (three.js sends these to the graphics card in place of making its own; a canvas would lose the colour of what is clear)
  picture.mipmaps = [colouredToItsEdges ? fullDots : full, ...copies];
  picture.generateMipmaps = false;
}
