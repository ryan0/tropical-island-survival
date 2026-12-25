import type { Player } from '../player/player';
import type { DebugAction } from '../ui/debug-panel';

interface PlaceToFlyTo {
  label: string;
  /** The direction from the atoll's centre (radians: 0 east, a quarter turn south). */
  direction: number;
  /** How far out from the centre the eye is, and how high. */
  fromCentre: number;
  height: number;
  /** Whether it faces out to sea, or back at the atoll. */
  facesOut: boolean;
  /** How far down it looks (radians, negative down). */
  pitch: number;
}

function lookingOut(
  label: string,
  direction: number,
  fromCentre: number,
  height: number,
  pitch: number,
): PlaceToFlyTo {
  return { label, direction, fromCentre, height, facesOut: true, pitch };
}

function lookingBack(
  label: string,
  direction: number,
  fromCentre: number,
  height: number,
  pitch: number,
): PlaceToFlyTo {
  return { label, direction, fromCentre, height, facesOut: false, pitch };
}

/** Places to fly the eye to, for looking at the reef: direction, distance from the centre, height, pitch. */
const PLACES_TO_FLY_TO: PlaceToFlyTo[] = [
  lookingOut('home beach', 1.5708, 172, 6, -0.1),
  lookingOut('home basin', 1.62, 195, 25, -0.6),
  lookingOut('east basin', 0.31, 170, 30, -0.6),
  lookingOut('west basin', 3.47, 143, 30, -0.6),
  lookingOut('ridge', 1.5708, 286, 10, -0.3),
  lookingBack('reef front', 1.5708, 410, 12, -0.2),
  lookingOut('wide notch', 2.05, 235, 40, -0.75),
  lookingOut('east notch', 0.95, 245, 35, -0.75),
  lookingOut('small notch', 2.6, 240, 30, -0.75),
  lookingOut('east flank', 0.2, 235, 40, -0.7),
  lookingOut('pass', 3.55, 160, 45, -0.55),
  lookingBack('lee wall', 4.7124, 330, 20, -0.3),
  lookingOut('lagoon hole', 5.55, 20, 30, -0.75),
  lookingBack('above', 1.5708, 10, 395, -1.5),
];

/** The debug panel's buttons that fly the eye to a place. */
export function placesToFlyTo(player: Pick<Player, 'flyTo'>): DebugAction[] {
  return PLACES_TO_FLY_TO.map(({ label, direction, fromCentre, height, facesOut, pitch }) => ({
    label,
    run() {
      const outX = Math.cos(direction);
      const outZ = Math.sin(direction);
      // The eye looks along (-sin yaw, -cos yaw).
      const yaw = facesOut ? Math.atan2(-outX, -outZ) : Math.atan2(outX, outZ);
      player.flyTo(outX * fromCentre, height, outZ * fromCentre, yaw, pitch);
    },
  }));
}
