import { estimatedOneRepMax, isBetterSet } from './lifts';

describe('estimatedOneRepMax', () => {
  it('uses the Epley formula, rounded to the pound', () => {
    expect(estimatedOneRepMax(135, 8)).toBe(171); // 135 x 1.2667 = 171.0
    expect(estimatedOneRepMax(225, 5)).toBe(263); // 225 x 1.1667 = 262.5
  });

  it('returns the weight itself for a single rep, and 0 for bodyweight', () => {
    expect(estimatedOneRepMax(315, 1)).toBe(315);
    expect(estimatedOneRepMax(0, 12)).toBe(0);
  });
});

describe('isBetterSet', () => {
  it('prefers more weight, then more reps at the same weight', () => {
    expect(isBetterSet({ weightLbs: 145, reps: 3 }, { weightLbs: 135, reps: 10 })).toBe(true);
    expect(isBetterSet({ weightLbs: 135, reps: 9 }, { weightLbs: 135, reps: 8 })).toBe(true);
  });

  it('is false for a tie or a weaker set', () => {
    expect(isBetterSet({ weightLbs: 135, reps: 8 }, { weightLbs: 135, reps: 8 })).toBe(false);
    expect(isBetterSet({ weightLbs: 125, reps: 20 }, { weightLbs: 135, reps: 1 })).toBe(false);
  });
});
