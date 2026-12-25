// The dots of a picture's part, photograph or ours. Read with ffmpeg, which the project already asks for (it cuts
// the wave videos into stills), so that photographs in any format can be measured.

import { execFileSync } from 'node:child_process';
import type { Size } from './island-page.ts';

/** Red, green and blue as a picture stores them, each 0 to 255. */
export type Dot = readonly [red: number, green: number, blue: number];

export interface Box extends Size {
  left: number;
  top: number;
}

const CHANNELS = 3;

export function sizeOf(picture: string): Size {
  const answer = execFileSync(
    'ffprobe',
    [
      ...['-v', 'error', '-select_streams', 'v:0'],
      ...['-show_entries', 'stream=width,height', '-of', 'csv=p=0', picture],
    ],
    { encoding: 'utf8' },
  );
  const [width, height] = answer.trim().split(',').map(Number);
  if (!(width > 0 && height > 0)) throw new Error(`${picture} has no size that can be read`);
  return { width, height };
}

/** A box of a picture shrunk to so many dots, each the average of those it stands for: row by row from the top. */
export function dotsIn(picture: string, box: Box, across: number, down: number): Dot[] {
  const raw = execFileSync(
    'ffmpeg',
    [
      ...['-v', 'error', '-i', picture],
      '-vf',
      `crop=${box.width}:${box.height}:${box.left}:${box.top},scale=${across}:${down}:flags=area`,
      ...['-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    ],
    { maxBuffer: across * down * CHANNELS + 1024 },
  );
  const dots: Dot[] = [];
  for (let at = 0; at + CHANNELS <= raw.length; at += CHANNELS) {
    dots.push([raw[at], raw[at + 1], raw[at + 2]]);
  }
  return dots;
}
