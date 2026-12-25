import type { Camera } from 'three';
import type { Player } from '../player/player';
import type { DayCycle } from '../sky/day-cycle';

// The browser may take the graphics context away from the page: for a fault in the graphics driver, or
// where another page wants the memory. It says so, and may give it back later with nothing in it. Then
// the page opens itself afresh, with the player where he was and at the same time of day.
//
// (three.js would go on, sending its own copies of everything again. But the pictures the page has
// drawn for itself would stay empty, and the sea dark; and to have those copies to send, the page
// would hold a hundred megabytes that nothing else reads: let-go-once-sent.ts.)

/** Where the player was as the context was lost. */
interface WhereHeWas {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  dayPhase: number;
}

const KEPT_AS = 'where-he-was-when-the-context-was-lost';
/**
 * A page opened afresh that loses its context again so soon has a fault of its own, and stays as it is
 * (seconds): it would open itself for ever.
 */
const TOO_SOON = 120;

function keep(whereHeWas: WhereHeWas): void {
  try {
    sessionStorage.setItem(KEPT_AS, JSON.stringify(whereHeWas));
  } catch {
    // (a browser told to keep nothing: he begins again where everyone does)
  }
}

/** What was kept, once: the page opened by hand later begins as usual. */
function takeWhatWasKept(): WhereHeWas | null {
  try {
    const kept = sessionStorage.getItem(KEPT_AS);
    sessionStorage.removeItem(KEPT_AS);
    return kept === null ? null : (JSON.parse(kept) as WhereHeWas);
  } catch {
    return null;
  }
}

/**
 * Has the page open itself afresh once the browser gives back a graphics context it has taken away; and in a
 * page that was opened so, puts the player and the day back where they were.
 */
export function reopenWhenContextIsLost(
  canvas: HTMLCanvasElement,
  camera: Pick<Camera, 'position' | 'rotation'>,
  player: Pick<Player, 'place' | 'endIntro'>,
  day: Pick<DayCycle, 'phase' | 'jumpTo'>,
): void {
  const whereHeWas = takeWhatWasKept();
  const whenGivenBack = (event: Event) => {
    // (three.js is not to know, or it would send the graphics card what the page no longer holds)
    event.stopImmediatePropagation();
    // (Inside another page, as tools/phone measures the island, what to do is for that page to say.)
    const isOnItsOwn = window.self === window.top;
    const isAgainTooSoon = whereHeWas !== null && performance.now() < TOO_SOON * 1000;
    if (!isOnItsOwn || isAgainTooSoon) return;

    keep({
      x: camera.position.x,
      z: camera.position.z,
      yaw: camera.rotation.y,
      pitch: camera.rotation.x,
      dayPhase: day.phase,
    });
    location.reload();
  };
  // (`capture`: before three.js, whose own listener was there first)
  canvas.addEventListener('webglcontextrestored', whenGivenBack, { capture: true });

  if (whereHeWas === null) return;
  player.place(whereHeWas.x, whereHeWas.z, whereHeWas.yaw, whereHeWas.pitch);
  player.endIntro();
  day.jumpTo(whereHeWas.dayPhase);
}
