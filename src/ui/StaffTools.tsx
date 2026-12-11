import { useState } from 'react';
import type { JSX } from 'react';
import type { SessionUser } from '../domain/auth/User';
import type { StaffService } from '../services/staff/StaffService';
import MemberRow from './MemberRow';
import { statusLabel } from './MembershipCard';

/**
 * The staff home page tools: search members, check them in, and assign a
 * plan. All rules live in StaffService; this component only shows results
 * and messages.
 */
interface StaffToolsProps {
  service: StaffService;
  staff: SessionUser;
  /** Today's date as 'YYYY-MM-DD'. Passed in so tests can pick the day. */
  today: string;
  /** Called after a check-in or plan change, so other parts of the page can refresh. */
  onChange?: () => void;
}

export default function StaffTools({ service, staff, today, onChange }: StaffToolsProps): JSX.Element {
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [, setVersion] = useState(0); // bumped after a change so the list re-reads storage

  const plans = service.activePlans(staff);
  const results = service.searchMembers(staff, query, today);

  function changed(text: string): void {
    setMessage(text);
    setVersion((v) => v + 1);
    onChange?.();
  }

  function checkIn(memberId: string, name: string): void {
    const result = service.checkIn(staff, memberId, today);
    if (!result.ok) setMessage(`${name} can't check in: ${result.reason}`);
    else if (result.alreadyCheckedIn) setMessage(`${name} already checked in today (${statusLabel(result.status)})`);
    else changed(`${name} checked in (${statusLabel(result.status)})`);
  }

  function assign(memberId: string, name: string, planId: string): void {
    try {
      const membership = service.assignPlan(staff, memberId, planId, today);
      const planName = plans.find((p) => p.id === membership.planId)?.name ?? membership.planId;
      changed(`${name} is now on the ${planName} plan until ${membership.endDate}`);
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <section aria-label="Members">
      <h2>Members</h2>
      <div className="inline-form">
        <label htmlFor="member-search">Search members</label>
        <input id="member-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name or email" />
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {results.length === 0 ? (
        <p>No members found</p>
      ) : (
        <table aria-label="Member list">
          <thead>
            <tr>
              <th>Name</th>
              <th className="hide-narrow">Email</th>
              <th>Membership</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {results.map((summary) => (
              <MemberRow key={summary.member.id} summary={summary} plans={plans} onCheckIn={checkIn} onAssign={assign} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
