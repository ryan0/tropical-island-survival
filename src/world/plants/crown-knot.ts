// What crowds the top of a palm's trunk, where a bare pole would run into the fronds: bunches of
// nuts, and the stubs of old fronds, brown and frayed.

import { CylinderGeometry, SphereGeometry, type BufferGeometry } from 'three';
import type { ColouredShape } from './palm-shapes';
import { palmsConfig, type TrunkConfig, type TrunkDetail } from './palms-config';

// Turned by this from one to the next, nuts and stubs never line up (the golden angle).
const TURNED_FROM_THE_LAST = 2.4;

/**
 * Off the bark's picture: the bark's material knows a nut or a stub by it, and gives it no bark;
 * and it knows each bunch by its number (from 1), for not every palm bears them all.
 */
function withoutBark(shape: BufferGeometry, bunch = 0): BufferGeometry {
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, -1, -1 - bunch);
  return shape;
}

/** The nuts of the bunch that hangs on one side of the trunk; from afar the whole bunch is one lump. */
function createBunch(top: TrunkConfig['top'], bunch: number, detail: TrunkDetail): ColouredShape[] {
  const {
    nutsInABunch,
    radius,
    tallness,
    apart,
    out,
    belowTop,
    crowded,
    hangs,
    asOneLump,
    colours,
  } = palmsConfig.coconuts;
  const towards = bunch * apart;
  const x = top[0] + Math.cos(towards) * out;
  const z = Math.sin(towards) * out;
  const nuts = detail.isBunchOneLump ? 1 : nutsInABunch;
  return Array.from({ length: nuts }, (_, n) => {
    const nut = new SphereGeometry(
      detail.isBunchOneLump ? asOneLump : radius,
      detail.coconutSegmentsRound,
      detail.coconutSegmentsDown,
    );
    nut.scale(1, tallness, 1);
    const round = towards + n * TURNED_FROM_THE_LAST;
    const fromMiddle = detail.isBunchOneLump ? 0 : crowded;
    const down = detail.isBunchOneLump ? hangs / 2 : (hangs * n) / (nuts - 1);
    nut.translate(
      x + Math.cos(round) * fromMiddle,
      top[1] - belowTop - down,
      z + Math.sin(round) * fromMiddle,
    );
    return { shape: withoutBark(nut, bunch + 1), colour: colours[bunch % colours.length] };
  });
}

/** The foot of a frond that fell, still standing out from the trunk. */
function createStub(top: TrunkConfig['top'], n: number): ColouredShape {
  const { length, radiusAtTrunk, radiusAtEnd, leansOut, belowTop, eachLower, colour } =
    palmsConfig.oldFrondStubs;
  const stub = new CylinderGeometry(radiusAtEnd, radiusAtTrunk, length, 4, 1, true);
  stub.translate(0, length / 2, 0);
  stub.rotateZ(-leansOut);
  stub.rotateY(-n * TURNED_FROM_THE_LAST);
  stub.translate(top[0], top[1] - belowTop - n * eachLower, 0);
  return { shape: withoutBark(stub), colour };
}

export function createCrownKnot(top: TrunkConfig['top'], detail: TrunkDetail): ColouredShape[] {
  const bunches = Array.from({ length: palmsConfig.coconuts.bunches }, (_, bunch) =>
    createBunch(top, bunch, detail),
  ).flat();
  const stubs = Array.from({ length: detail.oldFrondStubs }, (_, n) => createStub(top, n));
  return [...bunches, ...stubs];
}
