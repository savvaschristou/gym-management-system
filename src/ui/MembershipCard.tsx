import type { JSX } from 'react';
import { membershipStatus } from '../domain/membership';
import type { MembershipStatus } from '../domain/membership';
import type { Membership, MembershipPlan } from '../domain/types';

/**
 * Shows a member's plan, its status today and when it ends, on the member
 * home page. The status itself comes from membershipStatus(), so this
 * component only decides how to display it.
 */
interface MembershipCardProps {
  membership: Membership | null;
  plan: MembershipPlan | null;
  /** Today's date as 'YYYY-MM-DD'. Passed in so tests can pick the day. */
  today: string;
}

const STATUS_LABEL = new Map<MembershipStatus, string>([
  ['active', 'Active'],
  ['grace', 'Grace period'],
  ['expired', 'Expired'],
  ['frozen', 'Frozen'],
  ['cancelled', 'Cancelled'],
]);

/** How a status is shown to people, e.g. 'grace' becomes "Grace period". */
export function statusLabel(status: MembershipStatus): string {
  return STATUS_LABEL.get(status) ?? status;
}

export default function MembershipCard({ membership, plan, today }: MembershipCardProps): JSX.Element {
  if (!membership || !plan) {
    return (
      <section>
        <h2>Membership</h2>
        <p>No membership yet</p>
      </section>
    );
  }

  return (
    <section className="membership">
      <h2>Membership</h2>
      <p className="plan">{plan.name}</p>
      <p>Status: {statusLabel(membershipStatus(membership, plan, today))}</p>
      <p>Ends {membership.endDate}</p>
    </section>
  );
}
