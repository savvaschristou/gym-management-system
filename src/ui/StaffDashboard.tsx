import type { JSX } from 'react';
import type { Dashboard } from '../services/staff/StaffService';
import { statusLabel } from './MembershipCard';
import Stat from './Stat';

/**
 * "Today at the gym" on the staff home page: headline numbers, members by
 * status and plan, and memberships ending soon. StaffService works out the
 * numbers; this component lays them out.
 */
interface StaffDashboardProps {
  dashboard: Dashboard;
}

export default function StaffDashboard({ dashboard }: StaffDashboardProps): JSX.Element {
  const { members, canTrain, checkInsToday, statusCounts, planMix, expiringSoon } = dashboard;
  return (
    <section aria-label="Today at the gym">
      <h2>Today at the gym</h2>
      <dl className="stats">
        <Stat label="Members" value={members} />
        <Stat label="Can train today" value={canTrain} />
        <Stat label="Checked in today" value={checkInsToday} />
        <Stat label="Ending within 7 days" value={expiringSoon.length} />
      </dl>
      <div className="columns">
        <table aria-label="Members by status">
          <thead>
            <tr>
              <th>Status</th>
              <th>Members</th>
            </tr>
          </thead>
          <tbody>
            {statusCounts.map(({ status, count }) => (
              <tr key={status}>
                <td>{status === 'none' ? 'No membership' : statusLabel(status)}</td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table aria-label="Members by plan">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Members</th>
            </tr>
          </thead>
          <tbody>
            {planMix.map(({ plan, members: count }) => (
              <tr key={plan.id}>
                <td>{plan.name}</td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Ending within 7 days</h3>
      {expiringSoon.length === 0 ? (
        <p>No memberships end in the next 7 days.</p>
      ) : (
        <ul>
          {expiringSoon.map(({ member, plan, endDate, daysLeft }) => (
            <li key={member.id}>
              {member.displayName}: {plan.name} ends {endDate} ({daysLeft === 0 ? 'today' : `in ${daysLeft} days`})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
