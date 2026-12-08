import { unpackScannedShape, type ScannedShape } from './scanned-shape';
import driftwoodLimb from './scans/driftwood-limb.scan?url';
import driftwoodLimbAfar from './scans/driftwood-limb-afar.scan?url';
import driftwoodLog from './scans/driftwood-log.scan?url';
import driftwoodLogAfar from './scans/driftwood-log-afar.scan?url';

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
}

async function read(file: string): Promise<ScannedShape> {
  return unpackScannedShape(await (await fetch(file)).arrayBuffer());
}

async function readScan(near: string, afar: string): Promise<Scan> {
  const [nearShape, afarShape] = await Promise.all([read(near), read(afar)]);
  return { near: nearShape, afar: afarShape };
}

export async function readPlantScans(): Promise<PlantScans> {
  const [limb, log] = await Promise.all([
    readScan(driftwoodLimb, driftwoodLimbAfar),
    readScan(driftwoodLog, driftwoodLogAfar),
  ]);
  return { driftwoodLimb: limb, driftwoodLog: log };
}
