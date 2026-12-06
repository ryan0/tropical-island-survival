// Shadows read for hundreds of frames, each drawing with one more of what a frame of the
// island's has: ground that reads as many pictures as the island's; the shadows' picture drawn
// afresh on every frame; read into another picture first, as the island's picture of what is
// under the sea reads it; on a canvas like the island's; and with many things casting, of four
// materials, so that several shaders hold the reading at once. On Ryan's phone the island lost
// its graphics context within seconds of its shadows being read, where a few frames of them by
// themselves did not (docs/DEVICE_NOTES.md, "Shadows on the Pixel 10"): a fault has to be kept
// up to be seen.
//
// A lost context ends the page's drawing, so how far it got is written where the next load of the
// page reads it.

import {
  AmbientLight,
  BoxGeometry,
  DataTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type DirectionalLight,
  type OrthographicCamera,
} from 'three';
import {
  BOX_HALF_WIDTH,
  CASTER_ACROSS,
  CASTER_UP,
  createLamp,
  IN_SHADE,
  IN_SUN,
  nextFrame,
  SHADE_AT_MOST,
  SKYLIGHT,
} from './shadow-stage.ts';

interface LongDrawing {
  shows: string;
  /** How many pictures the ground's shader reads, the shadows' among them: 1 for plain ground. */
  picturesRead: number;
  isDrawnAfreshEachFrame: boolean;
  isReadIntoAnotherPictureFirst: boolean;
  isOnACanvasLikeTheIslands: boolean;
  hasManyCasters: boolean;
}

// (the island's ground reads so many: all that Chrome allows the Pixel 10's driver)
const THE_GROUNDS_PICTURES = 13;

const DRAWN_ONCE: LongDrawing = {
  shows: `ground that reads ${THE_GROUNDS_PICTURES} pictures; the shadows' picture drawn once, and read on every frame`,
  picturesRead: THE_GROUNDS_PICTURES,
  isDrawnAfreshEachFrame: false,
  isReadIntoAnotherPictureFirst: false,
  isOnACanvasLikeTheIslands: false,
  hasManyCasters: false,
};

// Each with one more of what a frame of the island's has than the one before.
const LONG_DRAWINGS = [
  {},
  {
    shows: 'the picture drawn afresh on every frame, as in the flight down to the island',
    isDrawnAfreshEachFrame: true,
  },
  {
    shows: 'and read into another picture first, on every frame',
    isReadIntoAnotherPictureFirst: true,
  },
  {
    shows: "and on a canvas like the island's: the screen's size, its edges smoothed",
    isOnACanvasLikeTheIslands: true,
  },
  {
    shows: 'and with 3000 things casting, in 60 drawings, of four materials',
    hasManyCasters: true,
  },
].reduce<LongDrawing[]>(
  (drawings, more) => [...drawings, { ...(drawings.at(-1) ?? DRAWN_ONCE), ...more }],
  [],
);

const FRAMES_EACH = 400;
const FRAMES_BETWEEN_WRITINGS = 20;
const SMALL_CANVAS_DOTS = 128;
// (the island's own: src/core/stage.ts)
const SHARPEST = 1.5;
const CASTERS = {
  meshes: 60,
  inEach: 50,
  across: 0.6,
  colours: [0x3c9a5c, 0x8a6a3c, 0x9a9a9a, 0x2c6a8a],
};
const KEPT_AS = 'phone-shadows-kept-up';

interface HowFar {
  during: string;
  frames: number;
  ended?: 'all drawn' | 'lost the graphics context';
}

/** What the page's last run came to, if it did not live to finish. */
export function whereLastRunStopped(): string | null {
  try {
    const last = JSON.parse(localStorage.getItem(KEPT_AS) ?? 'null') as HowFar | null;
    if (last === null || last.ended === 'all drawn') return null;
    return `LAST TIME THIS PAGE ${last.ended === undefined ? 'STOPPED WITHOUT A WORD' : 'LOST THE GRAPHICS CONTEXT'}: after ${last.frames} frames of "${last.during}"`;
  } catch {
    return null;
  }
}

