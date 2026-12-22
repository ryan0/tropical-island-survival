// A shader that reads as many pictures as the island's ground does, each picture one plain grey
// of its own: so that which of them a device reads wrongly can be read back. Chrome allows the
// graphics driver of Ryan's phone 13 to a shader (docs/DEVICE_NOTES.md), which is what the
// ground's now reads.

import { DataTexture, Mesh, PlaneGeometry, Scene, ShaderMaterial } from 'three';

export const PICTURES_READ = 13;
const GREY_STEP = 18;

export interface PicturesRead {
  scene: Scene;
  /** Has the shader show one picture of them, by itself. */
  showOnly(picture: number): void;
  /** How bright that picture should come out, 0 to 1. */
  shouldBe(picture: number): number;
}

export function createPicturesRead(): PicturesRead {
  const numbers = Array.from({ length: PICTURES_READ }, (_, index) => index);
  const grey = (picture: number) => GREY_STEP * (picture + 1);
  const shares = numbers.map(() => 0);
  const uniforms: ShaderMaterial['uniforms'] = { uShares: { value: shares } };
  for (const picture of numbers) {
    const dot = new DataTexture(new Uint8Array(4).fill(grey(picture)), 1, 1);
    dot.needsUpdate = true;
    uniforms[`uPicture${picture}`] = { value: dot };
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: [
      ...numbers.map((picture) => `uniform sampler2D uPicture${picture};`),
      `uniform float uShares[ ${PICTURES_READ} ];`,
      'void main() {',
      '  float shown = 0.0;',
      ...numbers.map(
        (picture) =>
          `  shown += uShares[ ${picture} ] * texture2D( uPicture${picture}, vec2( 0.5 ) ).r;`,
      ),
      '  gl_FragColor = vec4( vec3( shown ), 1.0 );',
      '}',
    ].join('\n'),
  });
  const sheet = new Mesh(new PlaneGeometry(2, 2), material);
  sheet.frustumCulled = false;
  const scene = new Scene();
  scene.add(sheet);
  return {
    scene,
    showOnly(picture) {
      shares.fill(0);
      shares[picture] = 1;
    },
    shouldBe: (picture) => grey(picture) / 255,
  };
}
