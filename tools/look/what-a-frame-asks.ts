import { chromium, type Page } from '@playwright/test';
import type {
  BufferGeometry,
  Camera,
  InstancedMesh,
  Material,
  Object3D,
  Scene,
  WebGLRenderer,
} from 'three';
import type { ReferenceView } from '../../tests/reference-views.ts';
import { openScenePage, showMoment } from '../../tests/scene-page.ts';
import { installDotCounter, type DotCounter } from './dots-counted.ts';

// What one frame asks of a phone's graphics card, as far as it can be counted on this machine: how
// many draws, how many corners and how much each hands on to the dots, how many dots, and how long
// the shader is that colours each. phone-estimate.ts makes a phone's frame of it. (Counts, and no
// times: this machine's own card was timed for it first, and with anything else going on here
// one build at one place came out at two and a half times itself.)

const ON_THE_CARD = [
  '--use-gl=angle',
  '--use-angle=gl-egl',
  '--ignore-gpu-blocklist',
  '--enable-gpu',
];
const PHONES_PAGE = { width: 412, height: 860 };
const PHONES_SHARPNESS = 1.5;
const PHONES_FIELD_OF_VIEW = 72;
const LONGEST_WAIT_TO_OPEN = 120_000;

export interface Standing {
  name: string;
  /** x, y, z, yaw, pitch. */
  pose: ReferenceView['pose'];
  aboveGround?: boolean;
  wind: number;
  cloudCover: number;
  dayPhase: number;
  /** The moment on the waves' clock. */
  at: number;
}

export interface Asked {
  draws: number;
  /** Thousands of corners worked out. */
  corners: number;
  /** Megabytes they hand on: a tile card writes each corner to memory with all its dots are told. */
  handedOn: number;
  /** Those corners, each times the sums and readings its shader's text has: thousands of millions. */
  cornerWork: number;
  /** Millions of dots coloured on the screen, those worked out and left out with them. */
  dots: number;
  /** Those dots, each times the sums and readings its shader's text has: thousands of millions. */
  work: number;
  /** The shaders that take most of the work. */
  longest: string[];
}

/** Runs in the page: counts one frame. */
function countAFrame(): Pick<Asked, 'draws' | 'corners' | 'handedOn' | 'cornerWork'> {
  const { renderer } = window.__scene as unknown as { renderer: WebGLRenderer };
  const counter = (window as unknown as { __dotCounter: DotCounter }).__dotCounter;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const NUMBERS_IN: Record<string, number> = {
    float: 1,
    vec2: 2,
    vec3: 3,
    vec4: 4,
    mat3: 9,
    mat4: 16,
  };
  const PLACE_ON_THE_SCREEN = 4;
  const BYTES_A_NUMBER = 4;
  const known = new Map<WebGLProgram, { bytes: number; length: number }>();
  /** What a corner drawn by this program hands on, but for what no dot reads; and its own shader's length. */
  function cornerOf(program: WebGLProgram): { bytes: number; length: number } {
    const already = known.get(program);
    if (already !== undefined) return already;
    const text = counter.translation(program, 'dots');
    let numbers = PLACE_ON_THE_SCREEN;
    for (const [, kind, name, many = '1'] of text.matchAll(
      /\bin (?:highp |mediump |lowp )?(\w+) (\w+)(?:\[(\d+)\])?;/g,
    )) {
      const isRead = text.split(name).length > 2;
      if (isRead) numbers += (NUMBERS_IN[kind] ?? 0) * Number(many);
    }
    const corner = {
      bytes: numbers * BYTES_A_NUMBER,
      length: counter.lengthOf(program, 'corners'),
    };
    known.set(program, corner);
    return corner;
  }

  let cornerWork = 0;
  let corners = 0;
  let bytes = 0;
  let draws = 0;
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
    const instances = (object as Partial<InstancedMesh>).isInstancedMesh
      ? (object as InstancedMesh).count
      : 1;
    const held = geometry.getAttribute('position').count;
    const inAll = geometry.getIndex()?.count ?? held;
    if (instances === 0 || inAll === 0) return;
    const drawn = Math.min(inAll, geometry.drawRange.count, group?.count ?? Infinity);
    const workedOut = (held * drawn * instances) / inAll;
    draws++;
    corners += workedOut;
    const corner = cornerOf(gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram);
    bytes += workedOut * corner.bytes;
    cornerWork += workedOut * corner.length;
  };
  window.__runFrames(1, 16);
  renderer.renderBufferDirect = usual;
  return { draws, corners: corners / 1e3, handedOn: bytes / 1e6, cornerWork: cornerWork / 1e9 };
}

/** Runs in the page: the dots each shader colours, times what it does for one. */
function countTheWork(): Pick<Asked, 'dots' | 'work' | 'longest'> {
  const counter = (window as unknown as { __dotCounter: DotCounter }).__dotCounter;
  const drawFrame = () => {
    window.__runFrames(1, 1);
  };
  counter.programsUsed();
  drawFrame();
  const programs = counter.programsUsed();
  let dots = 0;
  let work = 0;
  const shares: { text: string; its: number }[] = [];
  const AT_ONCE = 3;
  for (let first = 0; first < programs.length; first += AT_ONCE) {
    const some = programs.slice(first, first + AT_ONCE);
    counter.count(some, drawFrame).forEach((count, i) => {
      const length = counter.lengthOf(some[i], 'dots');
      const its = (count * length) / 1e9;
      dots += count / 1e6;
      work += its;
      shares.push({ text: `${(count / 1e6).toFixed(2)} M dots x ${length}`, its });
    });
  }
  shares.sort((a, b) => b.its - a.its);
  return { dots, work, longest: shares.slice(0, 6).map(({ text }) => text) };
}

async function askAt(page: Page, standing: Standing): Promise<Asked> {
  const moment = {
    waveTime: standing.at,
    wind: standing.wind,
    cloudCover: standing.cloudCover,
    sun: { dayPhase: standing.dayPhase },
  };
  const view: ReferenceView = {
    name: standing.name,
    shows: 'a view whose frame is counted',
    pose: standing.pose,
    heightIsAboveGround: standing.aboveGround ?? false,
    fieldOfView: PHONES_FIELD_OF_VIEW,
    moments: [moment],
  };
  await showMoment(page, view, moment);
  const counted = await page.evaluate(countAFrame);
  // (the dots at the sharpness of the game, whatever the browser's window has)
  await page.evaluate(
    ([sharpness, { width, height }]) => {
      const { renderer } = window.__scene as unknown as { renderer: WebGLRenderer };
      renderer.setPixelRatio(sharpness);
      renderer.setSize(width, height);
    },
    [PHONES_SHARPNESS, PHONES_PAGE] as const,
  );
  return { ...counted, ...(await page.evaluate(countTheWork)) };
}

/** What a frame of this build asks at each place. */
export async function whatFramesAsk(file: string, places: readonly Standing[]): Promise<Asked[]> {
  const browser = await chromium.launch({ args: ON_THE_CARD });
  try {
    const context = await browser.newContext({ viewport: PHONES_PAGE, deviceScaleFactor: 2.625 });
    // (a machine with much else to do is a minute over opening the page)
    context.setDefaultTimeout(LONGEST_WAIT_TO_OPEN);
    await context.addInitScript(installDotCounter);
    const { page, problems } = await openScenePage(context, file);
    if (problems.length > 0) throw new Error(problems[0]);
    const asked: Asked[] = [];
    for (const standing of places) asked.push(await askAt(page, standing));
    return asked;
  } finally {
    await browser.close();
  }
}
