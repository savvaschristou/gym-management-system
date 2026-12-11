import { LocalStorageRepository } from '../../data/LocalStorageRepository';
import type { SessionUser } from '../../domain/auth/User';
import type { Exercise, LiftSet, WorkoutSession } from '../../domain/types';
import { fakeStorage } from '../../testUtils';
import { LiftService, validateSetInput } from './LiftService';

const ava: SessionUser = { id: 'ava', email: 'ava@example.com', displayName: 'Ava Thompson', role: 'member' };
const liam: SessionUser = { id: 'liam', email: 'liam@example.com', displayName: 'Liam Carter', role: 'member' };
const MONDAY = new Date('2026-11-09T17:00:00Z');
const MONDAY_LATER = new Date('2026-11-09T18:30:00Z');
const FRIDAY = new Date('2026-11-13T17:00:00Z');

function setup() {
  const storage = fakeStorage();
  const exercises = new LocalStorageRepository<Exercise>('exercises', storage);
  const sessions = new LocalStorageRepository<WorkoutSession>('sessions', storage);
  const sets = new LocalStorageRepository<LiftSet>('sets', storage);
  exercises.save({ id: 'squat', name: 'Back Squat', muscleGroup: 'Legs' });
  exercises.save({ id: 'bench', name: 'Bench Press', muscleGroup: 'Chest' });
  exercises.save({ id: 'deadlift', name: 'Deadlift', muscleGroup: 'Back' });
  return { service: new LiftService(exercises, sessions, sets), sessions, sets };
}

describe('LiftService', () => {
  it('lists exercises sorted by name', () => {
    expect(setup().service.listExercises().map((e) => e.name)).toEqual(['Back Squat', 'Bench Press', 'Deadlift']);
  });

  it('logs a set and starts a workout session for the day', () => {
    const { service, sessions } = setup();
    const result = service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
    expect(result).toMatchObject({ ok: true, set: { exerciseId: 'bench', setNumber: 1, weightLbs: 135, reps: 8 } });
    expect(sessions.findAll()).toEqual([expect.objectContaining({ userId: 'ava', startedAt: MONDAY.toISOString() })]);
  });

  it('puts later sets the same day into the same session and numbers them per exercise', () => {
    const { service, sessions } = setup();
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
    service.logSet(ava, { exerciseId: 'squat', weightLbs: 185, reps: 5 }, MONDAY);
    const third = service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 6 }, MONDAY_LATER);
    expect(third).toMatchObject({ ok: true, set: { setNumber: 2 } });
    expect(sessions.findAll()).toHaveLength(1);
  });

  it('starts a new session on a new day, with set numbers starting again at 1', () => {
    const { service, sessions } = setup();
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
    const friday = service.logSet(ava, { exerciseId: 'bench', weightLbs: 140, reps: 8 }, FRIDAY);
    expect(friday).toMatchObject({ ok: true, set: { setNumber: 1 } });
    expect(sessions.findAll()).toHaveLength(2);
  });

  it('accepts the boundary values: 0 lbs (bodyweight) and 1 rep', () => {
    const { service } = setup();
    expect(service.logSet(ava, { exerciseId: 'squat', weightLbs: 0, reps: 1 }, MONDAY).ok).toBe(true);
  });

  it('rejects negative weight, fractional or zero reps, and an unknown exercise, saving nothing', () => {
    const { service, sets } = setup();
    expect(service.logSet(ava, { exerciseId: 'bench', weightLbs: -5, reps: 0 }, MONDAY)).toEqual({
      ok: false,
      errors: ['Weight must be between 0 and 2000 lbs', 'Reps must be a whole number from 1 to 100'],
    });
    expect(service.logSet(ava, { exerciseId: 'bench', weightLbs: 100, reps: 2.5 }, MONDAY).ok).toBe(false);
    expect(service.logSet(ava, { exerciseId: 'curl', weightLbs: 30, reps: 10 }, MONDAY)).toEqual({
      ok: false,
      errors: ['Choose an exercise'],
    });
    expect(sets.findAll()).toEqual([]);
  });

  it('shows history for one exercise, newest day first, sets in order within a day', () => {
    const { service } = setup();
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 6 }, MONDAY_LATER);
    service.logSet(ava, { exerciseId: 'squat', weightLbs: 185, reps: 5 }, MONDAY);
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 140, reps: 8 }, FRIDAY);
    expect(service.history(ava, 'bench')).toEqual([
      { date: '2026-11-13', setNumber: 1, weightLbs: 140, reps: 8 },
      { date: '2026-11-09', setNumber: 1, weightLbs: 135, reps: 8 },
      { date: '2026-11-09', setNumber: 2, weightLbs: 145, reps: 6 },
    ]);
  });

  it('never shows one member another member\'s sets', () => {
    const { service } = setup();
    service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
    service.logSet(liam, { exerciseId: 'bench', weightLbs: 225, reps: 5 }, MONDAY);
    expect(service.history(liam, 'bench')).toEqual([{ date: '2026-11-09', setNumber: 1, weightLbs: 225, reps: 5 }]);
    expect(service.history(ava, 'deadlift')).toEqual([]);
  });
});

