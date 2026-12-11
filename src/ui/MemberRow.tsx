import { useState } from 'react';
import type { JSX } from 'react';
import type { MembershipPlan } from '../domain/types';
import type { MemberSummary } from '../services/staff/StaffService';
import { statusLabel } from './MembershipCard';

/** One member in the staff table: their membership, a Check in button, and a plan picker. */
interface MemberRowProps {
  summary: MemberSummary;
  plans: MembershipPlan[];
  onCheckIn: (memberId: string, name: string) => void;
  onAssign: (memberId: string, name: string, planId: string) => void;
}

export default function MemberRow({ summary, plans, onCheckIn, onAssign }: MemberRowProps): JSX.Element {
  const { member } = summary;
  const name = member.displayName;
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');

  return (
    <tr>
      <td>{name}</td>
      <td className="hide-narrow">{member.email}</td>
      <td>{describeMembership(summary)}</td>
      <td>
        <div className="actions">
          <button aria-label={`Check in ${name}`} onClick={() => onCheckIn(member.id, name)}>
            Check in
          </button>
          <select aria-label={`Plan for ${name}`} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button aria-label={`Assign plan to ${name}`} onClick={() => onAssign(member.id, name, planId)}>
            Assign plan
          </button>
        </div>
      </td>
    </tr>
  );
}

/** "Monthly, Active (ends 2026-12-01)", or "None" when there is no membership. */
function describeMembership({ plan, membership, status }: MemberSummary): string {
  if (!plan || !membership || !status) return 'None';
  return `${plan.name}, ${statusLabel(status)} (ends ${membership.endDate})`;
}
