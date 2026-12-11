import { niceRange, scale, shortDate } from './chartScale';

describe('niceRange', () => {
  it('rounds out to tidy gridlines around the values', () => {
    expect(niceRange([171, 175, 186])).toEqual({ min: 170, max: 190, ticks: [170, 175, 180, 185, 190] });
    expect(niceRange([135, 263])).toEqual({ min: 100, max: 300, ticks: [100, 150, 200, 250, 300] });
  });

  it('keeps at most four gaps, never goes below 0, and still spans a single value', () => {
    expect(niceRange([0, 12]).min).toBe(0);
    expect(niceRange([150]).ticks).toEqual([150, 155]);
    expect(niceRange([5, 1900]).ticks.length).toBeLessThanOrEqual(5);
  });
});

describe('scale', () => {
  it('maps a value between two ranges, including flipped ones', () => {
    expect(scale(5, 0, 10, 0, 100)).toBe(50);
    expect(scale(170, 170, 190, 200, 0)).toBe(200);
  });

  it('puts a value in the middle when the input range is a single point', () => {
    expect(scale(3, 3, 3, 0, 100)).toBe(50);
  });
});

describe('shortDate', () => {
  it('formats a day as month and date', () => {
    expect(shortDate('2026-12-09')).toBe('Dec 9');
  });
});
