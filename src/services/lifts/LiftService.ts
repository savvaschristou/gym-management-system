import type { SessionUser } from '../../domain/auth/User';
import type { Exercise, LiftSet, WorkoutSession } from '../../domain/types';
import { estimatedOneRepMax, isBetterSet } from '../../domain/lifts';
import { localDay, newId } from '../../domain/util';

/**
 * Lift logging: a member logs sets (exercise, weight, reps), sees their
 * history for each exercise, and sees their personal records and totals.
 *
 * Sets are grouped into one workout session per member per day: the first
 * set of the day starts a session, later sets join it. Set numbers count up
 * per exercise within a session (Bench Press set 1, 2, 3...).
 */

/** The parts of a repository this service needs; LocalStorageRepository fits. */
interface Store<T> {
  findAll(): T[];
  findById(id: string): T | undefined;
  save(record: T): void;
}

export interface SetInput {
  exerciseId: string;
  weightLbs: number;
  reps: number;
}

export type LogResult =
  | { ok: true; set: LiftSet; exercise: Exercise; personalRecord: boolean }
  | { ok: false; errors: string[] };

export interface HistoryRow {
  /** The session's day as 'YYYY-MM-DD' in the browser's time zone. */
  date: string;
  setNumber: number;
  weightLbs: number;
  reps: number;
}

/** A member's best set for one exercise. */
export interface PersonalRecord {
  exercise: Exercise;
  weightLbs: number;
  reps: number;
  estimatedOneRepMax: number;
  /** The day of the best set. */
  date: string;
}

/** One workout day's best set of an exercise, for the progress chart. */
export interface ProgressPoint {
  /** The day as 'YYYY-MM-DD' in the browser's time zone. */
  date: string;
  weightLbs: number;
  reps: number;
  estimatedOneRepMax: number;
}

export interface TrainingStats {
  /** Days with at least one logged set. */
  workouts: number;
  sets: number;
  /** Sum of weight x reps over every set. */
  totalVolumeLbs: number;
}

/** A logged set together with the start of the session it belongs to. */
interface DatedSet {
  set: LiftSet;
  startedAt: string;
}

export const MAX_WEIGHT_LBS = 2000;
export const MAX_REPS = 100;

export class LiftService {
  constructor(
    private readonly exercises: Store<Exercise>,
    private readonly sessions: Store<WorkoutSession>,
    private readonly sets: Store<LiftSet>
  ) {}

  /** Every exercise, sorted by name, for the exercise picker. */
  listExercises(): Exercise[] {
    return [...this.exercises.findAll()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Validates and saves one set, starting today's session if needed. */
  logSet(user: SessionUser, input: SetInput, now = new Date()): LogResult {
    const exercise = this.exercises.findById(input.exerciseId);
    const errors = [...(exercise ? [] : ['Choose an exercise']), ...validateSetInput(input)];
    if (!exercise || errors.length > 0) return { ok: false, errors };

    const best = this.bestSet(user.id, exercise.id);
    const session = this.todaysSession(user.id, now);
    const earlier = this.sets.findAll().filter((s) => s.sessionId === session.id && s.exerciseId === exercise.id);
    const set: LiftSet = {
      id: newId(),
      sessionId: session.id,
      exerciseId: exercise.id,
      setNumber: earlier.length + 1,
      weightLbs: input.weightLbs,
      reps: input.reps,
    };
    this.sets.save(set);
    // A record means beating an earlier best; the very first set has nothing to beat.
    return { ok: true, set, exercise, personalRecord: best !== null && isBetterSet(set, best.set) };
  }

  /** A member's sets for one exercise, newest day first, then by set number. */
  history(user: SessionUser, exerciseId: string): HistoryRow[] {
    return this.setsOf(user.id)
      .filter(({ set }) => set.exerciseId === exerciseId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || a.set.setNumber - b.set.setNumber)
      .map(({ set, startedAt }) => ({ date: localDay(startedAt), setNumber: set.setNumber, weightLbs: set.weightLbs, reps: set.reps }));
  }

  /** The member's best set for each exercise they have logged, sorted by exercise name. */
  personalRecords(user: SessionUser): PersonalRecord[] {
    return this.listExercises().flatMap((exercise) => {
      const best = this.bestSet(user.id, exercise.id);
      if (!best) return [];
      const { weightLbs, reps } = best.set;
      return [{ exercise, weightLbs, reps, estimatedOneRepMax: estimatedOneRepMax(weightLbs, reps), date: localDay(best.startedAt) }];
    });
  }

  /**
   * The member's best set of one exercise on each day they trained it, oldest
   * day first, with its estimated one-rep max. The progress chart plots these.
   */
  progress(user: SessionUser, exerciseId: string): ProgressPoint[] {
    const bestByDay = new Map<string, LiftSet>();
    this.setsOf(user.id)
      .filter(({ set }) => set.exerciseId === exerciseId)
      .forEach(({ set, startedAt }) => {
        const day = localDay(startedAt);
        const best = bestByDay.get(day);
        if (!best || isBetterSet(set, best)) bestByDay.set(day, set);
      });
    return Array.from(bestByDay, ([date, { weightLbs, reps }]) => ({
      date,
      weightLbs,
      reps,
      estimatedOneRepMax: estimatedOneRepMax(weightLbs, reps),
    })).sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Totals across everything the member has logged. */
  stats(user: SessionUser): TrainingStats {
    const mine = this.setsOf(user.id);
    return {
      workouts: new Set(mine.map(({ startedAt }) => localDay(startedAt))).size,
      sets: mine.length,
      totalVolumeLbs: mine.reduce((sum, { set }) => sum + set.weightLbs * set.reps, 0),
    };
  }

  /** Every set the member logged, with its session's start; other members' sets never appear. */
  private setsOf(userId: string): DatedSet[] {
    const started = new Map(
      this.sessions
        .findAll()
        .filter((s) => s.userId === userId)
        .map((s) => [s.id, s.startedAt])
    );
    return this.sets.findAll().flatMap((set) => {
      const startedAt = started.get(set.sessionId);
      return startedAt ? [{ set, startedAt }] : [];
    });
  }

  /** The member's best set of one exercise so far (earliest wins a tie), or null. */
  private bestSet(userId: string, exerciseId: string): DatedSet | null {
    return this.setsOf(userId)
      .filter(({ set }) => set.exerciseId === exerciseId)
      .reduce<DatedSet | null>((best, current) => (!best || isBetterSet(current.set, best.set) ? current : best), null);
  }

  private todaysSession(userId: string, now: Date): WorkoutSession {
    const today = localDay(now);
    const existing = this.sessions.findAll().find((s) => s.userId === userId && localDay(s.startedAt) === today);
    if (existing) return existing;
    const session: WorkoutSession = { id: newId(), userId, startedAt: now.toISOString() };
    this.sessions.save(session);
    return session;
  }
}

/** Every problem with the weight and reps; an empty array means they are fine. */
export function validateSetInput({ weightLbs, reps }: SetInput): string[] {
  const errors: string[] = [];
  if (!isWithin(weightLbs, 0, MAX_WEIGHT_LBS)) errors.push(`Weight must be between 0 and ${MAX_WEIGHT_LBS} lbs`);
  if (!Number.isInteger(reps) || !isWithin(reps, 1, MAX_REPS)) {
    errors.push(`Reps must be a whole number from 1 to ${MAX_REPS}`);
  }
  return errors;
}

function isWithin(n: number, min: number, max: number): boolean {
  return Number.isFinite(n) && n >= min && n <= max;
}
