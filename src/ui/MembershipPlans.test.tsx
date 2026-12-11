import { render, screen, within } from '@testing-library/react';
import type { MembershipPlan } from '../domain/types';
import MembershipPlans from './MembershipPlans';

const plans: MembershipPlan[] = [
  { id: 'monthly', name: 'Monthly', durationDays: 30, graceDays: 5, isActive: true },
  { id: 'annual', name: 'Annual', durationDays: 365, graceDays: 14, isActive: true },
];

describe('MembershipPlans', () => {
  it('shows each plan with its length and grace period, marking the member’s own', () => {
    render(<MembershipPlans plans={plans} currentPlanId="annual" />);
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['Monthly', '30 days', '5 days', ''],
      ['Annual', '365 days', '14 days', 'Your plan'],
    ]);
  });

  it('marks nothing for a member without a plan', () => {
    render(<MembershipPlans plans={plans} currentPlanId={null} />);
    expect(screen.queryByText('Your plan')).toBeNull();
  });
});
