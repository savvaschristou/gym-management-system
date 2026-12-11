/**
 * INTEGRATION TESTS: the profile form wired to the real ProfileService,
 * AuthSession and localStorage user repository (over fakeStorage).
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LocalStorageUserRepository } from '../data/LocalStorageUserRepository';
import { AuthSession } from '../services/auth/AuthSession';
import { LocalAuthProvider } from '../services/auth/LocalAuthProvider';
import { ProfileService } from '../services/profile/ProfileService';
import { defined, fakeHasher, fakeStorage } from '../testUtils';
import ProfileForm from '../ui/ProfileForm';

async function renderProfile() {
  const storage = fakeStorage();
  const users = new LocalStorageUserRepository(storage);
  users.save({ id: 'ava', email: 'ava@example.com', displayName: 'Ava Thompson', role: 'member', passwordHash: 'hashed:password1' });
  users.save({ id: 'liam', email: 'liam@example.com', displayName: 'Liam Carter', role: 'member', passwordHash: 'h' });
  const session = new AuthSession(new LocalAuthProvider(users, fakeHasher), storage);
  const me = defined(await session.signIn('ava@example.com', 'password1'), 'signed-in user');
  const heard = jest.fn();
  session.subscribe(heard);
  render(<ProfileForm service={new ProfileService(users, session)} user={me} />);
  return { users, session, heard, storage };
}

function fillAndSave(name: string, email: string) {
  userEvent.clear(screen.getByLabelText('Name'));
  userEvent.type(screen.getByLabelText('Name'), name);
  userEvent.clear(screen.getByLabelText('Email'));
  userEvent.type(screen.getByLabelText('Email'), email);
  userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
}

describe('Integration: profile editing', () => {
  it('starts filled in, saves changes to storage and the session, and tells listeners', async () => {
    const { users, session, heard, storage } = await renderProfile();
    expect(screen.getByLabelText('Name')).toBe(screen.getByDisplayValue('Ava Thompson'));

    fillAndSave('Ava T.', 'ava.t@example.com');
    expect(screen.getByRole('status').textContent).toBe('Profile saved');
    expect(users.findById('ava')).toMatchObject({ displayName: 'Ava T.', email: 'ava.t@example.com' });
    expect(session.currentUser?.displayName).toBe('Ava T.');
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Ava T.' }));
    expect(JSON.parse(defined(storage.raw('gym.session'), 'saved session'))).toMatchObject({ email: 'ava.t@example.com' });
  });

  it("shows errors and saves nothing for a taken email or a blank name", async () => {
    const { users } = await renderProfile();
    fillAndSave('Ava', 'liam@example.com');
    expect(screen.getByRole('alert').textContent).toBe('An account with that email already exists');

    userEvent.clear(screen.getByLabelText('Name'));
    userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toContain('Enter your name');
    expect(screen.queryByRole('status')).toBeNull();
    expect(users.findById('ava')?.email).toBe('ava@example.com');
  });
});
