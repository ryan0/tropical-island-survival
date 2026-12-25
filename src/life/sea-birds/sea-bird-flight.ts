import { clamp, FULL_TURN, lengthOfSides, mix, smoothstep } from '../../core/maths';
import { within, type Random } from '../../core/random';
import type { GroundHeight, Point } from '../../world/landmarks';
import { ANY_DIRECTION } from '../../world/placing';
import type { StandingRoom } from '../../world/standing-room';
import { yawAlong } from '../yaw-along';
import { seaBirdsConfig as config } from './sea-birds-config';

// The way each sea bird flies: round and round a figure of eight of its own, which is known from
// the clock alone, so that how it leans into a turn and climbs follow from the curve itself. How
// high it goes at each point of the figure is worked out once, at start-up: low over the beach
// and the water, and over the tops of the trees where trees stand, which it begins to climb for
// in good time.

const GRAVITY = 9.81;
/** Points round the figure at which its height is kept. */
const POINTS = 160;
/** A tree this far (m) to either side of its way is one it climbs over: a palm leans, and its crown is not over its foot. */
const WIDTH_OF_WAY = 5;

export interface Flight {
  centreX: number;
  centreZ: number;
  reachX: number;
  reachZ: number;
  /** Which way the figure lies (its cosine and sine), and how far a bulge pulls it out of true. */
  liesCos: number;
  liesSin: number;
  bulge: number;
  bulgeAt: number;
  /** Radians a second round it; the sign is which way round. */
  pace: number;
  phase: number;
  wingPace: number;
  /** Its height at each point of the figure. */
  heights: Float32Array;
}

/** Where a bird is and how it holds itself, at one moment. Angles are radians. */
export interface Attitude {
  x: number;
  y: number;
  z: number;
  /** The height it flies at, about which each beat of its wings lifts it and lets it down. */
  height: number;
  yaw: number;
  /** Nose up, and right wing down. */
  pitch: number;
  bank: number;
  /** Its wings: how far up its arms are, how much further its hands, and how far back those are swept. */
  arm: number;
  hand: number;
  sweep: number;
  /** 0 with its wings open to 1 with them folded along its sides. */
  folded: number;
}

export function createAttitude(): Attitude {
  return {
    x: 0,
    y: 0,
    z: 0,
    height: 0,
    yaw: 0,
    pitch: 0,
    bank: 0,
    arm: 0,
    hand: 0,
    sweep: 0,
    folded: 0,
  };
}

/** The place on the figure at an angle round it, and how that changes with the angle, once and twice. */
interface OnFigure {
  x: number;
  z: number;
  dx: number;
  dz: number;
  ddx: number;
  ddz: number;
}
const createOnFigure = (): OnFigure => ({ x: 0, z: 0, dx: 0, dz: 0, ddx: 0, ddz: 0 });

function findOnFigure(flight: Flight, angle: number, at: OnFigure): void {
  const { reachX, reachZ, bulge, bulgeAt, liesCos, liesSin } = flight;
  const along = reachX * Math.cos(angle);
  const across = reachZ * Math.sin(2 * angle) + bulge * Math.sin(angle + bulgeAt);
  const dAlong = -reachX * Math.sin(angle);
  const dAcross = 2 * reachZ * Math.cos(2 * angle) + bulge * Math.cos(angle + bulgeAt);
  const ddAlong = -along;
  const ddAcross = -4 * reachZ * Math.sin(2 * angle) - bulge * Math.sin(angle + bulgeAt);
  at.x = flight.centreX + along * liesCos - across * liesSin;
  at.z = flight.centreZ + along * liesSin + across * liesCos;
  at.dx = dAlong * liesCos - dAcross * liesSin;
  at.dz = dAlong * liesSin + dAcross * liesCos;
  at.ddx = ddAlong * liesCos - ddAcross * liesSin;
  at.ddz = ddAlong * liesSin + ddAcross * liesCos;
}

export interface FlightRoom {
  groundHeight: GroundHeight;
  standingRoom: StandingRoom;
}

/** Its height at each point: its own, or clear of what stands there, climbed to and come down from no steeper than it can. */
function heightsRound(flight: Flight, room: FlightRoom, own: number, random: Random): Float32Array {
  const at = createOnFigure();
  const wavesAt = within(random, ANY_DIRECTION);
  const wanted = new Float32Array(POINTS);
  const fromBefore = new Float32Array(POINTS);
  for (let i = 0; i < POINTS; i++) {
    const angle = (i / POINTS) * FULL_TURN;
    findOnFigure(flight, angle, at);
    const leaves = room.standingRoom.leavesOver(at.x, at.z, WIDTH_OF_WAY);
    const clear =
      leaves > 0 ? room.groundHeight(at.x, at.z) + leaves + config.clearOfTrees : -Infinity;
    const wave = Math.sin(3 * angle + wavesAt) + 0.6 * Math.sin(2 * angle - wavesAt);
    wanted[i] = Math.max(own + config.drift * wave, clear);
    fromBefore[i] = (lengthOfSides(at.dx, at.dz) * FULL_TURN) / POINTS;
  }
  // (twice round each way, for what is climbed to may lie past the end of the list)
  for (let i = 0; i < 2 * POINTS; i++) {
    const to = i % POINTS;
    const from = (i + POINTS - 1) % POINTS;
    wanted[to] = Math.max(wanted[to], wanted[from] - config.climbs * fromBefore[to]);
  }
  for (let i = 2 * POINTS; i > 0; i--) {
    const to = i % POINTS;
    const from = (i + 1) % POINTS;
    wanted[to] = Math.max(wanted[to], wanted[from] - config.climbs * fromBefore[to]);
  }
  let heights = wanted;
  for (let round = 0; round < 6; round++) {
    heights = heights.map((height, i, all) => {
      const beside = all[(i + 1) % POINTS] + all[(i + POINTS - 1) % POINTS];
      return height / 2 + beside / 4;
    });
  }
  return heights;
}

