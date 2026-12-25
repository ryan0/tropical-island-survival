import {
  BufferAttribute,
  Texture,
  type BufferGeometry,
  type IUniform,
  type Mesh,
  type Scene,
} from 'three';
import { holdsEverything } from './test-hooks';

// three.js keeps the program's copy of every picture and every corner it has sent to the graphics
// card, to send them again should the browser take the graphics context away. This page opens
// itself afresh when that happens (lost-context.ts), and sends nothing again. So the copy of what
// nothing in the program reads is let go as soon as it is sent: a phone's browser ends a page that
// holds too much, and tells it nothing.
//
// What is let go here may be read and changed until it is first drawn, and never after.

const NO_NUMBERS = new Float32Array(0);

function letPictureGoOnceSent(picture: Texture): void {
  picture.onUpdate = () => {
    const { width, height, depth } = picture.image as Record<string, number | undefined>;
    picture.image = { width, height, depth };
    picture.mipmaps = [];
  };
}

/** For every picture the scene is drawn with: those all shaders share, and each material's own. */
export function letPicturesGoOnceSent(scene: Scene, shared: Record<string, IUniform>): void {
  if (holdsEverything()) return;

  const holders = new Set<object>();
  scene.traverse((thing) => {
    const { material } = thing as Partial<Mesh>;
    for (const each of [material ?? []].flat()) holders.add(each);
  });
  const pictures = new Set<unknown>(Object.values(shared).map(({ value }) => value as unknown));
  for (const material of holders) {
    const { uniforms = {} } = material as { uniforms?: Record<string, IUniform> };
    for (const held of Object.values(material)) pictures.add(held);
    for (const { value } of Object.values(uniforms)) pictures.add(value);
  }
  for (const picture of pictures) if (picture instanceof Texture) letPictureGoOnceSent(picture);
}

/** For a shape whose corners the program does not read once it is drawn. */
export function letShapeGoOnceSent(shape: BufferGeometry): void {
  if (holdsEverything()) return;

  // (three.js measures a shape from its corners when it first asks whether it is in view)
  if (shape.boundingSphere === null) shape.computeBoundingSphere();
  for (const numbers of [...Object.values(shape.attributes), shape.index]) {
    if (!(numbers instanceof BufferAttribute)) continue;
    numbers.onUpload(() => {
      numbers.array = NO_NUMBERS;
    });
  }
}
