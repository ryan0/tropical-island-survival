import type { PhoneReading } from './phones-frame.ts';

// What the owner's Pixel 10 was read at, by hand (docs/DEVICE_NOTES.md), beside what a frame of the very
// same build asks at that place (counted on 25 December 2026 by what-a-frame-asks.ts, each build made again
// from its commit). phone-estimate.ts is fitted to them. The readings give a place in words, so where he
// stood and which way he looked are our guess; and a range where he gave one.
//
// (The measuring page's own results, tools/phone, are worth more than all of these: the place, the
// moment and the build are known. Put them here in their stead.)

export const READINGS: readonly PhoneReading[] = [
  {
    build: '93f622c',
    place: 'shore, looking out',
    rate: [37, 44],
    sharper: 1,
    asked: { draws: 127, handedOn: 16.8, work: 2.425 },
  },
  {
    build: '93f622c',
    place: 'deeper water, out',
    rate: [50, 60],
    sharper: 1,
    asked: { draws: 93, handedOn: 10.1, work: 2.296 },
  },
  {
    build: '93f622c',
    place: 'the break, looking out',
    rate: [43, 47],
    sharper: 1,
    asked: { draws: 95, handedOn: 9.8, work: 2.095 },
  },
  {
    build: '93f622c',
    place: 'the break, looking back',
    rate: [33, 37],
    sharper: 1,
    asked: { draws: 574, handedOn: 59.6, work: 2.234 },
  },
  {
    build: '93f622c',
    place: 'deeper water, back',
    rate: [28, 32],
    sharper: 1,
    asked: { draws: 577, handedOn: 59, work: 2.111 },
  },
  {
    build: '93f622c',
    place: 'mid-island',
    rate: [40, 60],
    sharper: 1,
    asked: { draws: 266, handedOn: 81.3, work: 1.164 },
  },
  {
    build: '93f622c',
    place: 'shore at x 54, out',
    rate: [41, 41.6],
    sharper: 1,
    asked: { draws: 158, handedOn: 43.3, work: 1.893 },
  },
  {
    build: '3fda6e6',
    place: 'shore at x -21, out',
    rate: [22.7, 23.5],
    sharper: 1.5,
    asked: { draws: 146, handedOn: 23.8, work: 2.333 },
  },
  {
    build: '3fda6e6',
    place: 'deeper water, back',
    rate: [28, 28.1],
    sharper: 1.5,
    asked: { draws: 578, handedOn: 58.9, work: 2.149 },
  },
  {
    build: '1096fad',
    place: 'shore, looking out',
    rate: [43, 47],
    sharper: 1,
    asked: { draws: 128, handedOn: 16.7, work: 1.555 },
  },
  {
    build: '1096fad',
    place: 'deeper water, out',
    rate: [55, 60],
    sharper: 1,
    asked: { draws: 94, handedOn: 10.1, work: 1.86 },
  },
  {
    build: '1096fad',
    place: 'deeper water, back',
    rate: [30, 40],
    sharper: 1,
    asked: { draws: 578, handedOn: 58.9, work: 1.732 },
  },
  {
    build: '1096fad',
    place: 'the break, looking out',
    rate: [48, 52],
    sharper: 1,
    asked: { draws: 96, handedOn: 9.8, work: 1.676 },
  },
  {
    build: '1096fad',
    place: 'shore, looking inland',
    rate: [28, 32],
    sharper: 1,
    asked: { draws: 385, handedOn: 67.3, work: 2.12 },
  },
  {
    build: '8c1289c',
    place: 'the hedge',
    rate: [34, 36],
    sharper: 1,
    asked: { draws: 312, handedOn: 268.5, work: 1.819 },
  },
  {
    build: '7f584c8',
    place: 'shore, looking out',
    rate: [30, 40],
    sharper: 1,
    asked: { draws: 116, handedOn: 11.9, work: 1.271 },
  },
  {
    build: '7f584c8',
    place: 'shore, looking inland',
    rate: [40, 60],
    sharper: 1,
    asked: { draws: 272, handedOn: 60.8, work: 1.207 },
  },
  {
    build: '7f584c8',
    place: 'deeper water, out',
    rate: [50, 60],
    sharper: 1,
    asked: { draws: 89, handedOn: 6.1, work: 1.133 },
  },
  {
    build: '7f584c8',
    place: 'deeper water, back',
    rate: [43, 47],
    sharper: 1,
    asked: { draws: 287, handedOn: 60.8, work: 1.196 },
  },
  {
    build: '7f584c8',
    place: 'the break, looking out',
    rate: [48, 52],
    sharper: 1,
    asked: { draws: 88, handedOn: 6.1, work: 1.163 },
  },
  {
    build: '7f584c8',
    place: 'the break, looking back',
    rate: [31, 35],
    sharper: 1,
    asked: { draws: 267, handedOn: 60.6, work: 1.18 },
  },
  {
    build: '7f584c8',
    place: "the lagoon's shore",
    rate: [58, 60],
    sharper: 1,
    asked: { draws: 226, handedOn: 26, work: 0.994 },
  },
];
