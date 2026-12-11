import { useState } from 'react';
import type { JSX } from 'react';
import type { SessionUser } from '../domain/auth/User';
import type { StaffService } from '../services/staff/StaffService';
import StaffDashboard from './StaffDashboard';
import StaffTools from './StaffTools';

/**
 * The staff home page body: the dashboard above the member tools. A check-in
 * or plan change in the tools refreshes the dashboard's numbers.
 */
interface StaffHomeProps {
  service: StaffService;
  staff: SessionUser;
  today: string;
}

export default function StaffHome({ service, staff, today }: StaffHomeProps): JSX.Element {
  const [, setVersion] = useState(0);
  return (
    <>
      <StaffDashboard dashboard={service.dashboard(staff, today)} />
      <StaffTools service={service} staff={staff} today={today} onChange={() => setVersion((v) => v + 1)} />
    </>
  );
}
