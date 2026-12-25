import type { PerspectiveCamera, Scene, Vector4, WebGLRenderer } from 'three';
import type { SeaFloorPictures } from '../sea/sea-floor-pictures';
import type { GroundHeight, IslandRadius } from '../world/landmarks';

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

/** The parts of the scene the tests reach into. */
export interface HookedSystems {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  groundHeight: GroundHeight;
  islandRadius: IslandRadius;
  waveHeight: (x: number, z: number, time: number) => number;
  swellStrengths: { x: number; y: number };
  /** How high each train of the wind's chop stands now, the four long ones and the four short (sea/chop.ts). */
  chop: { long: Vector4; short: Vector4 };
  waveShaderSource: () => string;
  seaFloor: SeaFloorPictures;
  /** The breaking front's cross-section (sea/breaker-shapes.ts), to draw beside footage. */
  breakerFrontPoint: (
    partWay: number,
    crestStage: number,
    heaviness: number,
  ) => readonly [number, number];
  standing: () => { standing: number; clashes: number };
  /** Sets the clock the waves run by. */
  setWaveTime: (time: number) => void;
  jumpToTimeOfDay: (phase: number) => void;
  fixSunHeight: (height: number | null) => void;
  placePlayer: (x: number, z: number, yaw: number, pitch: number) => void;
  endIntro: () => void;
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

    install(systems) {
      window.__scene = {
        scene: systems.scene,
        camera: systems.camera,
        renderer: systems.renderer,
        endIntro: systems.endIntro,
        stopClockAt(waveTime) {
          window.__isClockStopped = true;
          systems.setWaveTime(waveTime);
        },
        jumpToTimeOfDay(dayPhase) {
          systems.fixSunHeight(null);
          systems.jumpToTimeOfDay(dayPhase);
        },
        fixSunHeight: systems.fixSunHeight,
        placePlayer: systems.placePlayer,
        groundHeight: systems.groundHeight,
        waveHeight: systems.waveHeight,
        swellStrengths: systems.swellStrengths,
        chop: systems.chop,
        islandRadius: systems.islandRadius,
        waveShaderSource: systems.waveShaderSource,
        seaFloor: systems.seaFloor,
        breakerFrontPoint: systems.breakerFrontPoint,
        standing: systems.standing,
      };
    },
  };
}
