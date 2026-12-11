import { InMemoryUserRepository } from '../../data/InMemoryUserRepository';
import type { User } from '../../domain/auth/User';
import { defined, fakeHasher } from '../../testUtils';
import { AuthSession } from '../auth/AuthSession';
import { LocalAuthProvider } from '../auth/LocalAuthProvider';
import { ProfileService } from './ProfileService';

const ava: User = { id: 'ava', email: 'ava@example.com', displayName: 'Ava Thompson', role: 'member', passwordHash: 'hashed:password1' };
const liam: User = { id: 'liam', email: 'liam@example.com', displayName: 'Liam Carter', role: 'member', passwordHash: 'h' };

async function setup() {
  const users = new InMemoryUserRepository();
  users.save(ava);
  users.save(liam);
  const session = new AuthSession(new LocalAuthProvider(users, fakeHasher));
  const signedIn = await session.signIn('ava@example.com', 'password1');
  return { users, session, service: new ProfileService(users, session), me: defined(signedIn, 'signed-in user') };
}

describe('ProfileService', () => {
  it('saves a new name and email, trimmed and lower-cased, and updates the session', async () => {
    const { users, session, service, me } = await setup();
    const result = service.updateProfile(me, { displayName: '  Ava T. ', email: ' Ava.T@Example.com ' });

    expect(result).toEqual({ ok: true, user: { ...me, displayName: 'Ava T.', email: 'ava.t@example.com' } });
    expect(users.findById('ava')).toMatchObject({ displayName: 'Ava T.', email: 'ava.t@example.com', passwordHash: 'hashed:password1' });
    expect(session.currentUser?.displayName).toBe('Ava T.');
  });

  it('lets the member log in with the new email afterwards', async () => {
    const { session, service, me } = await setup();
    service.updateProfile(me, { displayName: 'Ava', email: 'new@example.com' });
    session.signOut();
    expect(await session.signIn('new@example.com', 'password1')).toMatchObject({ id: 'ava' });
    expect(await session.signIn('ava@example.com', 'password1')).toBeNull();
  });

  it('keeps the same email without calling it a duplicate', async () => {
    const { service, me } = await setup();
    expect(service.updateProfile(me, { displayName: 'Ava', email: 'AVA@example.com' }).ok).toBe(true);
  });

  it("refuses another member's email and invalid fields, saving nothing", async () => {
    const { users, service, me } = await setup();
    expect(service.updateProfile(me, { displayName: 'Ava', email: 'liam@example.com' })).toEqual({
      ok: false,
      errors: ['An account with that email already exists'],
    });
    expect(service.updateProfile(me, { displayName: ' ', email: 'nope' })).toEqual({
      ok: false,
      errors: ['Enter your name', 'Enter a valid email'],
    });
    expect(users.findById('ava')).toEqual(ava);
  });

  it('never changes the role or password', async () => {
    const { users, service, me } = await setup();
    const sneaky = { displayName: 'Ava', email: 'ava@example.com', role: 'staff', passwordHash: 'x' };
    service.updateProfile(me, sneaky);
    expect(users.findById('ava')).toMatchObject({ role: 'member', passwordHash: 'hashed:password1' });
  });

  it('reports a user who no longer exists', async () => {
    const { service } = await setup();
    const ghost = { id: 'ghost', email: 'g@example.com', displayName: 'G', role: 'member' as const };
    expect(service.updateProfile(ghost, { displayName: 'G', email: 'g@example.com' }).ok).toBe(false);
  });
});
