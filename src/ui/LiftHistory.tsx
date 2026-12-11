import type { JSX } from 'react';
import type { HistoryRow } from '../services/lifts/LiftService';

/** The history table under the lift form: every set of one exercise, newest day first. */
interface LiftHistoryProps {
  exerciseName: string;
  rows: HistoryRow[];
}

export default function LiftHistory({ exerciseName, rows }: LiftHistoryProps): JSX.Element {
  return (
    <>
      <h3>History: {exerciseName}</h3>
      {rows.length === 0 ? (
        <p>No sets logged yet</p>
      ) : (
        <table aria-label={`History: ${exerciseName}`}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Set</th>
              <th>Weight (lbs)</th>
              <th>Reps</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.date}-${row.setNumber}`}>
                <td>{row.date}</td>
                <td>{row.setNumber}</td>
                <td>{row.weightLbs}</td>
                <td>{row.reps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
