import type { RecordedUnder } from './frame-recording';

// Who holds a slow frame: the graphics card, by the dots it colours or by its corners; or the program and
// the browser, by how much they say to it. A faster way of saying it (docs/research/engine-alternatives.md)
// is worth nothing where the card holds the frame, and only the phone can say which does. So the same frame
// is drawn with less and less asked of the card, and the program going through all of it each time. The
// debug panel records the frames so, and so does the measuring page (tools/phone/places.ts).

/** As much of three.js's renderer as is asked of it here. */
interface Renderer {
  getContext(): WebGLRenderingContext | WebGL2RenderingContext;
  /** Has three.js take nothing for granted of how the card was last set. */
  resetState(): void;
}

type Call = (...given: unknown[]) => unknown;
/** Has a call of the graphics context do something else, which is given the call itself. */
type Cover = (name: string, how: (own: Call) => Call) => void;

/** Each call that draws, and which of its arguments is how many corners. */
const DRAWING_CALLS = {
  drawElements: 1,
  drawElementsInstanced: 1,
  drawArrays: 2,
  drawArraysInstanced: 2,
} as const;

/**
 * What is asked of the card, each less than the one before it. (All of the sea is drawn throughout: a card
 * that draws nothing says that none of it shows, and the program would leave it out: sea/sea-in-view.ts.)
 */
const ASKED = {
  'all of the sea drawn': () => undefined,
  'one dot coloured': (gl: WebGL2RenderingContext, cover: Cover) => {
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    cover('scissor', () => () => undefined);
    cover('disable', (own) => (what) => (what === gl.SCISSOR_TEST ? undefined : own(what)));
  },
  'no corners drawn': (_: WebGL2RenderingContext, cover: Cover) => {
    for (const [name, cornersAre] of Object.entries(DRAWING_CALLS)) {
      cover(name, (own) => (...given) => {
        given[cornersAre] = 0;
        return own(...given);
      });
    }
  },
  'no draw asked for': (_: WebGL2RenderingContext, cover: Cover) => {
    for (const name of Object.keys(DRAWING_CALLS)) cover(name, () => () => undefined);
  },
} as const;

export type AskedOfTheCard = keyof typeof ASKED;
export const ASKED_LESS_AND_LESS = Object.keys(ASKED) as AskedOfTheCard[];

/** Asks no more of the graphics card than this, until what it gives back is called. */
export function askOnly(which: AskedOfTheCard, renderer: Renderer): () => void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  // (a call put on the context itself is met before the browser's own, and taken off again uncovers it)
  const calls = gl as unknown as Record<string, Call>;
  const covered: string[] = [];
  const cover: Cover = (name, how) => {
    calls[name] = how(calls[name].bind(gl));
    covered.push(name);
  };
  cover('getQueryParameter', (own) => (query, what) => {
    const answer = own(query, what);
    return what === gl.QUERY_RESULT && !answer ? 1 : answer;
  });
  ASKED[which](gl, cover);
  return () => {
    for (const name of covered) Reflect.deleteProperty(gl, name);
    renderer.resetState();
  };
}

/** Conditions for the frames to be recorded under in turn, from one spot (core/frame-recording.ts). */
export function whoHoldsTheFrameInTurn(renderer: Renderer): RecordedUnder[] {
  const under = (which: AskedOfTheCard, name: string = which): RecordedUnder => {
    let askAllAgain = (): void => undefined;
    return {
      name,
      set(isOn) {
        if (isOn) askAllAgain = askOnly(which, renderer);
        else askAllAgain();
      },
    };
  };
  const [first] = ASKED_LESS_AND_LESS;
  return [...ASKED_LESS_AND_LESS.map((which) => under(which)), under(first, `${first}, again`)];
}
