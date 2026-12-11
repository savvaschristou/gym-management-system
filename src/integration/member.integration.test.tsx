/**
 * INTEGRATION TESTS: the whole member home page wired to the real
 * MembershipService, LiftService and ProfileService over fakeStorage.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LocalStorageRepository } from '../data/LocalStorageRepository';
import { LocalStorageUserRepository } from '../data/LocalStorageUserRepository';
import type { Exercise, LiftSet, Membership, MembershipPlan, WorkoutSession } from '../domain/types';
import { AuthSession } from '../services/auth/AuthSession';
import { LocalAuthProvider } from '../services/auth/LocalAuthProvider';
import { LiftService } from '../services/lifts/LiftService';
import { MembershipService } from '../services/membership/MembershipService';
import { ProfileService } from '../services/profile/ProfileService';
import { defined, fakeHasher, fakeStorage, statValue as stat } from '../testUtils';
import MemberHome from '../ui/MemberHome';

async function renderMemberHome() {
  const storage = fakeStorage();
  const users = new LocalStorageUserRepository(storage);
  users.save({ id: 'ava', email: 'ava@example.com', displayName: 'Ava Thompson', role: 'member', passwordHash: 'hashed:password1' });
  const plans = new LocalStorageRepository<MembershipPlan>('plans', storage);
  plans.save({ id: 'monthly', name: 'Monthly', durationDays: 30, graceDays: 5, isActive: true });
  plans.save({ id: 'annual', name: 'Annual', durationDays: 365, graceDays: 14, isActive: true });
  const memberships = new LocalStorageRepository<Membership>('memberships', storage);
  memberships.save({ id: 'm1', userId: 'ava', planId: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31', state: 'active' });
  const exercises = new LocalStorageRepository<Exercise>('exercises', storage);
  exercises.save({ id: 'bench', name: 'Bench Press', muscleGroup: 'Chest' });
  const session = new AuthSession(new LocalAuthProvider(users, fakeHasher), storage);
  const user = defined(await session.signIn('ava@example.com', 'password1'), 'signed-in user');
  const services = {
    membership: new MembershipService(plans, memberships),
    lifts: new LiftService(
      exercises,
      new LocalStorageRepository<WorkoutSession>('sessions', storage),
      new LocalStorageRepository<LiftSet>('sets', storage)
    ),
    profile: new ProfileService(users, session),
  };
  render(<MemberHome services={services} user={user} today="2026-12-08" />);
}

function logSet(weight: string, reps: string) {
  userEvent.clear(screen.getByLabelText('Weight (lbs)'));
  userEvent.type(screen.getByLabelText('Weight (lbs)'), weight);
  userEvent.clear(screen.getByLabelText('Reps'));
  userEvent.type(screen.getByLabelText('Reps'), reps);
  userEvent.click(screen.getByRole('button', { name: 'Log set' }));
}

describe('Integration: member home', () => {
  it('shows the membership, the plans with the member’s own marked, and an empty record book', async () => {
    await renderMemberHome();
    expect(screen.getByText('Status: Active')).toBeTruthy();
    const plansTable = screen.getByRole('table', { name: 'Membership plans' });
    expect(within(plansTable).getByRole('row', { name: /Monthly/ }).textContent).toContain('Your plan');
    expect(within(plansTable).getByRole('row', { name: /Annual/ }).textContent).not.toContain('Your plan');
    expect(screen.getByText('No personal records yet. Log a set to start.')).toBeTruthy();
    expect(stat('Sets')).toBe('0');
  });

  it('logging sets updates records and stats straight away and announces a new record', async () => {
    await renderMemberHome();
    logSet('135', '8');
    expect(screen.getByRole('status').textContent).toBe('Logged set 1: Bench Press, 135 lbs x 8');
    logSet('155', '3');
    expect(screen.getByRole('status').textContent).toBe('Logged set 2: Bench Press, 155 lbs x 3. New personal record!');

    expect([stat('Workouts'), stat('Sets'), stat('Total lifted')]).toEqual(['1', '2', '1,545 lbs']);
    expect(screen.getByText('Log Bench Press on two different days to see a progress chart.')).toBeTruthy();
    const record = within(screen.getByRole('table', { name: 'Personal records' })).getAllByRole('row')[1];
    expect(within(record).getAllByRole('cell').map((c) => c.textContent).slice(0, 3)).toEqual([
      'Bench Press',
      '155 lbs x 3',
      '171 lbs',
    ]);
  });
});
