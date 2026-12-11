import { membershipStatus } from '../domain/membership';
import type { Exercise, LiftSet, Membership, MembershipPlan, WorkoutSession } from '../domain/types';
import { LiftService } from '../services/lifts/LiftService';
import { fakeHasher, fakeStorage } from '../testUtils';
import { seedDemoData } from './demoData';
import { LocalStorageRepository } from './LocalStorageRepository';
import { LocalStorageUserRepository } from './LocalStorageUserRepository';

const TODAY = '2026-12-08';

function repositories() {
  const storage = fakeStorage();
  return {
    users: new LocalStorageUserRepository(storage),
    plans: new LocalStorageRepository<MembershipPlan>('plans', storage),
    memberships: new LocalStorageRepository<Membership>('memberships', storage),
    exercises: new LocalStorageRepository<Exercise>('exercises', storage),
    sessions: new LocalStorageRepository<WorkoutSession>('sessions', storage),
    sets: new LocalStorageRepository<LiftSet>('sets', storage),
  };
}

function statusOf(repos: ReturnType<typeof repositories>, userId: string) {
  const m = repos.memberships.findAll().find((x) => x.userId === userId);
  const plan = m && repos.plans.findAll().find((p) => p.id === m.planId);
  return m && plan ? membershipStatus(m, plan, TODAY) : 'none';
}

describe('seedDemoData', () => {
  it('gives a fresh install the plans, exercises, demo logins and a demo gym in every status', async () => {
    const repos = repositories();
    await seedDemoData(repos, fakeHasher, TODAY);

    expect(repos.plans.findAll().map((p) => p.name)).toEqual(['Monthly', 'Semester', 'Annual']);
    expect(repos.exercises.findAll()).toHaveLength(5);
    expect(repos.users.findAll()).toHaveLength(8);
    expect(repos.users.findByEmail('staff@demo.gym')).toMatchObject({ role: 'staff', passwordHash: 'hashed:demo123' });
    const statuses = ['demo-member', 'demo-jordan', 'demo-priya', 'demo-marcus', 'demo-hannah', 'demo-tyler', 'demo-sofia'].map(
      (id) => statusOf(repos, id)
    );
    expect(statuses).toEqual(['active', 'active', 'active', 'grace', 'expired', 'frozen', 'none']);
  });

  it('gives the demo member a few weeks of lifts to show records and stats', async () => {
    const repos = repositories();
    await seedDemoData(repos, fakeHasher, TODAY);
    const lifts = new LiftService(repos.exercises, repos.sessions, repos.sets);
    const member = { id: 'demo-member', email: 'member@demo.gym', displayName: 'Demo Member', role: 'member' as const };
    expect(lifts.stats(member)).toMatchObject({ workouts: 5, sets: 10 });
    expect(lifts.personalRecords(member).find((r) => r.exercise.name === 'Bench Press')).toMatchObject({ weightLbs: 150, reps: 5 });
  });

  it('adds nothing on later starts', async () => {
    const repos = repositories();
    await seedDemoData(repos, fakeHasher, TODAY);
    await seedDemoData(repos, fakeHasher, '2026-12-09');
    expect(repos.users.findAll()).toHaveLength(8);
    expect(repos.memberships.findAll()).toHaveLength(6);
    expect(repos.sessions.findAll()).toHaveLength(5);
  });

  it('never adds the demo gym next to real members, but restores the demo logins', async () => {
    const repos = repositories();
    repos.users.save({ id: 'ava', email: 'ava@example.com', displayName: 'Ava', role: 'member', passwordHash: 'h' });
    await seedDemoData(repos, fakeHasher, TODAY);
    expect(repos.users.findAll().map((u) => u.id).sort()).toEqual(['ava', 'demo-member', 'demo-staff']);
    expect(repos.sessions.findAll()).toEqual([]);
  });
});
