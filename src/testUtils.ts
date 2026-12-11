import { screen, within } from '@testing-library/react';

/**
 * Test helper: an in-memory stand-in for localStorage, so tests never touch
 * the real browser storage and never leak data into each other.
 */
export function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    /** For assertions: the raw stored string, or undefined. */
    raw: (key: string) => data.get(key),
  };
}

/** A fake hasher; Jest has no crypto.subtle, so the real one can't run here. */
export const fakeHasher = { hash: async (password: string) => 'hashed:' + password };

/** Returns a value the test expects to exist, failing clearly if it doesn't. */
export function defined<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`Expected ${what} to exist`);
  return value;
}

/** The number or text shown for a labelled <Stat> (see src/ui/Stat.tsx). */
export function statValue(label: string): string | null {
  return within(screen.getByRole('group', { name: label })).getByRole('definition').textContent;
}
