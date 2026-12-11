import type { JSX } from 'react';
import type { MembershipPlan } from '../domain/types';

/**
 * "Membership plans" on the member home page: what the gym offers, with the
 * member's own plan marked. Plans are started or changed at the front desk.
 */
interface MembershipPlansProps {
  plans: MembershipPlan[];
  /** The member's current plan id, if any, so it can be marked. */
  currentPlanId: string | null;
}

export default function MembershipPlans({ plans, currentPlanId }: MembershipPlansProps): JSX.Element {
  return (
    <section>
      <h2>Membership plans</h2>
      <table aria-label="Membership plans">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Length</th>
            <th>Grace period</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {plans.map((plan) => (
            <tr key={plan.id}>
              <td>{plan.name}</td>
              <td>{plan.durationDays} days</td>
              <td>{plan.graceDays} days</td>
              <td>{plan.id === currentPlanId ? 'Your plan' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">To start, renew or change a plan, ask at the front desk.</p>
    </section>
  );
}
