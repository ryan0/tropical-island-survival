import { A_PAUSE } from './frame-meter';
import { lengthOfSides } from './maths';

// The frames of some seconds kept one by one, and put into words: which came late, and what the
// late ones kept time with. On Ryan's phone the frame rate "dips cyclically" chest deep near the
// shore (30 November 2026), and a frame rate read by eye cannot say what the dips keep time
// with: a redrawing of the shadows, or the swell. Asked for with a button of the debug panel,
// which is shut meanwhile, since an open panel is itself work for the phone.
//
// And to say what a thing costs: the frames under each of several conditions in turn, from one
// spot in one run. (Two recordings made minutes apart, one with a switch on, were also 8 m
// apart, the view had turned and the weather had moved on: 6 December 2026.)

/** What a frame is recorded with. */
export interface FrameRecorded {
  /** The true time since the frame before. */
  realSeconds: number;
  /** What the program spent on this one. */
  programSeconds: number;
  /** How many times the shadows' picture has been drawn afresh since the page began. */
  timesShadowsDrawn: number;
  /** The height of the sea's surface where the eye is, in metres. */
  seaAtEye: number;
  /** How much of a breaking wave is at the eye, 0 to 1: its falling lip, or its broken front. */
  breakingAtEye: number;
  isEyeUnderWater: boolean;
  /** What the drawing onto the screen took: not the pictures drawn before it, nor the shadows'. */
  draws: number;
  triangles: number;
  /** How many shaders the graphics card has been given since the page began. */
  shadersBuilt: number;
  /** Where the eye is, and the way it looks (a vector of length 1). */
  eye: { x: number; y: number; z: number };
  look: { x: number; y: number; z: number };
}

/** A condition to record the frames under: set, recorded, and put back. */
export interface RecordedUnder {
  name: string;
  set: (on: boolean) => void;
}

export interface FrameRecording {
  readonly isUnderWay: boolean;
  /** Records the frames as things stand. `whenDone` is given what it found, in the panel's lines. */
  begin(whenDone: (found: string[]) => void): void;
  /** Records the frames under each condition in turn, for a few seconds each. */
  beginUnderEach(conditions: RecordedUnder[], whenDone: (found: string[]) => void): void;
  record(frame: FrameRecorded): void;
}

// As things stand: two of the main swell's periods and a little over. The panel's shutting and
// the finger's leaving the glass are not recorded.
const SECONDS_AS_THINGS_STAND = 24;
const SECONDS_BEFORE = 1;
// Under each condition: long enough to tell a frame in ten late from one in four, short enough
// that eight of them are done before the phone's screen goes dark. The shaders a condition has
// built anew are given time to be built before its frames count.
const SECONDS_UNDER_EACH = 4.5;
const SECONDS_BEFORE_EACH = 1.2;
const MOST_CONDITIONS = 8;
// The timeline has as many marks as a line of the phone's panel holds beside a name.
const MARKS = 40;
const SECONDS_A_MARK = SECONDS_AS_THINGS_STAND / MARKS;
// (room for a screen that shows 240 frames a second)
const MOST_FRAMES = Math.max(SECONDS_AS_THINGS_STAND, MOST_CONDITIONS * SECONDS_UNDER_EACH) * 240;
// One refresh of the screen is taken to be the wait of the frame a tenth of the way up from the
// quickest: the browser gives a frame to each refresh or to every second or third, so the waits
// are whole numbers of refreshes.
const REFRESH_FOUND_AT = 0.1;
const LATE_FROM_REFRESHES = 1.5;
const LATER_STILL_FROM_REFRESHES = 2.5;
// What a frame draws over its time reaches the screen some frames after, and how many is the
// browser's to say: the late frames are counted at each of this many frames after a redrawing
// of the shadows.
const FRAMES_AFTER = 8;
// A program that takes this share of a refresh over a frame has left the graphics card too little.
const PROGRAM_LONG_FROM = 0.7;
// A wave counts as breaking at the eye from this much of its lip or its broken front there.
const BREAKING_FROM = 0.1;
// What is drawn onto the screen is said to have changed if its triangles did by this share.
const VIEW_CHANGED_FROM = 0.05;

