import {
  AmbientLight,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderTarget,
  type BufferGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { createCanvas } from '../../core/canvas';

// A sprig of a plant whose nearest sprigs are drawn as their own leaves is, further off, a card
// bearing a picture. So that the two are the same plant, the picture is of those very leaves:
// each shape of sprig is drawn here once, at start-up, laid open and looked at along its own
// stalk, into the four cells of a leaf atlas's sprigs. The card is folded up into a cup
// (leaf-masses.ts, `cupped`), which stands the leaves up again: a card and the leaves that take
// its place near the eye then agree leaf for leaf.

/** A sprig's cell shows this far each way from its middle, where its longest leaf is 1 long: the longest of all is a fifth longer. */
export const SPRIG_CELL_SHOWS = 1.22;
/** Each cell is drawn at this many dots a side, and the picture kept at half that: its edges are smoothed by it. */
const DRAWN_AT = 512;
// Lit softly from above, so that a leaf's lean shows a little in its picture; the island's own
// sun then lights the card.
const FROM_ALL_ROUND = 0.78;
const FROM_ABOVE = 0.34;

/** The four shapes, each laid open and seen along its stalk, as a picture laid out as a leaf atlas's four sprigs are. */
export function drawSprigPictures(
  renderer: WebGLRenderer,
  shapes: readonly BufferGeometry[],
  leafPicture: Texture,
): HTMLCanvasElement {
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, FROM_ALL_ROUND));
  const above = new DirectionalLight(0xffffff, FROM_ABOVE);
  above.position.set(0.3, 1, 0.2);
  scene.add(above);
  const material = new MeshLambertMaterial({
    map: leafPicture,
    side: DoubleSide,
    vertexColors: true,
  });
  shapes.forEach((shape, cell) => {
    const sprig = new Mesh(shape, material);
    // (the cells are counted across the picture from its top left; the picture's top is -z)
    sprig.position.set(
      ((cell & 1) - 0.5) * 2 * SPRIG_CELL_SHOWS,
      0,
      ((cell >> 1) - 0.5) * 2 * SPRIG_CELL_SHOWS,
    );
    scene.add(sprig);
  });
  const reach = 2 * SPRIG_CELL_SHOWS;
  const camera = new OrthographicCamera(-reach, reach, reach, -reach, 0.1, 20);
  camera.position.set(0, 10, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  const side = 2 * DRAWN_AT;
  const target = new WebGLRenderTarget(side, side);
  const before = renderer.getRenderTarget();
  const clearAlphaBefore = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  renderer.setClearAlpha(0);
  renderer.clear();
  renderer.render(scene, camera);
  const dots = new Uint8Array(side * side * 4);
  renderer.readRenderTargetPixels(target, 0, 0, side, side, dots);
  // (a card that fails to draw says nothing of it: the debug panel then does)
  if (dots.every((value) => value === 0)) console.warn('the card drew no sprigs of leaves');
  renderer.setRenderTarget(before);
  renderer.setClearAlpha(clearAlphaBefore);
  target.dispose();
  material.dispose();

  // (the graphics card's rows run from the bottom up, a picture's from the top down)
  const drawn = createCanvas(side, side, 'sprigs as they were drawn');
  const picture = drawn.context.createImageData(side, side);
  for (let row = 0; row < side; row++) {
    const from = (side - 1 - row) * side * 4;
    picture.data.set(dots.subarray(from, from + side * 4), row * side * 4);
  }
  // A dot is a leaf's or it is nothing: drawn down to half the size, the leaf's edge is then
  // mixed with nothing, and not with the black that nothing was drawn as.
  for (let i = 3; i < picture.data.length; i += 4)
    picture.data[i] = picture.data[i] > 127 ? 255 : 0;
  drawn.context.putImageData(picture, 0, 0);
  const kept = createCanvas(DRAWN_AT, DRAWN_AT, 'sprigs of leaves');
  kept.context.imageSmoothingQuality = 'high';
  kept.context.drawImage(drawn.canvas, 0, 0, DRAWN_AT, DRAWN_AT);
  return kept.canvas;
}
