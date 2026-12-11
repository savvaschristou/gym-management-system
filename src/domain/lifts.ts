/**
 * Pure lift math, shared by LiftService and its tests.
 */

/** Epley formula: one-rep max = weight x (1 + reps / 30). */
const EPLEY_REPS_DIVISOR = 30;

/** Estimated one-rep max in whole pounds. A single rep is the weight itself. */
export function estimatedOneRepMax(weightLbs: number, reps: number): number {
  if (reps <= 1) return weightLbs;
  return Math.round(weightLbs * (1 + reps / EPLEY_REPS_DIVISOR));
}

interface SetLike {
  weightLbs: number;
  reps: number;
}

/** A beats b when it is heavier, or the same weight for more reps. */
export function isBetterSet(a: SetLike, b: SetLike): boolean {
  return a.weightLbs > b.weightLbs || (a.weightLbs === b.weightLbs && a.reps > b.reps);
}
