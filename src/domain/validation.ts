/**
 * Field rules shared by every form that creates or changes an account
 * (sign-up and profile editing), so they can't drift apart.
 * Each check returns an error message, or null when the value is fine.
 */

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
export const MAX_NAME_LENGTH = 60;
export const DUPLICATE_EMAIL = 'An account with that email already exists';

/** For filtering a list of check results down to the actual messages. */
export const isMessage = (error: string | null): error is string => error !== null;

/** Emails are compared and stored trimmed and lower-case. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function nameError(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter your name';
  if (trimmed.length > MAX_NAME_LENGTH) return `Name must be ${MAX_NAME_LENGTH} characters or fewer`;
  return null;
}

/** Expects an email that has already been normalized. */
export function emailError(email: string): string | null {
  return EMAIL_PATTERN.test(email) ? null : 'Enter a valid email';
}
