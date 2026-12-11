import type { JSX } from 'react';
import { daysBetween } from '../domain/membership';
import type { ProgressPoint } from '../services/lifts/LiftService';
import { niceRange, scale, shortDate } from './chartScale';

/**
 * A line chart of one exercise over time: the heaviest set of each workout
 * day, spaced by date. Weight is what personal records are ranked on, so the
 * line and the "New personal record!" message always agree. Plain SVG, styled by
 * the app's theme colors so it works in light and dark mode. Each point has a
 * tooltip; the history table underneath has the exact numbers.
 */
interface LiftProgressChartProps {
  exerciseName: string;
  points: ProgressPoint[];
}

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 14, right: 70, bottom: 30, left: 46 };
const POINT_RADIUS = 4.5;
const HIT_RADIUS = 12;
const LABEL_GAP = 8;
/** A line needs two days to show a trend. */
const MIN_POINTS = 2;

export default function LiftProgressChart({ exerciseName, points }: LiftProgressChartProps): JSX.Element {
  if (points.length < MIN_POINTS) {
    return <p className="hint">Log {exerciseName} on two different days to see a progress chart.</p>;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const span = daysBetween(first.date, last.date);
  const y = niceRange(points.map((p) => p.weightLbs));
  const xOf = (p: ProgressPoint): number => scale(daysBetween(first.date, p.date), 0, span, PAD.left, WIDTH - PAD.right);
  const yOf = (value: number): number => scale(value, y.min, y.max, HEIGHT - PAD.bottom, PAD.top);
  const summary =
    `Heaviest ${exerciseName} set each day: ${first.weightLbs} lbs on ${shortDate(first.date)}, ` +
    `${last.weightLbs} lbs on ${shortDate(last.date)}, over ${points.length} workouts`;

  return (
    <figure className="chart">
      <figcaption>Progress: heaviest set each day (lbs)</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary}>
        {y.ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={PAD.left} x2={WIDTH - PAD.right} y1={yOf(t)} y2={yOf(t)} />
            <text x={PAD.left - LABEL_GAP} y={yOf(t)} textAnchor="end" dominantBaseline="middle">
              {t}
            </text>
          </g>
        ))}
        <text x={xOf(first)} y={HEIGHT - LABEL_GAP} textAnchor="start">
          {shortDate(first.date)}
        </text>
        <text x={xOf(last)} y={HEIGHT - LABEL_GAP} textAnchor="end">
          {shortDate(last.date)}
        </text>
        <polyline className="line" points={points.map((p) => `${xOf(p)},${yOf(p.weightLbs)}`).join(' ')} />
        {points.map((p) => (
          <g key={p.date}>
            <circle className="point" cx={xOf(p)} cy={yOf(p.weightLbs)} r={POINT_RADIUS} />
            <circle className="hit" cx={xOf(p)} cy={yOf(p.weightLbs)} r={HIT_RADIUS}>
              <title>{`${shortDate(p.date)}: ${p.weightLbs} lbs x ${p.reps} (estimated 1-rep max ${p.estimatedOneRepMax} lbs)`}</title>
            </circle>
          </g>
        ))}
        <text className="value" x={xOf(last) + LABEL_GAP + POINT_RADIUS} y={yOf(last.weightLbs)} dominantBaseline="middle">
          {last.weightLbs} lbs
        </text>
      </svg>
    </figure>
  );
}