const NAME_WIDTH = 9;
const row = (name: string, marks: string[]): string => name.padEnd(NAME_WIDTH) + marks.join('');
// (a condition's line fits the phone's panel, 51 letters across: 21 for its name and 6 for each number)
const CONDITION_WIDTH = 21;
const columns = (name: string, ...numbers: string[]): string =>
  name.padEnd(CONDITION_WIDTH) + numbers.map((number) => number.padStart(6)).join('');
const milliseconds = (seconds: number): string => (seconds * 1000).toFixed(1);
const inAHundred = (some: number, of: number): string =>
  of === 0 ? 'none' : ((100 * some) / of).toFixed(0);
/** A mark for how many: a dot for none. */
const howMany = (count: number): string => (count === 0 ? '.' : count > 9 ? '+' : String(count));
/** A mark for a share, 0 to 1, in ninths: a dot for none. */
const inNinths = (share: number): string => howMany(Math.round(9 * share));

// A recording under each condition has the lit shaders built anew five times, on a phone whose
// driver has lost the graphics context over shaders before: the condition under way is written
// where the next load reads it, so that a page that ended says under which.
const UNDER_WAY_KEY = 'frames-recorded-under';

function noteUnderWay(name: string | null): void {
  try {
    if (name === null) localStorage.removeItem(UNDER_WAY_KEY);
    else localStorage.setItem(UNDER_WAY_KEY, name);
  } catch {
    // (a private window keeps nothing: the recording goes on without the note)
  }
}

/** What the last recording was under when the page ended, or null if it finished (or none was made). */
export function recordingLeftUnfinished(): string | null {
  try {
    return localStorage.getItem(UNDER_WAY_KEY);
  } catch {
    return null;
  }
}

interface Leg {
  name: string;
  set: (on: boolean) => void;
  seconds: number;
  secondsBefore: number;
}

