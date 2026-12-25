/**
 * A rectangle that lies turned on a picture, about a point of it: from where to where it reaches along the
 * way it points (`cos`, `sin`) and across that, in dots. What is painted dot by dot is walked over the box
 * it lies in, row by row.
 */
export interface TurnedBox {
  cos: number;
  sin: number;
  alongFrom: number;
  alongTo: number;
  acrossFrom: number;
  acrossTo: number;
}

const LEVEL = 1e-9;

/** How far above and below the point the box reaches. */
export function rowsOf(box: TurnedBox): [top: number, bottom: number] {
  const { cos, sin, alongFrom, alongTo, acrossFrom, acrossTo } = box;
  return [
    Math.min(alongFrom * sin, alongTo * sin) + Math.min(acrossFrom * cos, acrossTo * cos),
    Math.max(alongFrom * sin, alongTo * sin) + Math.max(acrossFrom * cos, acrossTo * cos),
  ];
}

/** From where to where a row lies inside a box: the end before the start where it misses it. */
export interface Columns {
  from: number;
  to: number;
}

/** Fills in the columns of the row `y` below the point (one record for them all: there are a million rows). */
export function findColumns(box: TurnedBox, y: number, columns: Columns): void {
  const { cos, sin, alongFrom, alongTo, acrossFrom, acrossTo } = box;
  let from = -Infinity;
  let to = Infinity;
  if (Math.abs(cos) > LEVEL) {
    const one = (alongFrom - y * sin) / cos;
    const other = (alongTo - y * sin) / cos;
    from = Math.min(one, other);
    to = Math.max(one, other);
  }
  if (Math.abs(sin) > LEVEL) {
    const one = (y * cos - acrossFrom) / sin;
    const other = (y * cos - acrossTo) / sin;
    from = Math.max(from, Math.min(one, other));
    to = Math.min(to, Math.max(one, other));
  }
  columns.from = from;
  columns.to = to;
}
