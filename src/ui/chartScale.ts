/**
 * Axis math for the lift progress chart, kept out of the component so it can
 * be tested on its own.
 */

/** Gridline steps to choose from, smallest first. */
// eslint-disable-next-line no-magic-numbers -- this list is itself the named constant
const TICK_STEPS = [5, 10, 20, 25, 50, 100, 200, 250, 500];
const MIDDLE = 0.5;
/** At most this many gaps between gridlines, so labels stay readable. */
const MAX_GAPS = 4;

export interface Range {
  min: number;
  max: number;
  ticks: number[];
}

/** A y-axis range that includes every value, rounded out to tidy gridlines and never below 0. */
export function niceRange(values: number[]): Range {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const step = TICK_STEPS.find((s) => Math.ceil(high / s) - Math.floor(low / s) <= MAX_GAPS) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const min = Math.max(0, Math.floor(low / step) * step);
  const max = Math.max(Math.ceil(high / step) * step, min + step);
  const ticks: number[] = [];
  for (let t = min; t <= max; t += step) ticks.push(t);
  return { min, max, ticks };
}

/** Maps a value in [from, to] onto [start, end]; the middle when from equals to. */
export function scale(value: number, from: number, to: number, start: number, end: number): number {
  if (from === to) return start + (end - start) * MIDDLE;
  return start + ((value - from) / (to - from)) * (end - start);
}

/** "Dec 9" from "2026-12-09". */
export function shortDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
