// The spider lily's picture (pictures/crinum.webp), and the white painted into it.

// Where things are in its picture, as three.js reads one (across from the left, up from the
// foot): a stretch of leaf across the whole of its upper half, the veins running across it; and
// in the empty quarter at its lower right, the white of a petal, painted there (`withItsPetals`).
export const IN_THE_PICTURE = {
  /** A leaf reads this stretch from end to end and back, along its length; and these rows from edge to edge. */
  leafAlong: [0.02, 0.98],
  leafAcross: [0.54, 0.96],
  petal: { x: 0.78, y: 0.24, half: 0.16 },
} as const;

/** The lily's picture with the white of its petals painted into the quarter that holds none of it. */
export function withItsPetals(picture: HTMLCanvasElement): HTMLCanvasElement {
  const context = picture.getContext('2d');
  if (context === null) throw new Error("the lily's picture cannot be painted on");
  const { x, y, half } = IN_THE_PICTURE.petal;
  context.fillStyle = 'rgb(243,245,240)';
  context.fillRect(
    (x - half) * picture.width,
    (1 - y - half) * picture.height,
    2 * half * picture.width,
    2 * half * picture.height,
  );
  return picture;
}
