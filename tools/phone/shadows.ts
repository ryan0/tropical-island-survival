// A page for a phone, served by the dev server beside the island (`npm run dev:phone` prints its
// address): three.js's shadows drawn by themselves, and what came of each drawing read back from
// the graphics card and put into words. For a fault that one device shows and no desktop does.
//
// On Ryan's Pixel 10 nothing took a shadow, and with that mended the island lost its graphics
// context: three faults of that phone's graphics driver, found by this page and by trials of the
// island itself, 27 to 30 November 2026 (docs/DEVICE_NOTES.md, "Shadows on the Pixel 10", which
// tells how). What the page draws now says of a device whether it has the first of them and
// whether the island's way of reading shadows holds there: three.js's shadows as they come;
// then as the island reads them (src/core/shadow-reading.ts), with one more each time of what the
// island does with them; whether a shader can read as many pictures as the ground's does; and
// then the shadow kept up for hundreds of frames, as a frame of the island's has it.

import {
  AmbientLight,
  BasicShadowMap,
  BoxGeometry,
  CanvasTexture,
  DataTexture,
  type DirectionalLight,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PlaneGeometry,
  REVISION,
  RGBADepthPacking,
  Scene,
  ShaderChunk,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Object3D,
  type ShadowMapType,
} from 'three';
import { keepWarnings } from '../../src/core/kept-warnings.ts';
import {
  describeLimits,
  describeShadowsPicture,
  readShadowsPicture,
  shadersNotTaken,
} from '../../src/core/shadows-report.ts';
import {
  readShadowsAsTheIslandDoes,
  SHADOW_READING_CHUNKS,
} from '../../src/core/shadow-reading.ts';
import {
  BOX_HALF_WIDTH,
  CASTER_ACROSS,
  CASTER_UP,
  createEye,
  createLamp,
  IN_SHADE,
  IN_SUN,
  nextFrame,
  SHADE_AT_MOST,
  SKYLIGHT,
} from './shadow-stage.ts';
import { keepShadowsUp, whereLastRunStopped } from './shadows-kept-up.ts';
import { createPicturesRead, PICTURES_READ } from './pictures-read-back.ts';

const keptWarnings = keepWarnings();

// How many pictures the island's ground reads, the shadows' among them: all that Chrome allows
// the Pixel 10's driver (docs/DEVICE_NOTES.md).
const THE_GROUNDS_PICTURES = 13;

interface Drawing {
  shows: string;
  edges: ShadowMapType;
  /** three.js's shaders changed as the island's start-up changes them (shadow-reading.ts). */
  isReadAsTheIslandReads: boolean;
  /** The shadows' picture drawn once and kept, with another picture drawn between, as the island's is. */
  isKept: boolean;
  castBy: 'a box' | 'leaves';
  takenBy: 'plain ground' | "ground reading as many pictures as the island's";
}

const AS_THEY_COME: Drawing = {
  shows: "three.js's shadows as they come, at their plainest: one reading of their picture",
  edges: BasicShadowMap,
  isReadAsTheIslandReads: false,
  isKept: false,
  castBy: 'a box',
  takenBy: 'plain ground',
};

// Each with one more of what the island does than the one before.
const AS_THE_ISLAND_DRAWS_THEM: Drawing[] = [
  {
    shows:
      'as the island reads them: asked plainly whether a point is in the picture, the picture named by itself, soft edges of 9 readings',
    edges: PCFShadowMap,
    isReadAsTheIslandReads: true,
  },
  { shows: 'the picture drawn once and kept, another picture drawn between', isKept: true },
  { shows: 'cast by leaves: many of one shape, cut out of a picture', castBy: 'leaves' as const },
  {
    shows: `taken by ground that reads ${THE_GROUNDS_PICTURES} pictures`,
    takenBy: "ground reading as many pictures as the island's" as const,
  },
].reduce<Drawing[]>(
  (drawings, more) => [...drawings, { ...(drawings.at(-1) ?? AS_THEY_COME), ...more }],
  [],
);

const DRAWINGS = [AS_THEY_COME, ...AS_THE_ISLAND_DRAWS_THEM];

const MIDDLE = new Vector3(0, 0, 0);

