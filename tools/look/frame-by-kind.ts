// Counts what a whole frame draws, kind by kind: the triangles and draws of each named mesh, in
// each picture the frame draws into (the shadows', the picture of what is under the sea, the
// screen); and, with --layers, how many times over each kind covers the screen.
//
//   node tools/look/frame-by-kind.ts '<views>' [--page <index.html>] [--layers] [--shadows] [--top 28]
//
// <views> is JSON, as frame-counts.ts takes it: [{ "name": "standing at the hedge",
// "pose": [7.2, 1.7, 154.6, 0, -0.25], "aboveGround": true }, ...].
// --shadows has the frame redraw the shadows' picture, which most frames do not.
// --layers draws each kind by itself with nothing hiding anything and adds up the dots it covers,
// every card of leaves counted over its whole face: a kind that covers the screen 6 times is 6
// screens of dots the graphics card must at least read a picture for. (It is not the number of
// dots coloured: most of those are behind something drawn before them, and are left out.)
//
// A kind is a mesh's name; a mesh with none is named by its material and its corners. Counts say
// how much is handed to the graphics card, not what it costs: the phone must be asked that
// (docs/DEVICE_NOTES.md). The six spots the plants' sittings were counted from are in
// docs/ROADMAP_HISTORY.md, "The fourth sitting".

import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import type {
  BufferGeometry,
  Camera,
  InstancedMesh,
  Material,
  Object3D,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';
import playwrightConfig from '../../playwright.config.ts';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment } from '../../tests/scene-page.ts';

const repository = path.resolve(import.meta.dirname, '../..');
const FIELD_OF_VIEW = 60;

interface CountedView {
  name: string;
  pose: ReferenceView['pose'];
  aboveGround?: boolean;
  fieldOfView?: number;
}

interface Counted {
  whole: { triangles: number; draws: number };
  /** By the picture drawn into and the kind, "screen | beachShrub". */
  byKind: Record<string, { triangles: number; draws: number }>;
  layers: Record<string, number>;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: 'string', default: path.join(repository, 'dist', 'index.html') },
    layers: { type: 'boolean', default: false },
    shadows: { type: 'boolean', default: false },
    top: { type: 'string', default: '28' },
  },
});
if (positionals.length !== 1) throw new Error('say which views to count, as JSON');
const views = JSON.parse(positionals[0]) as CountedView[];

/** Runs in the page: one frame counted by kind, and each kind's layers if they are asked for. */
function countAFrame([wantsLayers, wantsShadows]: readonly [boolean, boolean]): Counted {
  // (the tests know the scene by the few things they reach into: here it is three.js's own)
  const { renderer, scene, camera } = window.__scene as unknown as {
    renderer: WebGLRenderer;
    scene: Scene;
    camera: PerspectiveCamera;
  };
  type Drawn = Object3D & { geometry: BufferGeometry; material: Material | Material[] };
  const firstOf = (drawn: Drawn): Material =>
    Array.isArray(drawn.material) ? drawn.material[0] : drawn.material;
  const isInstanced = (object: Object3D): object is InstancedMesh =>
    (object as Partial<InstancedMesh>).isInstancedMesh === true;

  const byKind: Counted['byKind'] = {};
  const usual = renderer.renderBufferDirect.bind(renderer);
  renderer.renderBufferDirect = (
    viewedBy: Camera,
    within: Scene,
    geometry: BufferGeometry,
    material: Material,
    object: Object3D,
    group: { count: number } | null,
  ): void => {
    usual(viewedBy, within, geometry, material, object, group);
    // (a mesh told it has no instances is not drawn)
    if (isInstanced(object) && object.count === 0) return;
    // (three.js's own type for a picture drawn into names no size: the pictures here have one)
    const target = renderer.getRenderTarget() as { width: number; height: number } | null;
    const into = target === null ? 'screen' : `picture ${target.width}x${target.height}`;
    const corners = geometry.getAttribute('position').count;
    let count = geometry.getIndex()?.count ?? corners;
    if (Number.isFinite(geometry.drawRange.count)) {
      count = Math.min(count, geometry.drawRange.count);
    }
    if (group !== null) count = Math.min(count, group.count);
    const isMesh = (object as { isMesh?: boolean }).isMesh === true;
    const triangles = isMesh ? (count / 3) * (isInstanced(object) ? object.count : 1) : 0;
    const name = object.name || material.name || `(${material.type} of ${corners} corners)`;
    const entry = (byKind[`${into} | ${name}`] ??= { triangles: 0, draws: 0 });
    entry.triangles += triangles;
    entry.draws += 1;
  };
  const { info } = renderer;
  info.autoReset = false;
  info.reset();
  if (wantsShadows) renderer.shadowMap.needsUpdate = true;
  window.__runFrames(1, 33);
  const whole = { triangles: info.render.triangles, draws: info.render.calls };
  info.autoReset = true;
  renderer.renderBufferDirect = usual;

  const layers: Counted['layers'] = {};
  if (!wantsLayers) return { whole, byKind, layers };

  const isShown = (object: Object3D): boolean => {
    for (let each: Object3D | null = object; each !== null; each = each.parent) {
      if (!each.visible) return false;
    }
    return true;
  };
  const meshes: Drawn[] = [];
  scene.traverse((object) => {
    if ((object as { isMesh?: boolean }).isMesh === true && isShown(object)) {
      meshes.push(object as Drawn);
    }
  });
  // (three.js's classes are not handed out by the page: a shader material's is found on the scene)
  const some = meshes
    .map(firstOf)
    .find(
      (material) =>
        (material as Partial<ShaderMaterial>).isShaderMaterial === true &&
        (material as { isRawShaderMaterial?: boolean }).isRawShaderMaterial !== true,
    );
  if (some === undefined) throw new Error('no shader material on the scene to copy');
  const ShaderClass = some.constructor as new (parameters: {
    vertexShader: string;
    fragmentShader: string;
  }) => ShaderMaterial;
  // Each dot a thing covers adds one 255th to the screen's red, whatever is in front of it.
  const adding = (place: string): ShaderMaterial => {
    const material = new ShaderClass({
      vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * ${place}vec4( position, 1.0 ); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4( vec3( 1.0 / 255.0 ), 1.0 ); }',
    });
    // (three.js's AdditiveBlending and DoubleSide, by their numbers)
    material.blending = 2;
    material.side = 2;
    material.depthTest = false;
    material.depthWrite = false;
    material.transparent = true;
    return material;
  };
  const plain = adding('');
  const instanced = adding('instanceMatrix * ');

  const context = renderer.getContext();
  const width = context.drawingBufferWidth;
  const height = context.drawingBufferHeight;
  const dots = new Uint8Array(width * height * 4);
  const kinds = new Map<string, Drawn[]>();
  for (const mesh of meshes) {
    const name = mesh.name || firstOf(mesh).name || `(${firstOf(mesh).type})`;
    const kind = kinds.get(name);
    if (kind === undefined) kinds.set(name, [mesh]);
    else kind.push(mesh);
  }
  const wereShown = meshes.map((mesh) => mesh.visible);
  const background = scene.background;
  const shadowsRedrawn = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  scene.background = null;
  for (const mesh of meshes) mesh.visible = false;
  for (const [name, kind] of kinds) {
    const own = kind.map((mesh) => mesh.material);
    for (const mesh of kind) {
      mesh.visible = true;
      mesh.material = isInstanced(mesh) ? instanced : plain;
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, dots);
    let covered = 0;
    for (let at = 0; at < dots.length; at += 4) covered += dots[at];
    layers[name] = covered / (width * height);
    kind.forEach((mesh, at) => {
      mesh.visible = false;
      mesh.material = own[at];
    });
  }
  meshes.forEach((mesh, at) => {
    mesh.visible = wereShown[at];
  });
  scene.background = background;
  renderer.shadowMap.autoUpdate = shadowsRedrawn;
  return { whole, byKind, layers };
}