function keep(howFar: HowFar): void {
  localStorage.setItem(KEPT_AS, JSON.stringify(howFar));
}

function onePlainDot(brightness: number): DataTexture {
  const dot = new DataTexture(new Uint8Array([brightness, brightness, brightness, 255]), 1, 1);
  dot.needsUpdate = true;
  return dot;
}

/** White ground whose shader reads so many pictures in all, the shadows' among them. */
function groundReading(pictures: number): MeshLambertMaterial {
  if (pictures <= 1) return new MeshLambertMaterial();
  const material = new MeshLambertMaterial({ map: onePlainDot(255) });
  // (besides its own picture and the shadows')
  const others = Array.from({ length: pictures - 2 }, () => ({ value: onePlainDot(128) }));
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
  // (three.js gives two materials alike one shader between them: the number keeps each its own)
  material.defines = { PICTURES_READ: pictures };
  return material;
}

function createScene({ hasManyCasters, picturesRead }: LongDrawing): {
  scene: Scene;
  lamp: DirectionalLight;
} {
  const scene = new Scene();
  const lamp = createLamp();
  const ground = new Mesh(
    new PlaneGeometry(2 * BOX_HALF_WIDTH, 2 * BOX_HALF_WIDTH).rotateX(-Math.PI / 2),
    groundReading(picturesRead),
  );
  ground.receiveShadow = true;
  const box = new Mesh(
    new BoxGeometry(CASTER_ACROSS, 2, CASTER_ACROSS),
    new MeshLambertMaterial({ color: 0xc8a070 }),
  );
  box.position.y = CASTER_UP;
  box.castShadow = true;
  scene.add(new AmbientLight(0xffffff, SKYLIGHT), lamp, lamp.target, ground, box);
  if (!hasManyCasters) return { scene, lamp };

  // Small things over the far half of the ground, clear of the two points that are read.
  const shape = new BoxGeometry(CASTERS.across, CASTERS.across, CASTERS.across);
  // (three.js gives materials alike one shader between them: the number keeps each its own)
  const materials = CASTERS.colours.map((color, index) => {
    const material = new MeshLambertMaterial({ color });
    material.defines = { CASTERS_MATERIAL: index };
    return material;
  });
  const place = new Matrix4();
  for (let mesh = 0; mesh < CASTERS.meshes; mesh++) {
    const things = new InstancedMesh(shape, materials[mesh % materials.length], CASTERS.inEach);
    for (let thing = 0; thing < CASTERS.inEach; thing++) {
      const along = (mesh + 0.5) / CASTERS.meshes - 0.5;
      const across = (thing + 0.5) / CASTERS.inEach;
      place.makeTranslation(along * 2 * BOX_HALF_WIDTH * 0.9, 2, -BOX_HALF_WIDTH * 0.9 * across);
      things.setMatrixAt(thing, place);
    }
    things.castShadow = true;
    scene.add(things);
  }
  return { scene, lamp };
}

function createRenderer(host: HTMLElement, isLikeTheIslands: boolean): WebGLRenderer {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = isLikeTheIslands
    ? 'display:block;width:100%;margin:10px 0'
    : `display:block;width:${SMALL_CANVAS_DOTS}px;margin:10px 0;image-rendering:pixelated`;
  host.append(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: isLikeTheIslands });
  if (isLikeTheIslands) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SHARPEST));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  } else {
    renderer.setPixelRatio(1);
    renderer.setSize(SMALL_CANVAS_DOTS, SMALL_CANVAS_DOTS, false);
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  return renderer;
}

/**
 * Draws each of the long drawings in turn, and says in words what came of each. three.js's shadow
 * shader is to be as the island would have it, before this is called.
 */
