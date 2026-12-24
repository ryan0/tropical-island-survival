import { unpackScannedShape, type ScannedShape } from './scanned-shape';
import driftwoodLimb from './scans/driftwood-limb.scan?url';
import driftwoodLimbAfar from './scans/driftwood-limb-afar.scan?url';
import driftwoodLog from './scans/driftwood-log.scan?url';
import driftwoodLogAfar from './scans/driftwood-log-afar.scan?url';
import driftwoodStickBroken from './scans/driftwood-stick-broken.scan?url';
import driftwoodStickBrokenAfar from './scans/driftwood-stick-broken-afar.scan?url';
import driftwoodStickCrooked from './scans/driftwood-stick-crooked.scan?url';
import driftwoodStickCrookedAfar from './scans/driftwood-stick-crooked-afar.scan?url';
import driftwoodStickForked from './scans/driftwood-stick-forked.scan?url';
import driftwoodStickForkedAfar from './scans/driftwood-stick-forked-afar.scan?url';

// Some things are not built by a rule but scanned from the real thing, and cut down to a few
// hundred triangles (tools/scans/, which says what is cut from which; CREDITS.md names whose
// each scan is). Like the photographs they are files, which a browser reads in its own time: so
// they are all read before anything is built.

/** A scanned thing: its shape for near the eye, and the same cut down further for far off. */
export interface Scan {
  near: ScannedShape;
  afar: ScannedShape;
}

/** Each lies along x, its lowest point at y = 0, in the scan's own metres (things-on-the-ground.ts makes driftwood of them). */
export interface PlantScans {
  /** A forked limb of dead wood, its ends broken off. */
  driftwoodLimb: Scan;
  /** A stouter length of dead wood, a knob at one end where two branches left it. */
  driftwoodLog: Scan;
  /** Three dry sticks: a short broken length, a crooked one as long as an arm, a longer one that forks into twigs. */
  driftwoodSticks: { broken: Scan; crooked: Scan; forked: Scan };
}

async function read(file: string): Promise<ScannedShape> {
  return unpackScannedShape(await (await fetch(file)).arrayBuffer());
}

async function readScan(near: string, afar: string): Promise<Scan> {
  const [nearShape, afarShape] = await Promise.all([read(near), read(afar)]);
  return { near: nearShape, afar: afarShape };
}

export async function readPlantScans(): Promise<PlantScans> {
  const [limb, log, broken, crooked, forked] = await Promise.all([
    readScan(driftwoodLimb, driftwoodLimbAfar),
    readScan(driftwoodLog, driftwoodLogAfar),
    readScan(driftwoodStickBroken, driftwoodStickBrokenAfar),
    readScan(driftwoodStickCrooked, driftwoodStickCrookedAfar),
    readScan(driftwoodStickForked, driftwoodStickForkedAfar),
  ]);
  return { driftwoodLimb: limb, driftwoodLog: log, driftwoodSticks: { broken, crooked, forked } };
}
