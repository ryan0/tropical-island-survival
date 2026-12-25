import { windSpeedConfig } from './sky-config';

const { full, risesBy } = windSpeedConfig;

/**
 * How strong a wind of so many kilometres an hour is, as everything that the wind moves counts it:
 * 0 none to 1, the most the sea and the plants are made for.
 */
export function windStrengthAt(kilometresAnHour: number): number {
  return Math.min(Math.max(kilometresAnHour, 0) / full, 1) ** risesBy;
}

/** The other way about: how many kilometres an hour a wind of this strength blows. */
export function windSpeedAt(strength: number): number {
  return full * Math.max(strength, 0) ** (1 / risesBy);
}

/** What a sailor calls a wind of so many kilometres an hour (Beaufort's scale). */
export function windsName(kilometresAnHour: number): string {
  const { names, strongerThanAll } = windSpeedConfig;
  return names.find(([below]) => kilometresAnHour < below)?.[1] ?? strongerThanAll;
}