export function createFlight(random: Random, home: Point, room: FlightRoom): Flight {
  const lies = within(random, ANY_DIRECTION);
  const flight: Flight = {
    centreX: home.x + within(random, config.centreX),
    centreZ: home.z + within(random, config.centreZ),
    reachX: within(random, config.reachX),
    reachZ: within(random, config.reachZ),
    liesCos: Math.cos(lies),
    liesSin: Math.sin(lies),
    bulge: within(random, config.bulge),
    bulgeAt: within(random, ANY_DIRECTION),
    pace: 0,
    phase: within(random, ANY_DIRECTION),
    wingPace: within(random, config.wingPace),
    heights: new Float32Array(POINTS),
  };
  const at = createOnFigure();
  let length = 0;
  for (let i = 0; i < POINTS; i++) {
    findOnFigure(flight, (i / POINTS) * FULL_TURN, at);
    length += (lengthOfSides(at.dx, at.dz) * FULL_TURN) / POINTS;
  }
  const oneWay = random() < 0.5 ? -1 : 1;
  flight.pace = (oneWay * FULL_TURN * within(random, config.speed)) / length;
  flight.heights = heightsRound(flight, room, within(random, config.height), random);
  return flight;
}

/** The same figure flown a little behind and beside, as a white tern flies with its mate. */
export function createMatesFlight(of: Flight, random: Random): Flight {
  const { behind, beside, above } = config.mate;
  return {
    ...of,
    centreX: of.centreX + beside,
    bulge: of.bulge + beside,
    phase: of.phase - Math.sign(of.pace) * behind,
    wingPace: within(random, config.wingPace),
    heights: of.heights.map((height) => height + above),
  };
}

/** Its height at an angle round the figure, by a curve through the four points about it. */
function heightAt(heights: Float32Array, angle: number): number {
  const along = ((((angle / FULL_TURN) % 1) + 1) % 1) * POINTS;
  const from = Math.floor(along);
  const share = along - from;
  const a = heights[(from + POINTS - 1) % POINTS];
  const b = heights[from % POINTS];
  const c = heights[(from + 1) % POINTS];
  const d = heights[(from + 2) % POINTS];
  return (
    b + 0.5 * share * (c - a + share * (2 * a - 5 * b + 4 * c - d + share * (3 * (b - c) + d - a)))
  );
}

const onFigure = createOnFigure();
const SLOPE_OVER = 0.01;

/** Fills in where a bird is on its figure at a time and how it holds itself. */
export function findAttitude(flight: Flight, time: number, attitude: Attitude): void {
  const { pace, phase, heights } = flight;
  const angle = pace * time + phase;
  findOnFigure(flight, angle, onFigure);
  const { dx, dz, ddx, ddz } = onFigure;
  const metresAnAngle = lengthOfSides(dx, dz);
  const height = heightAt(heights, angle);
  const way = Math.sign(pace);
  const climbs =
    (way * (heightAt(heights, angle + SLOPE_OVER) - height)) / (SLOPE_OVER * metresAnAngle);
  attitude.x = onFigure.x;
  attitude.height = height;
  attitude.z = onFigure.z;
  attitude.yaw = yawAlong(way * dx, way * dz);
  holdWings(flight, time, climbs, attitude);
  // What it leans by balances what the turn throws it out by: how fast it goes, times how fast it turns.
  const thrownOut = (way * pace * pace * (dx * ddz - dz * ddx)) / metresAnAngle;
  attitude.bank += clamp(
    Math.atan(thrownOut / GRAVITY) * config.leansBy,
    -config.steepestBank,
    config.steepestBank,
  );
}

/** Its wings, and what they do to its body, for a bird at `attitude.height` that climbs so steeply (metres a metre). */
export function holdWings(flight: Flight, time: number, climbs: number, attitude: Attitude): void {
  const { phase } = flight;
  // It beats its wings for a while and glides for a while; climbing, it beats, and coming down it glides.
  const { glide, beat } = config.wings;
  const wish =
    0.35 +
    Math.sin(0.61 * time + phase * 5) +
    0.6 * Math.sin(1.37 * time + phase * 11) +
    9 * climbs;
  const beats = smoothstep(-0.35, 0.35, wish);
  // (no two beats take as long, and the wing goes down faster than it comes up)
  const round = flight.wingPace * time + 1.4 * Math.sin(0.83 * time + phase) + phase * 7;
  const uneven = round + 0.35 * Math.cos(round);
  const depth = beats * (0.8 + 0.2 * Math.sin(0.47 * time + phase * 3));
  // (in a glide the air rocks it a little)
  const rocks = (1 - beats) * 0.04 * Math.sin(2.3 * time + phase * 2);
  attitude.arm =
    mix(glide.arm, beat.armMiddle, beats) + depth * beat.arm * Math.sin(uneven) + rocks;
  attitude.hand =
    mix(glide.hand, beat.handMiddle, beats) + depth * beat.hand * Math.sin(uneven - beat.handLags);
  // (its hands are drawn in as the wing comes up)
  attitude.sweep = mix(glide.sweep, 0, beats) + depth * beat.sweep * Math.max(0, Math.cos(uneven));
  attitude.folded = 0;
  attitude.bank = rocks;
  attitude.y = attitude.height - depth * beat.bodyRises * Math.sin(uneven);
  attitude.pitch = Math.atan(climbs) * 0.8 + 0.06 * beats;
}
