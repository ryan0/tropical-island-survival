import type { PerspectiveCamera, Scene, Vector4, WebGLRenderer } from 'three';
import type { Player } from '../player/player';
import { frontPoint } from '../sea/breaker-shapes';
import type { Sea } from '../sea/sea';
import { waveShaderSource } from '../sea/sea-defines';
import type { SeaFloorPictures } from '../sea/sea-floor-pictures';
import type { DayCycle } from '../sky/day-cycle';
import type { IslandShape } from '../world/island-shape';
import type { StandingRoom } from '../world/standing-room';
import type { SharedUniforms } from './shared-uniforms';

// The tests drive the page through a few names on `window`; tests/scene-hooks.d.ts says what
// each is for. The same tests drive the last merged build, to compare the two, so a name changed
// here leaves one comparison without pictures from before. This is the only file that reads or
// writes them.

type CameraPose = readonly [x: number, y: number, z: number, yaw: number, pitch: number];

/** What the tests call on the page. */
interface SceneHooks {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  endIntro(): void;
  stopClockAt(waveTime: number): void;
  jumpToTimeOfDay(dayPhase: number): void;
  fixSunHeight(elevation: number): void;
  placePlayer(x: number, z: number, yaw: number, pitch: number): void;
  groundHeight(x: number, z: number): number;
  waveHeight(x: number, z: number, waveTime: number): number;
  /** How big the groundswell and the windswell are now, which the wave model reads. */
  swellStrengths: { x: number; y: number };
  /** How high each train of the wind's chop stands now, the four long ones and the four short (sea/chop.ts). */
  chop: { long: Vector4; short: Vector4 };
  islandRadius(direction: number): number;
  waveShaderSource(): string;
  seaFloor: SeaFloorPictures;
  /** The breaking front's cross-section (sea/breaker-shapes.ts), to draw beside footage. */
  breakerFrontPoint(
    partWay: number,
    crestStage: number,
    heaviness: number,
  ): readonly [number, number];
  /** How many plants stand, and how many pairs of them break the rule of space (world/standing-room.ts). */
  standing(): { standing: number; clashes: number };
}

declare global {
  interface Window {
    __scene?: SceneHooks;
    __isClockStopped?: boolean;
    __cameraPose?: CameraPose;
    __shapesChosenFrom?: readonly [x: number, y: number, z: number];
    __wind?: number;
    /** The groundswell as a share of an ordinary day's (sea/sea-state.ts). */
    __groundswell?: number;
    __cloudCover?: number;
    __isAutomaticQualityOff?: boolean;
    __cloudPictureWidth?: number;
    /** The program makes all there is at once, and lets no copy go (instance-cells.ts, let-go-once-sent.ts). */
    __holdsEverything?: boolean;
  }
}

/** The systems the tests reach into. */
export interface HookedSystems {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  uniforms: Pick<SharedUniforms, 'uTime' | 'uSwellStrengths' | 'uChopLong' | 'uChopShort'>;
  island: Pick<IslandShape, 'groundHeight' | 'radius'>;
  sea: Pick<Sea, 'waves' | 'defines' | 'seaFloor'>;
  standingRoom: Pick<StandingRoom, 'count'>;
  dayCycle: Pick<DayCycle, 'jumpTo' | 'fixSunHeight'>;
  player: Pick<Player, 'place' | 'endIntro'>;
}

export interface TestHooks {
  /** Asked for before the page was loaded: no automatic quality steps, and smaller cloud pictures. */
  readonly isAutomaticQualityOff: boolean;
  readonly cloudPictureWidth: number | undefined;
  /** While it is, the waves, the weather and the day stand still. */
  isClockStopped(): boolean;
  stopClock: (isStopped: boolean) => void;
  /** The weather a test has asked for while the clock is stopped, if it has. */
  cloudCover(): number | undefined;
  wind(): number | undefined;
  groundswell(): number | undefined;
  /** A pose a test has put the camera in, whatever the player does. */
  cameraPose(): CameraPose | undefined;
  /**
   * A spot a tool has the plants' shapes chosen from, wherever the picture is drawn from: the
   * same view with the shapes of a step back beside it shows what a step swaps and nothing else
   * (tools/look/walk-changes.ts).
   */
  shapesChosenFrom(): readonly [x: number, y: number, z: number] | undefined;
  install(systems: HookedSystems): void;
}

/** Whether a test or a tool, asking before the page was loaded, means to read all that is ever drawn. */
export function holdsEverything(): boolean {
  return window.__holdsEverything === true;
}

export function createTestHooks(): TestHooks {
  return {
    isAutomaticQualityOff: window.__isAutomaticQualityOff === true,
    cloudPictureWidth: window.__cloudPictureWidth,

    isClockStopped: () => window.__isClockStopped === true,
    stopClock(isStopped) {
      window.__isClockStopped = isStopped;
    },
    cloudCover: () => window.__cloudCover,
    wind: () => window.__wind,
    groundswell: () => window.__groundswell,
    cameraPose: () => window.__cameraPose,
    shapesChosenFrom: () => window.__shapesChosenFrom,

    install({ scene, camera, renderer, uniforms, island, sea, standingRoom, dayCycle, player }) {
      window.__scene = {
        scene,
        camera,
        renderer,
        endIntro() {
          player.endIntro();
        },
        stopClockAt(waveTime) {
          window.__isClockStopped = true;
          uniforms.uTime.value = waveTime;
        },
        jumpToTimeOfDay(dayPhase) {
          dayCycle.fixSunHeight(null);
          dayCycle.jumpTo(dayPhase);
        },
        fixSunHeight(elevation) {
          dayCycle.fixSunHeight(elevation);
        },
        placePlayer(x, z, yaw, pitch) {
          player.place(x, z, yaw, pitch);
        },
        groundHeight: island.groundHeight,
        waveHeight: sea.waves.heightAt,
        swellStrengths: uniforms.uSwellStrengths.value,
        chop: { long: uniforms.uChopLong.value, short: uniforms.uChopShort.value },
        islandRadius: island.radius,
        waveShaderSource: () => waveShaderSource(sea.defines),
        seaFloor: sea.seaFloor,
        breakerFrontPoint: frontPoint,
        standing: () => standingRoom.count(),
      };
    },
  };
}
