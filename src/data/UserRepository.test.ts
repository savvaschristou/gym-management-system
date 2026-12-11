import type { User } from '../domain/auth/User';
import { fakeStorage } from '../testUtils';
import { InMemoryUserRepository } from './InMemoryUserRepository';
import { LocalStorageUserRepository } from './LocalStorageUserRepository';
import type { UserRepository } from './UserRepository';

/**
 * One set of tests run against both implementations (Liskov substitution):
 * anything written against UserRepository must behave the same with either.
 */
const ava: User = { id: 'u1', email: 'ava@example.com', displayName: 'Ava', role: 'member', passwordHash: 'h' };

describe.each<[string, () => UserRepository]>([
  ['InMemoryUserRepository', () => new InMemoryUserRepository()],
  ['LocalStorageUserRepository', () => new LocalStorageUserRepository(fakeStorage())],
])('%s', (_name, create) => {
  it('finds a saved user by id and by email in any case', () => {
    const repo = create();
    repo.save(ava);
    expect(repo.findById('u1')).toEqual(ava);
    expect(repo.findByEmail('AVA@example.com')).toEqual(ava);
    expect(repo.findById('nobody')).toBeUndefined();
  });

  it('replaces a user saved again with the same id, even with a new email', () => {
    const repo = create();
    repo.save(ava);
    repo.save({ ...ava, email: 'ava.t@example.com' });
    expect(repo.findAll()).toHaveLength(1);
    expect(repo.findByEmail('ava@example.com')).toBeUndefined();
    expect(repo.findByEmail('ava.t@example.com')?.id).toBe('u1');
  });
});