const TILE_DOTS = 128;
const TILES_ACROSS = 4;
const TILES = DRAWINGS.length + 1;
// A picture's grey further than this from what it should be is read wrongly (it is read in 256 steps).
const GREY_SLACK = 0.03;
// A kept picture is used over this many frames before it is judged.
const FRAMES_KEPT_OVER = 4;
const LEAF_CUTOFF = 0.5;
// (besides its own picture and the shadows')
const OTHER_PICTURES_READ = THE_GROUNDS_PICTURES - 2;

function onePlainDot(brightness: number): DataTexture {
  const dot = new DataTexture(new Uint8Array([brightness, brightness, brightness, 255]), 1, 1);
  dot.needsUpdate = true;
  return dot;
}

function paintLeaf(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const brush = canvas.getContext('2d');
  if (brush === null) throw new Error('no canvas to paint a leaf on');
  brush.fillStyle = '#3c9a5c';
  brush.beginPath();
  brush.arc(32, 32, 28, 0, 2 * Math.PI);
  brush.fill();
  return new CanvasTexture(canvas);
}

/** (three.js gives two materials alike one shader between them: the number keeps each drawing's its own.) */
function ofItsOwn<M extends Material>(material: M, drawing: number): M {
  material.defines = { ...material.defines, DRAWING: drawing };
  return material;
}

/** White ground that reads as many pictures in all as the island's ground does, the shadows' among them. */
function groundReadingAsMany(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ map: onePlainDot(255) });
  const others = Array.from({ length: OTHER_PICTURES_READ }, () => ({ value: onePlainDot(128) }));
  material.onBeforeCompile = (shader) => {
    others.forEach((other, index) => {
      shader.uniforms[`uOther${index}`] = other;
    });
    const declared = others.map((_, index) => `uniform sampler2D uOther${index};`).join('\n');
    const read = others.map((_, index) => `texture2D( uOther${index}, vUv ).rgb`).join(' + ');
    shader.fragmentShader =
      `${declared}\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        // (each must tell in the colour, or the graphics card drops it)
        `#include <map_fragment>\n\tdiffuseColor.rgb += 1e-4 * ( ${read} );`,
      );
  };
  return material;
}

function createCaster(castBy: Drawing['castBy'], leaf: CanvasTexture, drawing: number): Object3D {
  if (castBy === 'a box') {
    const box = new Mesh(
      new BoxGeometry(CASTER_ACROSS, 2, CASTER_ACROSS),
      ofItsOwn(new MeshLambertMaterial({ color: 0xc8a070 }), drawing),
    );
    // (the island packs a depth its own way, so what casts a shadow has its own shader in each drawing too)
    box.customDepthMaterial = ofItsOwn(
      new MeshDepthMaterial({ depthPacking: RGBADepthPacking }),
      drawing,
    );
    box.position.y = CASTER_UP;
    box.castShadow = true;
    return box;
  }
  // As the palms' fronds and the bushes' leaves are (src/world/plants).
  const leaves = new InstancedMesh(
    new PlaneGeometry(CASTER_ACROSS, CASTER_ACROSS).rotateX(-Math.PI / 2),
    ofItsOwn(
      new MeshLambertMaterial({ map: leaf, alphaTest: LEAF_CUTOFF, side: DoubleSide }),
      drawing,
    ),
    1,
  );
  leaves.setMatrixAt(0, new Matrix4().makeTranslation(0, CASTER_UP, 0));
  leaves.customDepthMaterial = ofItsOwn(
    new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: leaf, alphaTest: LEAF_CUTOFF }),
    drawing,
  );
  leaves.castShadow = true;
  return leaves;
}

function createScene(
  drawing: Drawing,
  number: number,
  leaf: CanvasTexture,
): { scene: Scene; lamp: DirectionalLight } {
  const scene = new Scene();
  const lamp = createLamp();
  const ground = new Mesh(
    new PlaneGeometry(2 * BOX_HALF_WIDTH, 2 * BOX_HALF_WIDTH).rotateX(-Math.PI / 2),
    ofItsOwn(
      drawing.takenBy === 'plain ground' ? new MeshLambertMaterial() : groundReadingAsMany(),
      number,
    ),
  );
  ground.receiveShadow = true;
  scene.add(
    new AmbientLight(0xffffff, SKYLIGHT),
    lamp,
    lamp.target,
    ground,
    createCaster(drawing.castBy, leaf, number),
  );
  return { scene, lamp };
}

