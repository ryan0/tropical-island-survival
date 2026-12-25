import type { Moment } from './moment';

export interface Clock {
  /** Takes the moment on to a new frame, dated `now` by the browser (milliseconds). */
  tick(now: number, isStopped: boolean): void;
}

// No frame is taken to be longer than this, however long the phone took over it.
const LONGEST_STEP = 0.05;

/** The scene's clock, which starts now. */
export function createClock(
  moment: Pick<Moment, 'begunAt' | 'sinceStart' | 'time' | 'realSeconds' | 'dt' | 'isClockStopped'>,
  /** What the shaders go by: a test that has stopped the clock says there what time it is. */
  uTime: { readonly value: number },
): Clock {
  const startedAt = performance.now();
  let lastFrameAt = startedAt;

  return {
    tick(now, isStopped) {
      moment.begunAt = performance.now();
      moment.realSeconds = (now - lastFrameAt) / 1000;
      // (never backwards: the browser may date the first frame from before the page had finished
      // building, by seconds on a slow start, and a step back in time undid the ending of the
      // flight that a trial had asked for, 30 November 2026)
      moment.dt = Math.max(0, Math.min(LONGEST_STEP, moment.realSeconds));
      moment.sinceStart = (now - startedAt) / 1000;
      moment.isClockStopped = isStopped;
      // (Whoever asks the wave model asks for the sea that is drawn, and with the clock stopped that one stands still.)
      moment.time = isStopped ? uTime.value : moment.sinceStart;
      lastFrameAt = now;
    },
  };
}
