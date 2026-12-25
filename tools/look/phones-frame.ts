import type { Asked } from './what-a-frame-asks.ts';

// The phone's frame as a sum: so much whatever is drawn, so much for each draw, for each megabyte
// the corners hand on, and for the work of colouring the dots. The four prices are fitted to what the
// phone was read at (phone-readings.ts).

export interface PhoneReading {
  /** The commit of the build. */
  build: string;
  place: string;
  /** Frames a second, the least and the most that were read. */
  rate: readonly [least: number, most: number];
  /** Dots each way against the game's own (the debug panel's `more dots` is 1.5). */
  sharper: number;
  asked: Pick<Asked, 'draws' | 'handedOn' | 'work'>;
}

/** Milliseconds: for a frame at all, a hundred draws, ten megabytes handed on, a thousand million sums for the dots. */
export type Prices = readonly number[];

// (the phone's page is held to 60 frames a second: whatever is quicker shows as this)
export const QUICKEST_SHOWN = 1000 / 60;
const STEPS = 60_000;

const amounts = (
  { draws, handedOn, work }: PhoneReading['asked'],
  sharper = 1,
): readonly number[] => [1, draws / 100, handedOn / 10, work * sharper ** 2];

/** What each of the four comes to, in milliseconds. */
export const partsOf = (prices: Prices, asked: PhoneReading['asked'], sharper = 1): number[] =>
  amounts(asked, sharper).map((amount, i) => amount * prices[i]);

export const estimate = (prices: Prices, asked: PhoneReading['asked'], sharper = 1): number =>
  partsOf(prices, asked, sharper).reduce((sum, part) => sum + part, 0);

export const readAs = ({ rate: [least, most] }: PhoneReading): number => 2000 / (least + most);

/** How far the sum is from what was read, as a share of it. */
export function errorOf(prices: Prices, reading: PhoneReading): number {
  const shown = Math.max(QUICKEST_SHOWN, estimate(prices, reading.asked, reading.sharper));
  return shown / readAs(reading) - 1;
}

/**
 * The prices that come nearest to all of the readings, none of them under nothing (a phone pays for
 * everything). A reading at the screen's own rate pulls only where the sum is over it; one given
 * as a wide range pulls less.
 */
export function fit(readings: readonly PhoneReading[]): Prices {
  const rows = readings.map((reading) => {
    const {
      rate: [least, most],
    } = reading;
    const spread = 0.05 + (most - least) / (most + least);
    return {
      amounts: amounts(reading.asked, reading.sharper),
      read: readAs(reading),
      weight: 1 / spread,
    };
  });
  const prices = [5, 1, 1, 5];
  // Each price in turn is moved to where it alone is best, over and over.
  const largest = prices.map((_, i) =>
    rows.reduce((sum, row) => sum + ((row.weight * row.amounts[i]) / row.read) ** 2, 0),
  );
  for (let step = 0; step < STEPS; step++) {
    const i = step % prices.length;
    let slope = 0;
    for (const row of rows) {
      const sum = row.amounts.reduce((total, amount, j) => total + amount * prices[j], 0);
      const isHidden = sum < QUICKEST_SHOWN && row.read < QUICKEST_SHOWN * 1.02;
      if (isHidden) continue;
      slope += (row.weight / row.read) ** 2 * (sum - row.read) * row.amounts[i];
    }
    prices[i] = Math.max(0, prices[i] - slope / largest[i]);
  }
  return prices;
}
