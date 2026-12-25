/**
 * Things kept by the square of the map each stands in, so that what is near a place is found without
 * asking after them all.
 */
export interface KeptBySquare<Thing> {
  add(x: number, z: number, thing: Thing): void;
  /**
   * Whether anything in the square of a place, or in the eight round it, passes a test: so all that
   * stands within a square's side of the place is asked.
   */
  someNear(x: number, z: number, passes: (thing: Thing) => boolean): boolean;
  /** Every one of the things that `someNear` would ask. */
  forEachNear(x: number, z: number, visit: (thing: Thing) => void): void;
}

/** More squares than the atoll is across. */
const SQUARES_IN_A_ROW = 4096;

export function createKeptBySquare<Thing>(side: number): KeptBySquare<Thing> {
  // (by a number and not by a text: made of text, the keys were half of all that the corals' asking took)
  const squares = new Map<number, Thing[]>();
  const keyOf = (column: number, row: number) => row * SQUARES_IN_A_ROW + column;

  function someNear(x: number, z: number, passes: (thing: Thing) => boolean): boolean {
    const column = Math.floor(x / side);
    const row = Math.floor(z / side);
    for (let down = -1; down <= 1; down++) {
      for (let across = -1; across <= 1; across++) {
        if (squares.get(keyOf(column + across, row + down))?.some(passes) === true) return true;
      }
    }
    return false;
  }

  return {
    someNear,
    add(x, z, thing) {
      const key = keyOf(Math.floor(x / side), Math.floor(z / side));
      const here = squares.get(key);
      if (here === undefined) squares.set(key, [thing]);
      else here.push(thing);
    },

    forEachNear(x, z, visit) {
      someNear(x, z, (thing) => {
        visit(thing);
        return false;
      });
    },
  };
}
