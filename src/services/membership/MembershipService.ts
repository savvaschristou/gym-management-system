import type { SessionUser } from '../../domain/auth/User';
import { currentMembership } from '../../domain/membership';
import type { Membership, MembershipPlan } from '../../domain/types';

/**
 * What a member may read about memberships: their own current membership and
 * the plans on offer. Read-only; staff assign plans through StaffService.
 * The member pages use this instead of reading repositories themselves.
 */

/** The parts of a repository this service needs; LocalStorageRepository fits. */
interface ReadStore<T> {
  findAll(): T[];
  findById(id: string): T | undefined;
}

export interface MyMembership {
  membership: Membership | null;
  plan: MembershipPlan | null;
}

export class MembershipService {
  constructor(
    private readonly plans: ReadStore<MembershipPlan>,
    private readonly memberships: ReadStore<Membership>
  ) {}

  /** The user's latest membership and its plan, or nulls when they have none. */
  myMembership(user: SessionUser): MyMembership {
    const membership = currentMembership(this.memberships.findAll(), user.id);
    const plan = membership ? this.plans.findById(membership.planId) ?? null : null;
    return { membership, plan };
  }

  /** Plans that can be bought, shortest first. */
  availablePlans(): MembershipPlan[] {
    return this.plans
      .findAll()
      .filter((p) => p.isActive)
      .sort((a, b) => a.durationDays - b.durationDays);
  }
}
