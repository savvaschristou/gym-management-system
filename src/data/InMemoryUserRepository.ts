import type { User } from '../domain/auth/User';
import type { UserRepository } from './UserRepository';

/** Map-based repository for tests, keyed by id like the real one. */
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  findById(id: string): User | undefined {
    return this.users.get(id);
  }

  findByEmail(email: string): User | undefined {
    const wanted = email.toLowerCase();
    return this.findAll().find((u) => u.email.toLowerCase() === wanted);
  }

  findAll(): User[] {
    return Array.from(this.users.values());
  }

  save(user: User): void {
    this.users.set(user.id, user);
  }
}
