import type { User } from '../domain/auth/User';
import { addDays } from '../domain/membership';
import type { Exercise, LiftSet, Membership, MembershipPlan, WorkoutSession } from '../domain/types';
import { DEMO_ACCOUNTS } from '../services/auth/DemoAuthProvider';
import type { PasswordHasher } from '../services/auth/PasswordHasher';
import type { UserRepository } from './UserRepository';

/**
 * The data a fresh install starts with, so the app can be tried straight
 * away: the plans and exercises the gym offers, the two demo logins, and a
 * small demo gym (members in every membership status, and a few weeks of
 * lifts for the demo member).
 *
 * Every part is only added when it is missing, so running this on every
 * start never duplicates anything or overwrites real data.
 */

interface Store<T> {
  findAll(): T[];
  save(record: T): void;
}

export interface DemoRepositories {
  users: UserRepository;
  plans: Store<MembershipPlan>;
  memberships: Store<Membership>;
  exercises: Store<Exercise>;
  sessions: Store<WorkoutSession>;
  sets: Store<LiftSet>;
}

/** Same plans as db/schema.sql. */
export const PLANS: MembershipPlan[] = [
  { id: 'monthly', name: 'Monthly', durationDays: 30, graceDays: 5, isActive: true },
  { id: 'semester', name: 'Semester', durationDays: 120, graceDays: 7, isActive: true },
  { id: 'annual', name: 'Annual', durationDays: 365, graceDays: 14, isActive: true },
];

const SQUAT = 'back-squat';
const BENCH = 'bench-press';
const DEADLIFT = 'deadlift';
const PRESS = 'overhead-press';
const ROW = 'barbell-row';

export const EXERCISES: Exercise[] = [
  { id: SQUAT, name: 'Back Squat', muscleGroup: 'Legs' },
  { id: BENCH, name: 'Bench Press', muscleGroup: 'Chest' },
  { id: DEADLIFT, name: 'Deadlift', muscleGroup: 'Back' },
  { id: PRESS, name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { id: ROW, name: 'Barbell Row', muscleGroup: 'Back' },
];

/** Demo gym members. Days are relative to today; all use the demo password. */
const DEMO_MEMBERS = [
  { id: 'demo-jordan', name: 'Jordan Reyes', plan: 'annual', startDay: -200, state: 'active' },
  { id: 'demo-priya', name: 'Priya Shah', plan: 'semester', startDay: -117, state: 'active' }, // ends in 3 days
  { id: 'demo-marcus', name: 'Marcus Lee', plan: 'monthly', startDay: -32, state: 'active' }, // grace period
  { id: 'demo-hannah', name: 'Hannah Brooks', plan: 'monthly', startDay: -70, state: 'active' }, // expired
  { id: 'demo-tyler', name: 'Tyler Nguyen', plan: 'semester', startDay: -30, state: 'frozen' },
  { id: 'demo-sofia', name: 'Sofia Martinez', plan: null, startDay: 0, state: 'active' }, // no membership
] as const;

/** The demo member's past workouts: days ago, and the sets done that day. */
const DEMO_WORKOUTS = [
  { daysAgo: 20, sets: [{ exercise: BENCH, weightLbs: 135, reps: 8 }, { exercise: SQUAT, weightLbs: 185, reps: 5 }] },
  { daysAgo: 16, sets: [{ exercise: DEADLIFT, weightLbs: 225, reps: 5 }, { exercise: PRESS, weightLbs: 85, reps: 8 }] },
  { daysAgo: 13, sets: [{ exercise: BENCH, weightLbs: 145, reps: 6 }, { exercise: SQUAT, weightLbs: 195, reps: 5 }] },
  { daysAgo: 9, sets: [{ exercise: DEADLIFT, weightLbs: 245, reps: 3 }, { exercise: ROW, weightLbs: 115, reps: 8 }] },
  { daysAgo: 6, sets: [{ exercise: BENCH, weightLbs: 150, reps: 5 }, { exercise: SQUAT, weightLbs: 205, reps: 3 }] },
];

/** Demo workouts are dated at 5:30 pm on their day. */
const WORKOUT_HOUR = 17;
const WORKOUT_MINUTE = 30;
const DEMO_MEMBER_ID = 'demo-member';
const DEMO_PASSWORD = DEMO_ACCOUNTS[0].password;

/**
 * Adds whatever demo data is missing. `today` is 'YYYY-MM-DD' in the gym's
 * time zone. Async only because passwords are hashed.
 */
export async function seedDemoData(repos: DemoRepositories, hasher: PasswordHasher, today: string): Promise<void> {
  const freshInstall = repos.users.findAll().length === 0;
  if (repos.plans.findAll().length === 0) PLANS.forEach((p) => repos.plans.save(p));
  if (repos.exercises.findAll().length === 0) EXERCISES.forEach((e) => repos.exercises.save(e));

  const passwordHash = await hasher.hash(DEMO_PASSWORD);
  DEMO_ACCOUNTS.forEach((account) => {
    if (repos.users.findByEmail(account.email)) return;
    const { password, ...details } = account;
    repos.users.save({ id: `demo-${account.role}`, ...details, passwordHash });
  });
  if (!repos.memberships.findAll().some((m) => m.userId === DEMO_MEMBER_ID)) {
    repos.memberships.save(membership(DEMO_MEMBER_ID, 'monthly', today, 0, 'active'));
  }

  // The demo gym only goes into a brand-new install, never alongside real members.
  if (freshInstall) {
    seedDemoMembers(repos, passwordHash, today);
    seedDemoWorkouts(repos, today);
  }
}

function seedDemoMembers(repos: DemoRepositories, passwordHash: string, today: string): void {
  DEMO_MEMBERS.forEach(({ id, name, plan, startDay, state }) => {
    const email = `${name.split(' ')[0].toLowerCase()}@demo.gym`;
    const user: User = { id, email, displayName: name, role: 'member', passwordHash };
    repos.users.save(user);
    if (plan) repos.memberships.save(membership(id, plan, today, startDay, state));
  });
}

function seedDemoWorkouts(repos: DemoRepositories, today: string): void {
  DEMO_WORKOUTS.forEach(({ daysAgo, sets }) => {
    const sessionId = `demo-session-${daysAgo}`;
    repos.sessions.save({ id: sessionId, userId: DEMO_MEMBER_ID, startedAt: localTime(addDays(today, -daysAgo)) });
    sets.forEach(({ exercise, weightLbs, reps }, i) =>
      repos.sets.save({ id: `${sessionId}-${i + 1}`, sessionId, exerciseId: exercise, setNumber: 1, weightLbs, reps })
    );
  });
}

function membership(userId: string, planId: string, today: string, startDay: number, state: Membership['state']): Membership {
  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[0];
  const startDate = addDays(today, startDay);
  return { id: `${userId}-membership`, userId, planId, startDate, endDate: addDays(startDate, plan.durationDays), state };
}

/** The ISO timestamp for the demo workout time on a 'YYYY-MM-DD' day, in local time. */
function localTime(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, WORKOUT_HOUR, WORKOUT_MINUTE).toISOString();
}
