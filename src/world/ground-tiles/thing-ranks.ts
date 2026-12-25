/**
 * The alpha of a ground tile: the rank of the thing that lies on top at each dot. The ground's shader shows what ranks
 * above a threshold, so that the thinner things lie the fewer of them show; and since a tile is read between its dots,
 * the outline of a thing is wherever its rank, falling off across its edge, meets the threshold.
 *
 * So the fall is made for being cut anywhere. Over one dot, as it was, a cut near its top or its bottom followed the dots
 * themselves, and at arm's length every leaf was a saw: a round one's outline wobbled by a sixth of a dot. Over three
 * dots it wobbles by a two-hundredth, but for the last tenth at either end. And ranks go down by equal ratios, not by equal
 * steps: with those, wherever few things lay the threshold was just below the rank of every one of them.
 */

/** The rank of what every other thing lies on; the topmost thing's is 1. */
export const LEAST_RANK = 0.1;

/** How far rank falls outside a thing's edge, and inside it, in dots. */
export const RANK_FALLS_OUTSIDE = 1.25;
const RANK_FALLS_INSIDE = 1.5;

// A dot holds one number while a tile is painted: the order of the thing whose rank it has (the first laid down is 1; 0 is
// bare ground) and, after the point, the share of its rank it has there. (Two arrays took a sixth longer to paint.)
const WHOLE = 0.998;

/** Each thing's whole rank, by its order, as if every thing covered as much ground as any other. */
export function evenRanks(things: number): Float32Array {
  const ranks = new Float32Array(things + 1);
  for (let order = 1; order <= things; order++) ranks[order] = LEAST_RANK ** (1 - order / things);
  return ranks;
}

/**
 * The share of its rank a thing has at a dot. outside: how far the dot lies outside its edge, in dots (below 0 inside).
 * halfWidth: how far its middle lies inside its edge there: a stem has its whole rank along its middle, however thin.
 */
export function shareOfRank(outside: number, halfWidth: number): number {
  const inside = halfWidth < RANK_FALLS_INSIDE ? halfWidth : RANK_FALLS_INSIDE;
  if (outside <= -inside) return 1;
  return outside >= RANK_FALLS_OUTSIDE
    ? 0
    : (RANK_FALLS_OUTSIDE - outside) / (RANK_FALLS_OUTSIDE + inside);
}

/** What a dot holds that has a thing's rank, or a share of it. */
export function laidAs(order: number, share: number): number {
  return order + share * WHOLE;
}

/** Gives a dot a thing's rank, or a share of it, unless it has a higher one. */
export function rankDot(
  laid: Float32Array,
  at: number,
  ranks: Float32Array,
  order: number,
  share: number,
): void {
  const under = laid[at];
  const orderUnder = under | 0;
  const here = share * WHOLE;
  if (ranks[order] * here > ranks[orderUnder] * (under - orderUnder)) laid[at] = order + here;
}

/**
 * Each thing's alpha where it has its whole rank, from 0 to 255, by the ground that things cover: as the threshold falls
 * from 1 to LEAST_RANK by equal ratios, equal shares of the covered ground come to show. dots: how many dots are each
 * thing's, by its order.
 */
export function alphasByGround(dots: Uint32Array): Float32Array {
  let covered = 0;
  for (let order = 1; order < dots.length; order++) covered += dots[order];
  const alphas = new Float32Array(dots.length);
  let above = 0;
  for (let order = dots.length - 1; order > 0; order--) {
    alphas[order] = 255 * LEAST_RANK ** ((above + dots[order] / 2) / covered);
    above += dots[order];
  }
  return alphas;
}

/** The alpha of a dot, 0 to 255. */
export function alphaOf(laid: number, alphas: Float32Array): number {
  const order = laid | 0;
  return order === 0 ? 0 : Math.max(1, alphas[order] * ((laid - order) / WHOLE) + 0.5);
}