function graphicsCardName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(names === null ? gl.RENDERER : names.UNMASKED_RENDERER_WEBGL));
}

const percent = (share: number) => `${(100 * share).toFixed(0)}%`;

async function drawAll(
  canvas: HTMLCanvasElement,
  says: HTMLElement,
  long: HTMLElement,
): Promise<void> {
  const lastRun = whereLastRunStopped();
  const rows = Math.ceil(TILES / TILES_ACROSS);
  const renderer = new WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(TILE_DOTS * TILES_ACROSS, TILE_DOTS * rows, false);
  renderer.shadowMap.enabled = true;
  renderer.setScissorTest(true);
  const gl = renderer.getContext();

  const eye = createEye();

  const leaf = paintLeaf();
  const between = new WebGLRenderTarget(TILE_DOTS, TILE_DOTS, { stencilBuffer: true });
  const onScreen = new Vector3();
  const dot = new Uint8Array(4);
  const asThreeHasThem = SHADOW_READING_CHUNKS.map((piece) => ShaderChunk[piece]);
  function readAsThreeDoes(): void {
    SHADOW_READING_CHUNKS.forEach((piece, index) => {
      ShaderChunk[piece] = asThreeHasThem[index];
    });
  }

  // The tiles are numbered from 1, along each row from the top.
  const leftOf = (tile: number) => ((tile - 1) % TILES_ACROSS) * TILE_DOTS;
  const bottomOf = (tile: number) => (rows - 1 - Math.floor((tile - 1) / TILES_ACROSS)) * TILE_DOTS;

  function aim(tile: number): void {
    renderer.setViewport(leftOf(tile), bottomOf(tile), TILE_DOTS, TILE_DOTS);
    renderer.setScissor(leftOf(tile), bottomOf(tile), TILE_DOTS, TILE_DOTS);
  }

  /** How bright the canvas is, 0 to 1, where a point of the ground is drawn in a tile. */
  function brightnessAt(point: Vector3, tile: number): number {
    onScreen.copy(point).project(eye);
    gl.readPixels(
      leftOf(tile) + Math.floor((onScreen.x * 0.5 + 0.5) * TILE_DOTS),
      bottomOf(tile) + Math.floor((onScreen.y * 0.5 + 0.5) * TILE_DOTS),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      dot,
    );
    return (dot[0] + dot[1] + dot[2]) / (3 * 255);
  }

  const lines: string[] = [];
  const withoutShadow: number[] = [];
  let tile = 0;

  for (const drawing of DRAWINGS) {
    tile++;
    readAsThreeDoes();
    if (drawing.isReadAsTheIslandReads) readShadowsAsTheIslandDoes();
    const { scene, lamp } = createScene(drawing, tile, leaf);
    renderer.shadowMap.type = drawing.edges;
    renderer.shadowMap.autoUpdate = !drawing.isKept;
    renderer.shadowMap.needsUpdate = true;

    const frames = drawing.isKept ? FRAMES_KEPT_OVER : 1;
    for (let frame = 0; frame < frames; frame++) {
      if (frame > 0) await nextFrame();
      if (drawing.isKept) {
        // (as the island's picture of what is under the sea is drawn: before the frame's own
        // drawing, and with the shadows' redrawing held back for that)
        const shadowsAreDue: boolean = renderer.shadowMap.needsUpdate;
        renderer.shadowMap.needsUpdate = false;
        renderer.setRenderTarget(between);
        renderer.render(scene, eye);
        renderer.setRenderTarget(null);
        renderer.shadowMap.needsUpdate = shadowsAreDue;
      }
      aim(tile);
      renderer.render(scene, eye);
    }

    const shade = brightnessAt(IN_SHADE, tile);
    const sun = brightnessAt(IN_SUN, tile);
    const shows = shade < sun * SHADE_AT_MOST;
    if (!shows) withoutShadow.push(tile);
    lines.push(
      `${tile}. ${drawing.shows}`,
      `   ${shows ? 'shadow' : 'NO SHADOW'}: shade ${percent(shade)}, sun ${percent(sun)} (shade should come to ${percent(SKYLIGHT)})`,
    );
    if (drawing === AS_THEY_COME) {
      lines.push(
        `   its ${describeShadowsPicture(readShadowsPicture(renderer, lamp, 'in four'))}`,
        '',
      );
    }
    // (a phone has not the room for so many such pictures at once)
    (lamp.shadow.map as WebGLRenderTarget | null)?.dispose();
    says.textContent = `${lines.join('\n')}\n…`;
    await nextFrame();
  }
  readAsThreeDoes();

  tile++;
  aim(tile);
  const picturesRead = createPicturesRead();
  const readWrongly: string[] = [];
  for (let picture = 0; picture < PICTURES_READ; picture++) {
    picturesRead.showOnly(picture);
    renderer.render(picturesRead.scene, eye);
    const read = brightnessAt(MIDDLE, tile);
    const shouldBe = picturesRead.shouldBe(picture);
    if (Math.abs(read - shouldBe) > GREY_SLACK) {
      readWrongly.push(
        `picture ${picture + 1} reads ${read.toFixed(2)}, should be ${shouldBe.toFixed(2)}`,
      );
    }
  }
  lines.push(
    '',
    `${tile}. a shader that reads ${PICTURES_READ} pictures, each a grey of its own`,
    `   ${readWrongly.length === 0 ? `all ${PICTURES_READ} read rightly` : `READ WRONGLY: ${readWrongly.join('; ')}`}`,
  );

  // The long drawings, read as the island reads them.
  lines.push(
    '',
    "Kept up for hundreds of frames, each with one more of what a frame of the island's has:",
  );
  readShadowsAsTheIslandDoes();
  const keptUp = await keepShadowsUp(long, eye, (progress) => {
    says.textContent = [...lines, ...progress, '…'].join('\n');
  });
  readAsThreeDoes();
  lines.push(...keptUp.lines);

  const hasTheFault = withoutShadow.includes(1);
  const unmended = withoutShadow.filter((drawing) => drawing > 1);
  const notTaken = shadersNotTaken(renderer);
  says.textContent = [
    hasTheFault
      ? "three.js's own shader takes no shadow on this device (the island does not read them so)"
      : "three.js's own shader takes a shadow here",
    unmended.length === 0
      ? 'AS THE ISLAND READS THEM, EVERY DRAWING SHOWS ITS SHADOW'
      : `AS THE ISLAND READS THEM, NO SHADOW IN ${unmended.join(', ')}`,
    readWrongly.length === 0
      ? `ALL ${PICTURES_READ} PICTURES READ RIGHTLY`
      : `${readWrongly.length} OF ${PICTURES_READ} PICTURES READ WRONGLY`,
    keptUp.failed.length === 0
      ? 'KEPT UP FOR HUNDREDS OF FRAMES, EVERY DRAWING HELD'
      : `KEPT UP FOR HUNDREDS OF FRAMES, IT FAILED IN LONG DRAWING ${keptUp.failed.join(', ')}`,
    ...(lastRun === null ? [] : [lastRun]),
    '(the numbers are the tiles, counted along each row from the top left)',
    '',
    ...lines,
    '',
    `three.js r${REVISION} · ${graphicsCardName(gl)} · ${/Chrome\/[\d.]+/.exec(navigator.userAgent)?.[0] ?? ''}`,
    `${describeLimits(renderer)} · numbers kept as ${renderer.capabilities.precision}`,
    notTaken.length === 0 ? 'every shader taken' : `SHADERS NOT TAKEN: ${notTaken.join(', ')}`,
    `graphics card's last error ${gl.getError()}`,
    ...keptWarnings.lines(),
  ].join('\n');
}

const canvas = document.querySelector('canvas');
const says = document.getElementById('says');
const long = document.getElementById('long');
if (canvas === null || says === null || long === null) {
  throw new Error('the page has lost its canvas or its report');
}
drawAll(canvas, says, long).catch((error: unknown) => {
  says.textContent += `\nSTOPPED: ${String(error)}\n${keptWarnings.lines().join('\n')}`;
});
