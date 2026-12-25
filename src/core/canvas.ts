export interface Canvas {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

/**
 * A blank canvas to draw a picture on. `picture` says what it is for, should there be none.
 *
 * The browser is to draw on it by itself, which is what `willReadFrequently` asks, and not have the graphics card
 * do it. What a card fails to draw is read back as nothing at all, with no word of a fault: twice, with the card
 * full of other pages, no palm had a crown. And whatever is read back from a card waits until the card has caught up.
 */
export function createCanvas(width: number, height: number, picture: string): Canvas {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error(`the browser gave no canvas to draw ${picture} on`);
  return { canvas, context };
}
