import { useState } from 'react';
import type { JSX } from 'react';
import type { SessionUser } from '../domain/auth/User';
import type { LiftService } from '../services/lifts/LiftService';
import type { MembershipService } from '../services/membership/MembershipService';
import type { ProfileService } from '../services/profile/ProfileService';
import LiftLog from './LiftLog';
import LiftStats from './LiftStats';
import MembershipCard from './MembershipCard';
import MembershipPlans from './MembershipPlans';
import ProfileForm from './ProfileForm';

/**
 * The member home page body: membership, lift log, records and stats, plans
 * and profile. Logging a set refreshes the records and stats.
 */
export interface MemberServices {
  membership: MembershipService;
  lifts: LiftService;
  profile: ProfileService;
}

interface MemberHomeProps {
  services: MemberServices;
  user: SessionUser;
  /** Today's date as 'YYYY-MM-DD'. */
  today: string;
}

export default function MemberHome({ services, user, today }: MemberHomeProps): JSX.Element {
  const [, setVersion] = useState(0);
  const { membership, plan } = services.membership.myMembership(user);
  return (
    <>
      <MembershipCard membership={membership} plan={plan} today={today} />
      <LiftLog service={services.lifts} user={user} onLogged={() => setVersion((v) => v + 1)} />
      <LiftStats stats={services.lifts.stats(user)} records={services.lifts.personalRecords(user)} />
      <MembershipPlans plans={services.membership.availablePlans()} currentPlanId={plan?.id ?? null} />
      <ProfileForm service={services.profile} user={user} />
    </>
  );
}
