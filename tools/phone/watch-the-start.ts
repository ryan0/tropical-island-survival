// What the island's page waits for between being opened and showing its first picture. A phone's
// graphics driver builds the shaders in its own time, and to read a drawn picture back halts both
// it and the program: how long either takes there, no computer can say.

/** Milliseconds, from the page's opening to its first pictures drawn. */
export interface StartTimes {
  /** The longest it stood still at a stretch: nothing moves on the screen, and no touch is answered. */
  stoodStill: number;
  /** Waiting for the graphics driver to be done with shaders. */
  forShaders: number;
  /** Waiting for pictures drawn on the card to be read back to the program. */
  forReadBacks: number;
}

export interface WatchedWindow {
  __start: StartTimes;
}

/**
 * Runs in the island's page before anything of its own. (It is put there as text: it may use
 * nothing from outside itself.)
 */
export function watchTheStart(): void {
  const times: StartTimes = { stoodStill: 0, forShaders: 0, forReadBacks: 0 };
  (window as unknown as WatchedWindow).__start = times;
  const now = performance.now.bind(performance);
  new PerformanceObserver((list) => {
    for (const { duration } of list.getEntries()) {
      times.stoodStill = Math.max(times.stoodStill, duration);
    }
  }).observe({ type: 'longtask', buffered: true });

  type Asked = Record<string, (...given: unknown[]) => unknown>;
  function time(owner: object, names: string[], as: 'forShaders' | 'forReadBacks'): void {
    const asked = owner as Asked;
    for (const name of names) {
      const usual = asked[name];
      asked[name] = function (this: unknown, ...given) {
        const from = now();
        const answer = usual.apply(this, given);
        times[as] += now() - from;
        return answer;
      };
    }
  }
  const card = WebGL2RenderingContext.prototype;
  time(card, ['getProgramParameter', 'getProgramInfoLog', 'getShaderParameter'], 'forShaders');
  time(card, ['readPixels', 'getBufferSubData'], 'forReadBacks');
  time(CanvasRenderingContext2D.prototype, ['getImageData'], 'forReadBacks');
}
