import { LocalStorageRepository } from '../../data/LocalStorageRepository';
import type { SessionUser } from '../../domain/auth/User';
import type { Membership, MembershipPlan } from '../../domain/types';
import { fakeStorage } from '../../testUtils';
import { MembershipService } from './MembershipService';

const ava: SessionUser = { id: 'ava', email: 'ava@example.com', displayName: 'Ava', role: 'member' };

function setup() {
  const storage = fakeStorage();
  const plans = new LocalStorageRepository<MembershipPlan>('plans', storage);
  const memberships = new LocalStorageRepository<Membership>('memberships', storage);
  plans.save({ id: 'annual', name: 'Annual', durationDays: 365, graceDays: 14, isActive: true });
  plans.save({ id: 'monthly', name: 'Monthly', durationDays: 30, graceDays: 5, isActive: true });
  plans.save({ id: 'summer', name: 'Summer 2025', durationDays: 90, graceDays: 0, isActive: false });
  return { service: new MembershipService(plans, memberships), memberships };
}

describe('MembershipService', () => {
  it('lists only plans still on sale, shortest first', () => {
    expect(setup().service.availablePlans().map((p) => p.id)).toEqual(['monthly', 'annual']);
  });

  it('returns nulls for a member with no membership', () => {
    expect(setup().service.myMembership(ava)).toEqual({ membership: null, plan: null });
  });

  it("returns the member's latest membership with its plan, even a retired plan", () => {
    const { service, memberships } = setup();
    memberships.save({ id: 'm1', userId: 'ava', planId: 'summer', startDate: '2025-06-01', endDate: '2025-08-30', state: 'active' });
    memberships.save({ id: 'm2', userId: 'ava', planId: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31', state: 'active' });
    memberships.save({ id: 'm3', userId: 'liam', planId: 'annual', startDate: '2026-12-05', endDate: '2027-12-05', state: 'active' });
    expect(service.myMembership(ava)).toMatchObject({ membership: { id: 'm2' }, plan: { name: 'Monthly' } });
  });
});
