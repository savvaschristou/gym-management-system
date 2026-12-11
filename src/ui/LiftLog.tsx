import { useState } from 'react';
import type { FormEvent, JSX } from 'react';
import type { SessionUser } from '../domain/auth/User';
import type { LiftService } from '../services/lifts/LiftService';
import LiftHistory from './LiftHistory';
import LiftProgressChart from './LiftProgressChart';

/**
 * The member's lift log: pick an exercise, enter weight and reps, log the
 * set, and see the progress chart and history for that exercise underneath. Rules (validation,
 * sessions, set numbers, personal records) live in LiftService.
 */
interface LiftLogProps {
  service: LiftService;
  user: SessionUser;
  /** Called after a set is saved, so other parts of the page can refresh. */
  onLogged?: () => void;
}

export default function LiftLog({ service, user, onLogged }: LiftLogProps): JSX.Element {
  const exercises = service.listExercises();
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id ?? '');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const exerciseName = exercises.find((e) => e.id === exerciseId)?.name ?? '';

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    const result = service.logSet(user, { exerciseId, weightLbs: Number(weight), reps: Number(reps) });
    if (!result.ok) {
      setErrors(result.errors);
      setMessage('');
      return;
    }
    const { set, exercise, personalRecord } = result;
    setErrors([]);
    setMessage(
      `Logged set ${set.setNumber}: ${exercise.name}, ${set.weightLbs} lbs x ${set.reps}` +
        (personalRecord ? '. New personal record!' : '')
    );
    setReps('');
    onLogged?.();
  }

  return (
    <section>
      <h2>Log a lift</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <label htmlFor="exercise">Exercise</label>
        <select id="exercise" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
          {exercises.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
        <label htmlFor="weight">Weight (lbs)</label>
        <input id="weight" type="number" min="0" value={weight} onChange={(e) => setWeight(e.target.value)} />
        <label htmlFor="reps">Reps</label>
        <input id="reps" type="number" min="1" value={reps} onChange={(e) => setReps(e.target.value)} />
        <button type="submit">Log set</button>
      </form>
      {errors.map((err) => (
        <p key={err} role="alert" className="error">
          {err}
        </p>
      ))}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <LiftProgressChart exerciseName={exerciseName} points={exerciseId ? service.progress(user, exerciseId) : []} />
      <LiftHistory exerciseName={exerciseName} rows={exerciseId ? service.history(user, exerciseId) : []} />
    </section>
  );
}