export async function keepShadowsUp(
  host: HTMLElement,
  eye: OrthographicCamera,
  showProgress: (lines: string[]) => void,
): Promise<{ lines: string[]; failed: number[] }> {
  const lines: string[] = [];
  const failed: number[] = [];
  const onScreen = new Vector3();
  const dot = new Uint8Array(4);
  let renderer: WebGLRenderer | null = null;
  let isLikeTheIslands = false;

  /** (read at once after a drawing: the canvas does not keep its picture for the next frame) */
  function brightnessAt(drawnBy: WebGLRenderer, point: Vector3): number {
    const gl = drawnBy.getContext();
    onScreen.copy(point).project(eye);
    gl.readPixels(
      Math.floor((onScreen.x * 0.5 + 0.5) * gl.drawingBufferWidth),
      Math.floor((onScreen.y * 0.5 + 0.5) * gl.drawingBufferHeight),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      dot,
    );
    return (dot[0] + dot[1] + dot[2]) / (3 * 255);
  }

  for (const [index, drawing] of LONG_DRAWINGS.entries()) {
    const number = index + 1;
    if (renderer === null || drawing.isOnACanvasLikeTheIslands !== isLikeTheIslands) {
      renderer?.dispose();
      renderer?.domElement.remove();
      isLikeTheIslands = drawing.isOnACanvasLikeTheIslands;
      renderer = createRenderer(host, isLikeTheIslands);
    }
    const drawnBy = renderer;
    const { scene, lamp } = createScene(drawing);
    // (half the canvas each way, with a stencil, as the island's picture of what is under the sea)
    const size = drawnBy.getDrawingBufferSize(new Vector2());
    const before = new WebGLRenderTarget(Math.ceil(size.x / 2), Math.ceil(size.y / 2), {
      stencilBuffer: true,
    });
    drawnBy.shadowMap.needsUpdate = true;

    let frames = 0;
    let isLost = false;
    for (; frames < FRAMES_EACH && !isLost; frames++) {
      if (drawing.isDrawnAfreshEachFrame) drawnBy.shadowMap.needsUpdate = true;
      if (drawing.isReadIntoAnotherPictureFirst) {
        // (as the island's picture of what is under the sea is drawn: before the frame's own
        // drawing, and with the shadows' redrawing held back for that)
        const shadowsAreDue: boolean = drawnBy.shadowMap.needsUpdate;
        drawnBy.shadowMap.needsUpdate = false;
        drawnBy.setRenderTarget(before);
        drawnBy.render(scene, eye);
        drawnBy.setRenderTarget(null);
        drawnBy.shadowMap.needsUpdate = shadowsAreDue;
      }
      drawnBy.render(scene, eye);
      isLost = drawnBy.getContext().isContextLost();
      if (frames % FRAMES_BETWEEN_WRITINGS === 0 || isLost) {
        keep({
          during: drawing.shows,
          frames,
          ...(isLost ? { ended: 'lost the graphics context' as const } : {}),
        });
        showProgress([...lines, `${number}. ${drawing.shows}: frame ${frames} of ${FRAMES_EACH}`]);
      }
      if (frames < FRAMES_EACH - 1 && !isLost) await nextFrame();
    }

    if (isLost) {
      failed.push(number);
      lines.push(
        `${number}. ${drawing.shows}`,
        `   LOST THE GRAPHICS CONTEXT after ${frames} frames`,
      );
      return { lines, failed };
    }
    const shade = brightnessAt(drawnBy, IN_SHADE);
    const sun = brightnessAt(drawnBy, IN_SUN);
    const shows = shade < sun * SHADE_AT_MOST;
    if (!shows) failed.push(number);
    lines.push(
      `${number}. ${drawing.shows}`,
      `   ${frames} frames, and at the last ${shows ? 'a shadow' : 'NO SHADOW'}`,
    );
    (lamp.shadow.map as WebGLRenderTarget | null)?.dispose();
    before.dispose();
  }
  keep({ during: 'the last', frames: FRAMES_EACH, ended: 'all drawn' });
  return { lines, failed };
}