const browser = await chromium.launch(playwrightConfig.use?.launchOptions);
const context = await browser.newContext({ viewport: { width: 800, height: 450 } });
const { page } = await openScenePage(context, path.resolve(values.page));
const thousands = (triangles: number) => `${String(Math.round(triangles / 1000)).padStart(6)}k`;

for (const { name, pose, aboveGround, fieldOfView } of views) {
  const view: ReferenceView = {
    name,
    shows: 'a view whose frame is counted',
    pose,
    heightIsAboveGround: aboveGround ?? false,
    fieldOfView: fieldOfView ?? FIELD_OF_VIEW,
    moments: [{ waveTime: 20, wind: 0.66, cloudCover: 0.2, sun: { dayPhase: 0.5 } }],
  };
  await showMoment(page, view, view.moments[0]);
  const counted = await page.evaluate(countAFrame, [values.layers, values.shadows] as const);

  const { whole } = counted;
  console.log(
    `\n== ${name}: ${Math.round(whole.triangles / 1000)} thousand triangles in ${whole.draws} draws`,
  );
  const rows = Object.entries(counted.byKind).sort((a, b) => b[1].triangles - a[1].triangles);
  const pictures = new Map<string, { triangles: number; draws: number }>();
  for (const [key, entry] of rows) {
    const into = key.split(' | ')[0];
    const total = pictures.get(into) ?? { triangles: 0, draws: 0 };
    total.triangles += entry.triangles;
    total.draws += entry.draws;
    pictures.set(into, total);
  }
  for (const [into, total] of pictures) {
    console.log(`   ${into.padEnd(24)} ${thousands(total.triangles)} in ${total.draws} draws`);
  }
  for (const [key, entry] of rows.slice(0, Number(values.top))) {
    console.log(
      `   ${key.padEnd(58)} ${thousands(entry.triangles)} ${String(entry.draws).padStart(4)}`,
    );
  }
  if (values.layers) {
    const byLayers = Object.entries(counted.layers).sort((a, b) => b[1] - a[1]);
    const allTold = byLayers.reduce((sum, [, each]) => sum + each, 0);
    console.log(`   layers over the screen, all told: ${allTold.toFixed(2)}`);
    for (const [kind, each] of byLayers.slice(0, 22)) {
      console.log(`     ${kind.padEnd(46)} ${each.toFixed(3)}`);
    }
  }
}
await browser.close();
