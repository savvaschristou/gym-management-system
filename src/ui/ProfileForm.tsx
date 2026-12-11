import { useState } from 'react';
import type { FormEvent, JSX } from 'react';
import type { SessionUser } from '../domain/auth/User';
import type { ProfileService } from '../services/profile/ProfileService';

/**
 * "Your profile" on the member home page: change your name or email.
 * ProfileService checks and saves; this form only shows the result.
 */
interface ProfileFormProps {
  service: ProfileService;
  user: SessionUser;
}

export default function ProfileForm({ service, user }: ProfileFormProps): JSX.Element {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    const result = service.updateProfile(user, { displayName, email });
    setErrors(result.ok ? [] : result.errors);
    setMessage(result.ok ? 'Profile saved' : '');
  }

  return (
    <section>
      <h2>Your profile</h2>
      <form onSubmit={handleSubmit} noValidate className="inline-form">
        <label htmlFor="profile-name">Name</label>
        <input id="profile-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <label htmlFor="profile-email">Email</label>
        <input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit">Save profile</button>
      </form>
      {errors.map((err) => (
        <p key={err} role="alert" className="error">
          {err}
        </p>
      ))}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
    </section>
  );
}
