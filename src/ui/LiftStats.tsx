import type { JSX } from 'react';
import type { PersonalRecord, TrainingStats } from '../services/lifts/LiftService';
import Stat from './Stat';

/**
 * "Records and stats" on the member home page: training totals and the best
 * set for each exercise. The numbers come from LiftService.
 */
interface LiftStatsProps {
  stats: TrainingStats;
  records: PersonalRecord[];
}

export default function LiftStats({ stats, records }: LiftStatsProps): JSX.Element {
  return (
    <section>
      <h2>Records and stats</h2>
      <dl className="stats">
        <Stat label="Workouts" value={stats.workouts} />
        <Stat label="Sets" value={stats.sets} />
        <Stat label="Total lifted" value={`${stats.totalVolumeLbs.toLocaleString('en-US')} lbs`} />
      </dl>
      {records.length === 0 ? (
        <p>No personal records yet. Log a set to start.</p>
      ) : (
        <table aria-label="Personal records">
          <thead>
            <tr>
              <th>Exercise</th>
              <th>Best set</th>
              <th>Estimated 1-rep max</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.exercise.id}>
                <td>{r.exercise.name}</td>
                <td>
                  {r.weightLbs} lbs x {r.reps}
                </td>
                <td>{r.estimatedOneRepMax} lbs</td>
                <td>{r.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
