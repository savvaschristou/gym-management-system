import { render, screen } from '@testing-library/react';
import type { ProgressPoint } from '../services/lifts/LiftService';
import LiftProgressChart from './LiftProgressChart';

const points: ProgressPoint[] = [
  { date: '2026-11-18', weightLbs: 135, reps: 8, estimatedOneRepMax: 171 },
  { date: '2026-11-25', weightLbs: 145, reps: 6, estimatedOneRepMax: 174 },
  { date: '2026-12-09', weightLbs: 155, reps: 3, estimatedOneRepMax: 171 },
];

describe('LiftProgressChart', () => {
  it('plots the heaviest set each day, describes the trend for screen readers and labels the latest value', () => {
    render(<LiftProgressChart exerciseName="Bench Press" points={points} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Heaviest Bench Press set each day: 135 lbs on Nov 18, 155 lbs on Dec 9, over 3 workouts'
    );
    expect(screen.getByText('155 lbs')).toBeTruthy();
    expect(screen.getByText('Nov 18')).toBeTruthy();
  });

  it('gives each point a tooltip with the set behind it', () => {
    render(<LiftProgressChart exerciseName="Bench Press" points={points} />);
    expect(screen.getByText('Nov 25: 145 lbs x 6 (estimated 1-rep max 174 lbs)')).toBeTruthy();
  });

  it('asks for a second workout day before drawing a chart', () => {
    render(<LiftProgressChart exerciseName="Deadlift" points={points.slice(0, 1)} />);
    expect(screen.getByText('Log Deadlift on two different days to see a progress chart.')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });
});