describe('validateSetInput', () => {
  it('accepts the edges of the allowed ranges', () => {
    expect(validateSetInput({ exerciseId: 'squat', weightLbs: 0, reps: 1 })).toEqual([]);
    expect(validateSetInput({ exerciseId: 'squat', weightLbs: 2000, reps: 100 })).toEqual([]);
  });

  it('rejects weight and reps just outside the ranges, reporting both', () => {
    expect(validateSetInput({ exerciseId: 'squat', weightLbs: 2001, reps: 0 })).toHaveLength(2);
  });

  it('rejects fractional reps and non-numbers', () => {
    expect(validateSetInput({ exerciseId: 'squat', weightLbs: NaN, reps: 2.5 })).toHaveLength(2);
  });

  describe('personal records', () => {
    it('flags a set that beats the earlier best, but not the first set or a weaker one', () => {
      const { service } = setup();
      const first = service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
      const weaker = service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 6 }, MONDAY);
      const moreReps = service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 10 }, FRIDAY);
      const heavier = service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 3 }, FRIDAY);
      expect([first, weaker, moreReps, heavier].map((r) => r.ok && r.personalRecord)).toEqual([false, false, true, true]);
    });

    it("lists each exercise's best set with an estimated one-rep max, by exercise name", () => {
      const { service } = setup();
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
      service.logSet(ava, { exerciseId: 'squat', weightLbs: 225, reps: 5 }, MONDAY);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 155, reps: 3 }, FRIDAY);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 6 }, FRIDAY);
      expect(service.personalRecords(ava).map(({ exercise, ...rest }) => ({ name: exercise.name, ...rest }))).toEqual([
        { name: 'Back Squat', weightLbs: 225, reps: 5, estimatedOneRepMax: 263, date: '2026-11-09' },
        { name: 'Bench Press', weightLbs: 155, reps: 3, estimatedOneRepMax: 171, date: '2026-11-13' },
      ]);
    });

    it("counts only the member's own sets", () => {
      const { service } = setup();
      service.logSet(liam, { exerciseId: 'bench', weightLbs: 315, reps: 1 }, MONDAY);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 5 }, MONDAY);
      expect(service.personalRecords(ava).map((r) => r.weightLbs)).toEqual([135]);
      const avaHeavier = service.logSet(ava, { exerciseId: 'bench', weightLbs: 140, reps: 5 }, FRIDAY);
      expect(avaHeavier.ok && avaHeavier.personalRecord).toBe(true);
    });
  });

  describe('progress', () => {
    it("gives each day's best set, oldest day first, with its estimated one-rep max", () => {
      const { service } = setup();
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 6 }, FRIDAY);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 10 }, MONDAY_LATER);
      service.logSet(ava, { exerciseId: 'squat', weightLbs: 225, reps: 5 }, MONDAY);
      service.logSet(liam, { exerciseId: 'bench', weightLbs: 315, reps: 1 }, MONDAY);
      expect(service.progress(ava, 'bench')).toEqual([
        { date: '2026-11-09', weightLbs: 135, reps: 10, estimatedOneRepMax: 180 },
        { date: '2026-11-13', weightLbs: 145, reps: 6, estimatedOneRepMax: 174 },
      ]);
    });

    it('is empty for an exercise the member has never logged', () => {
      expect(setup().service.progress(ava, 'deadlift')).toEqual([]);
    });
  });

  describe('stats', () => {
    it('counts workout days, sets and total volume', () => {
      const { service } = setup();
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, MONDAY);
      service.logSet(ava, { exerciseId: 'squat', weightLbs: 185, reps: 5 }, MONDAY_LATER);
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 0, reps: 12 }, FRIDAY);
      service.logSet(liam, { exerciseId: 'bench', weightLbs: 225, reps: 5 }, FRIDAY);
      expect(service.stats(ava)).toEqual({ workouts: 2, sets: 3, totalVolumeLbs: 135 * 8 + 185 * 5 });
    });

    it('is all zeros before anything is logged', () => {
      expect(setup().service.stats(ava)).toEqual({ workouts: 0, sets: 0, totalVolumeLbs: 0 });
    });
  });

  describe('in Kentucky (America/New_York)', () => {
    const originalTz = process.env.TZ;
    beforeEach(() => {
      process.env.TZ = 'America/New_York';
    });
    afterEach(() => {
      if (originalTz === undefined) delete process.env.TZ;
      else process.env.TZ = originalTz;
    });

    it('dates an evening workout by the local day, even after midnight UTC', () => {
      const { service, sessions } = setup();
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 135, reps: 8 }, new Date('2026-12-01T14:00:00Z')); // 9 am
      service.logSet(ava, { exerciseId: 'bench', weightLbs: 145, reps: 6 }, new Date('2026-12-02T01:00:00Z')); // 8 pm
      expect(sessions.findAll()).toHaveLength(1);
      expect(service.history(ava, 'bench').map((row) => row.date)).toEqual(['2026-12-01', '2026-12-01']);
    });
  });
});
