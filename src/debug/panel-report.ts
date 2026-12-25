import type { WebGLRenderer } from 'three';
import type { AutomaticQuality } from '../core/automatic-quality';
import type { FrameMeter } from '../core/frame-meter';
import { FULL_TURN, lengthOfSides } from '../core/maths';
import type { Sea } from '../sea/sea';
import type { BuildInfo } from '../ui/build-label';
import type { IslandShape } from '../world/island-shape';

/** The graphics card's own name for itself, where the browser will say. */
function graphicsCardName(context: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const extension = context.getExtension('WEBGL_debug_renderer_info');
    if (extension === null) return 'n/a';
    return String(context.getParameter(extension.UNMASKED_RENDERER_WEBGL));
  } catch {
    return 'n/a';
  }
}

function fragmentPrecisionBits(context: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    const format = context.getShaderPrecisionFormat(context.FRAGMENT_SHADER, context.HIGH_FLOAT);
    return format === null ? 'none' : String(format.precision);
  } catch {
    return 'n/a';
  }
}

/**
 * The lines at the top of the debug panel: which build this is and what it is running on.
 * They helped find a bug that showed only on one phone (docs/DEVICE_NOTES.md).
 */
export function describeBuild(
  renderer: WebGLRenderer,
  build: BuildInfo,
  { water, breaker, seaFloor }: Pick<Sea, 'water' | 'breaker' | 'seaFloor'>,
  quality: AutomaticQuality,
): string[] {
  const context = renderer.getContext();
  const webGl = renderer.capabilities.isWebGL2 ? '2' : '1';
  return [
    `build v${build.version} · ${build.commit} · WebGL${webGl} · frag highp bits ${fragmentPrecisionBits(context)} · three precision ${renderer.capabilities.precision}`,
    `GPU: ${graphicsCardName(context)}`,
    `water: ${water.waveMeshDescription} · breaker ${breaker.description} · quality stage ${quality.stage} · pixel ratio ${renderer.getPixelRatio()}`,
    `sea floor pictures: ${seaFloor.size} dots across, made in ${seaFloor.madeInMilliseconds.toFixed(0)} ms`,
  ];
}

/**
 * How fast the page is running and how much it is drawing, for the phone to report. A phone draws
 * no faster than its screen refreshes, so at full speed the frame rate says nothing of what is
 * to spare: the program's own time for a frame does.
 */
export function describeSpeed(renderer: WebGLRenderer, frames: FrameMeter): string {
  const { calls, triangles } = renderer.info.render;
  return [
    `${frames.framesPerSecond.toFixed(0)} frames a second`,
    `slowest ${frames.slowestFrameMilliseconds.toFixed(0)} ms`,
    `program ${frames.programMilliseconds.toFixed(1)} ms a frame`,
    `${calls} draws`,
    `${Math.round(triangles / 1000)} thousand triangles`,
  ].join(' · ');
}

/** The keys that fly, for whoever has a keyboard. */
export const FLYING_KEYS =
  'flying: Space up · C down (or Ctrl, but Ctrl with W closes the tab) · Shift fast · wheel sets the pace';

/**
 * Where the eye is, to say where something was seen: and the ground under it, and how far along
 * the reef and in which direction from the atoll's centre that is, as the island's shape counts
 * them (0 degrees east, 90 south).
 */
export function describeEye(eye: { x: number; y: number; z: number }, island: IslandShape): string {
  const direction = Math.atan2(eye.z, eye.x);
  const offshore = lengthOfSides(eye.x, eye.z) - island.radius(direction);
  const ground = island.groundHeight(eye.x, eye.z);
  const degrees = ((direction / FULL_TURN) * 360 + 360) % 360;
  return [
    `eye at x ${eye.x.toFixed(0)}, z ${eye.z.toFixed(0)}`,
    `${eye.y.toFixed(1)} m above the sea`,
    ground < 0 ? `floor ${(-ground).toFixed(1)} m down` : `ground ${ground.toFixed(1)} m up`,
    offshore > 0
      ? `${island.alongReef(offshore, direction).toFixed(0)} m along the reef at ${degrees.toFixed(0)}°`
      : `at ${degrees.toFixed(0)}°`,
  ].join(' · ');
}