export function createFrameRecording(): FrameRecording {
  const waits = new Float32Array(MOST_FRAMES);
  const programs = new Float32Array(MOST_FRAMES);
  const seas = new Float32Array(MOST_FRAMES);
  const breakings = new Float32Array(MOST_FRAMES);
  const triangles = new Float32Array(MOST_FRAMES);
  const markOf = new Uint8Array(MOST_FRAMES);
  const legOf = new Uint8Array(MOST_FRAMES);
  const shadowsDrawn = new Uint8Array(MOST_FRAMES);
  // (for each leg: the shaders built before its frames counted, and while they did)
  const shadersBuiltBefore = new Float32Array(MOST_CONDITIONS);
  const shadersBuiltWithin = new Float32Array(MOST_CONDITIONS);
  const firstEye = { x: 0, y: 0, z: 0 };
  const firstLook = { x: 0, y: 0, z: 0 };
  let legs: Leg[] = [];
  let leg = 0;
  let secondsInLeg = 0;
  let framesInLeg = 0;
  let secondsRecorded = 0;
  let frames = 0;
  let shadowsDrawnBefore = 0;
  let shadersBuiltBeforeFrame = 0;
  let isFirstFrameAsked = true;
  let framesUnderWater = 0;
  let pauses = 0;
  let fewestDraws = 0;
  let mostDraws = 0;
  let furthestMoved = 0;
  let leastAlike = 1;
  let whenDone: ((found: string[]) => void) | null = null;

  /** The wait of one refresh of the screen, and whether a frame waited longer. */
  function lateness(): { refresh: number; slowest: number; isLate: (frame: number) => boolean } {
    const ordered = waits.slice(0, frames).sort();
    const refresh = ordered[Math.floor(frames * REFRESH_FOUND_AT)];
    return {
      refresh,
      slowest: ordered[frames - 1],
      isLate: (frame) => waits[frame] > refresh * LATE_FROM_REFRESHES,
    };
  }

  /** Whether the eye and what it saw held still: without that, nothing else said is worth much. */
  function describeView(): string {
    let fewest = Infinity;
    let most = 0;
    for (let frame = 0; frame < frames; frame++) {
      fewest = Math.min(fewest, triangles[frame]);
      most = Math.max(most, triangles[frame]);
    }
    const turned = (Math.acos(Math.min(1, leastAlike)) * 180) / Math.PI;
    return `the eye moved ${furthestMoved.toFixed(1)} m and turned ${turned.toFixed(0)}° at the most · screen ${fewestDraws} to ${mostDraws} draws, ${Math.round(fewest / 1000)} to ${Math.round(most / 1000)} thousand triangles`;
  }

  function describeProgram(refresh: number): string {
    let sum = 0;
    let slowest = 0;
    let long = 0;
    for (let frame = 0; frame < frames; frame++) {
      sum += programs[frame];
      slowest = Math.max(slowest, programs[frame]);
      if (programs[frame] > refresh * PROGRAM_LONG_FROM) long++;
    }
    return `program ${milliseconds(sum / frames)} ms a frame, slowest ${milliseconds(slowest)}, long in ${long} frames`;
  }

  const asides = (): string[] => [
    ...(framesUnderWater > 0 ? [`the eye was under water in ${framesUnderWater} frames`] : []),
    ...(pauses > 0 ? [`${pauses} pauses of a second or more left out`] : []),
  ];

  /** One recording as things stand: the late frames along a line of time, beside what might make them. */
  function describeTimeline(): string[] {
    const { refresh, slowest, isLate } = lateness();
    let seaLowest = Infinity;
    let seaHighest = -Infinity;
    let fewestTriangles = Infinity;
    let mostTriangles = 0;
    for (let frame = 0; frame < frames; frame++) {
      seaLowest = Math.min(seaLowest, seas[frame]);
      seaHighest = Math.max(seaHighest, seas[frame]);
      fewestTriangles = Math.min(fewestTriangles, triangles[frame]);
      mostTriangles = Math.max(mostTriangles, triangles[frame]);
    }
    const seaRange = seaHighest - seaLowest || 1;
    const seaMiddle = (seaLowest + seaHighest) / 2;
    const hasViewChanged = mostTriangles > fewestTriangles * (1 + VIEW_CHANGED_FROM);

    let late = 0;
    let laterStill = 0;
    let redrawings = 0;
    let framesBreaking = 0;
    let lateBreaking = 0;
    let lateWithSeaHigh = 0;
    const lateAfterRedrawing = new Array<number>(FRAMES_AFTER).fill(0);
    const framesInMark = new Array<number>(MARKS).fill(0);
    const lateInMark = new Array<number>(MARKS).fill(0);
    const redrawnInMark = new Array<number>(MARKS).fill(0);
    const seaInMark = new Array<number>(MARKS).fill(0);
    const trianglesInMark = new Array<number>(MARKS).fill(0);
    const breakingInMark = new Array<number>(MARKS).fill(0);
    for (let frame = 0; frame < frames; frame++) {
      const mark = markOf[frame];
      const isBreaking = breakings[frame] > BREAKING_FROM;
      framesInMark[mark]++;
      seaInMark[mark] += seas[frame];
      trianglesInMark[mark] += triangles[frame];
      breakingInMark[mark] = Math.max(breakingInMark[mark], breakings[frame]);
      if (isBreaking) framesBreaking++;
      if (isLate(frame)) {
        late++;
        lateInMark[mark]++;
        if (waits[frame] > refresh * LATER_STILL_FROM_REFRESHES) laterStill++;
        if (isBreaking) lateBreaking++;
        if (seas[frame] > seaMiddle) lateWithSeaHigh++;
      }
      if (shadowsDrawn[frame] > 0) {
        redrawings++;
        redrawnInMark[mark]++;
        for (let after = 1; after <= FRAMES_AFTER; after++) {
          if (frame + after < frames && isLate(frame + after)) lateAfterRedrawing[after - 1]++;
        }
      }
    }
    const meanInNinths =
      (lowest: number, range: number) =>
      (sum: number, mark: number): string =>
        framesInMark[mark] === 0 ? ' ' : inNinths((sum / framesInMark[mark] - lowest) / range);

    return [
      `THE FRAMES OF ${secondsRecorded.toFixed(0)} s, the panel shut: ${frames} frames, ${(frames / secondsRecorded).toFixed(1)} a second`,
      `a refresh is ${milliseconds(refresh)} ms · on time ${frames - late}, late ${late}, of them by more than a refresh ${laterStill} · slowest ${milliseconds(slowest)} ms`,
      describeProgram(refresh),
      describeView(),
      `each mark ${SECONDS_A_MARK.toFixed(1)} s: late frames; shadows redrawn; the sea at the eye, in ninths from ${seaLowest.toFixed(2)} to ${seaHighest.toFixed(2)} m; a wave breaking at the eye, in ninths${hasViewChanged ? '; triangles on the screen, in ninths of their range' : ''}`,
      row('late', lateInMark.map(howMany)),
      row('shadows', redrawnInMark.map(howMany)),
      row('sea', seaInMark.map(meanInNinths(seaLowest, seaRange))),
      row('breaking', breakingInMark.map(inNinths)),
      ...(hasViewChanged
        ? [
            row(
              'screen',
              trianglesInMark.map(
                meanInNinths(fewestTriangles, mostTriangles - fewestTriangles || 1),
              ),
            ),
          ]
        : []),
      `shadows redrawn ${redrawings} times: late frames 1 to ${FRAMES_AFTER} frames after them: ${lateAfterRedrawing.join(' ')} (${inAHundred(late, frames)} in 100 of all frames are late)`,
      framesBreaking === 0
        ? `no wave broke at the eye · ${lateWithSeaHigh} late with the sea above its middle, ${late - lateWithSeaHigh} below`
        : `late: ${inAHundred(lateBreaking, framesBreaking)} in 100 of the ${framesBreaking} frames with a wave breaking at the eye, ${inAHundred(late - lateBreaking, frames - framesBreaking)} in 100 of the others · ${lateWithSeaHigh} late with the sea above its middle, ${late - lateWithSeaHigh} below`,
      ...asides(),
    ];
  }

  /** The frames under each condition in turn: a line for each. */
  function describeEach(): string[] {
    const { refresh, isLate } = lateness();
    const framesOf = new Array<number>(legs.length).fill(0);
    const secondsOf = new Array<number>(legs.length).fill(0);
    const lateOf = new Array<number>(legs.length).fill(0);
    const programOf = new Array<number>(legs.length).fill(0);
    for (let frame = 0; frame < frames; frame++) {
      framesOf[legOf[frame]]++;
      secondsOf[legOf[frame]] += waits[frame];
      programOf[legOf[frame]] += programs[frame];
      if (isLate(frame)) lateOf[legOf[frame]]++;
    }
    const builtWithin = legs.reduce((sum, _, index) => sum + shadersBuiltWithin[index], 0);
    return [
      `THE FRAMES UNDER EACH IN TURN, ${SECONDS_UNDER_EACH} s each, the panel shut · a refresh is ${milliseconds(refresh)} ms`,
      'frames a second; late frames in 100; milliseconds a frame, and of the program; shaders built anew for it',
      columns('', 'a sec', 'late', 'ms', 'prog', 'built'),
      ...legs.map(({ name }, index) =>
        columns(
          name,
          (framesOf[index] / secondsOf[index]).toFixed(1),
          inAHundred(lateOf[index], framesOf[index]),
          milliseconds(secondsOf[index] / framesOf[index]),
          milliseconds(programOf[index] / framesOf[index]),
          shadersBuiltBefore[index].toFixed(0),
        ),
      ),
      describeProgram(refresh),
      describeView(),
      ...(builtWithin > 0 ? [`${builtWithin} shaders were built while frames counted`] : []),
      ...asides(),
    ];
  }

  function beginLegs(asked: Leg[], done: (found: string[]) => void): void {
    whenDone = done;
    legs = asked;
    leg = 0;
    secondsInLeg = 0;
    framesInLeg = 0;
    secondsRecorded = 0;
    frames = 0;
    framesUnderWater = 0;
    pauses = 0;
    fewestDraws = Infinity;
    mostDraws = 0;
    furthestMoved = 0;
    leastAlike = 1;
    shadersBuiltBefore.fill(0);
    shadersBuiltWithin.fill(0);
    isFirstFrameAsked = true;
    noteUnderWay(legs[0].name);
    legs[0].set(true);
  }

  /** Ends the leg under way, and begins the next or says what was found. */
  function endLeg(): void {
    legs[leg].set(false);
    leg++;
    secondsInLeg = 0;
    framesInLeg = 0;
    if (leg < legs.length && frames < MOST_FRAMES) {
      noteUnderWay(legs[leg].name);
      legs[leg].set(true);
      return;
    }
    noteUnderWay(null);
    const done = whenDone;
    whenDone = null;
    done?.(legs.length === 1 ? describeTimeline() : describeEach());
  }

  return {
    get isUnderWay() {
      return whenDone !== null;
    },

    begin(done) {
      const asThingsStand = (): void => undefined;
      beginLegs(
        [
          {
            name: 'as things stand',
            set: asThingsStand,
            seconds: SECONDS_AS_THINGS_STAND,
            secondsBefore: SECONDS_BEFORE,
          },
        ],
        done,
      );
    },

    beginUnderEach(conditions, done) {
      if (conditions.length > MOST_CONDITIONS)
        throw new Error(`No more than ${MOST_CONDITIONS} conditions can be recorded in turn.`);
      beginLegs(
        conditions.map(({ name, set }) => ({
          name,
          set,
          seconds: SECONDS_UNDER_EACH,
          secondsBefore: SECONDS_BEFORE_EACH,
        })),
        done,
      );
    },

    record(frame) {
      if (whenDone === null) return;
      const redrawings = frame.timesShadowsDrawn - shadowsDrawnBefore;
      shadowsDrawnBefore = frame.timesShadowsDrawn;
      // (before the first frame asked of, the shaders built are the page's own)
      const shadersBuilt = isFirstFrameAsked ? 0 : frame.shadersBuilt - shadersBuiltBeforeFrame;
      shadersBuiltBeforeFrame = frame.shadersBuilt;
      isFirstFrameAsked = false;
      if (framesInLeg === 0) shadersBuiltBefore[leg] += shadersBuilt;
      else shadersBuiltWithin[leg] += shadersBuilt;
      if (frame.realSeconds >= A_PAUSE) {
        pauses++;
        return;
      }
      secondsInLeg += frame.realSeconds;
      if (secondsInLeg < legs[leg].secondsBefore) return;

      if (frames === 0) {
        firstEye.x = frame.eye.x;
        firstEye.y = frame.eye.y;
        firstEye.z = frame.eye.z;
        firstLook.x = frame.look.x;
        firstLook.y = frame.look.y;
        firstLook.z = frame.look.z;
      }
      furthestMoved = Math.max(
        furthestMoved,
        lengthOfSides(frame.eye.x - firstEye.x, frame.eye.y - firstEye.y, frame.eye.z - firstEye.z),
      );
      leastAlike = Math.min(
        leastAlike,
        frame.look.x * firstLook.x + frame.look.y * firstLook.y + frame.look.z * firstLook.z,
      );

      markOf[frames] = Math.min(MARKS - 1, Math.floor(secondsRecorded / SECONDS_A_MARK));
      legOf[frames] = leg;
      secondsRecorded += frame.realSeconds;
      waits[frames] = frame.realSeconds;
      programs[frames] = frame.programSeconds;
      seas[frames] = frame.seaAtEye;
      breakings[frames] = frame.breakingAtEye;
      triangles[frames] = frame.triangles;
      shadowsDrawn[frames] = Math.min(255, redrawings);
      if (frame.isEyeUnderWater) framesUnderWater++;
      fewestDraws = Math.min(fewestDraws, frame.draws);
      mostDraws = Math.max(mostDraws, frame.draws);
      frames++;
      framesInLeg++;
      const isLegOver = secondsInLeg >= legs[leg].secondsBefore + legs[leg].seconds;
      if (isLegOver || frames === MOST_FRAMES) endLeg();
    },
  };
}
