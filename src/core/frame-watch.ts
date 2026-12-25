import type { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import type { WaveModel } from '../sea/wave-model';
import type { Lights } from '../sky/lights';
import type { FrameRateLabel } from '../ui/frame-rate-label';
import { createFrameMeter, type FrameMeter } from './frame-meter';
import { createFrameRecording, type FrameRecorded, type FrameRecording } from './frame-recording';
import type { Moment } from './moment';

export interface FrameWatchDependencies {
  renderer: WebGLRenderer;
  camera: PerspectiveCamera;
  waves: WaveModel;
  lights: Pick<Lights, 'timesShadowsDrawn'>;
  rateLabel: FrameRateLabel;
}

export interface FrameWatch {
  readonly meter: FrameMeter;
  readonly recording: FrameRecording;
  /** Once a frame, as soon as it is drawn: what it cost, and more of it while the frames are recorded. */
  update(moment: Moment): void;
}

/** How many shaders the graphics card has been given since the page began (three.js numbers them). */
function shadersBuiltSoFar(renderer: WebGLRenderer): number {
  let newest = -1;
  for (const { id } of renderer.info.programs ?? []) newest = Math.max(newest, id);
  return newest + 1;
}

/** Watches what the frames cost: for the frame rate in the corner, the debug panel, and the recording of the frames. */
export function createFrameWatch(dependencies: FrameWatchDependencies): FrameWatch {
  const { renderer, camera, waves, lights, rateLabel } = dependencies;
  const meter = createFrameMeter();
  const recording = createFrameRecording();
  const look: Vector3 = camera.position.clone();
  const recorded: FrameRecorded = {
    realSeconds: 0,
    programSeconds: 0,
    timesShadowsDrawn: 0,
    seaAtEye: 0,
    breakingAtEye: 0,
    isEyeUnderWater: false,
    draws: 0,
    triangles: 0,
    shadersBuilt: 0,
    eye: camera.position,
    look,
  };

  function record(moment: Moment, programSeconds: number): void {
    recorded.realSeconds = moment.realSeconds;
    recorded.programSeconds = programSeconds;
    recorded.timesShadowsDrawn = lights.timesShadowsDrawn;
    recorded.seaAtEye = waves.heightAt(camera.position.x, camera.position.z, moment.time);
    // (the wave model says what is breaking at the spot it was last asked the height of)
    const { bore, fallingLip, landingLip } = waves.spot;
    recorded.breakingAtEye = Math.max(bore, fallingLip, landingLip);
    recorded.isEyeUnderWater = moment.isCameraUnderWater;
    recorded.draws = renderer.info.render.calls;
    recorded.triangles = renderer.info.render.triangles;
    recorded.shadersBuilt = shadersBuiltSoFar(renderer);
    camera.getWorldDirection(look);
    recording.record(recorded);
  }

  return {
    meter,
    recording,

    update(moment) {
      const programSeconds = (performance.now() - moment.begunAt) / 1000;
      meter.update(moment.realSeconds, programSeconds);
      rateLabel.update(meter.framesPerSecond);
      if (recording.isUnderWay) record(moment, programSeconds);
    },
  };
}
