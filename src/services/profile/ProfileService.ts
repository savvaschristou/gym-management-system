import type { UserRepository } from '../../data/UserRepository';
import type { SessionUser } from '../../domain/auth/User';
import { DUPLICATE_EMAIL, emailError, isMessage, nameError, normalizeEmail } from '../../domain/validation';
import type { AuthSession } from '../auth/AuthSession';

/**
 * Lets signed-in users change their own name and email. The same field rules
 * as sign-up apply (domain/validation). After saving, the session is updated
 * so every page shows the new details straight away (Observer).
 *
 * Role and password are never changed here: a user can't make themselves staff.
 */
export interface ProfileInput {
  displayName: string;
  email: string;
}

export type ProfileResult = { ok: true; user: SessionUser } | { ok: false; errors: string[] };

export class ProfileService {
  constructor(
    private readonly users: UserRepository,
    private readonly session: AuthSession
  ) {}

  updateProfile(user: SessionUser, input: ProfileInput): ProfileResult {
    const stored = this.users.findById(user.id);
    if (!stored) return { ok: false, errors: ['Your account could not be found. Please log in again.'] };

    const email = normalizeEmail(input.email);
    const errors = [nameError(input.displayName), emailError(email)].filter(isMessage);
    const owner = this.users.findByEmail(email);
    if (errors.length === 0 && owner && owner.id !== user.id) errors.push(DUPLICATE_EMAIL);
    if (errors.length > 0) return { ok: false, errors };

    const updated = { ...stored, displayName: input.displayName.trim(), email };
    this.users.save(updated);
    const { passwordHash, ...safe } = updated;
    this.session.updateCurrentUser(safe);
    return { ok: true, user: safe };
  }
}
