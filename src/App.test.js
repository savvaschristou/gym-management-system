/**
 * The whole app, as App.js wires it: real services, real localStorage
 * (jsdom's), real password hashing and real routes. These tests cover the
 * composition root, which no other test touches. The app is loaded once, so
 * every test that logs in also signs out.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import { MemoryRouter } from 'react-router-dom';

// jsdom has no Web Crypto; the password hasher needs it, so borrow Node's.
Object.defineProperty(window, 'crypto', { value: webcrypto });
global.TextEncoder = TextEncoder;

let App;
let demoDataReady;

// Loaded after the crypto setup above (an import would run first). The app
// starts like a first visit: empty storage, so it adds its demo data.
beforeAll(() => {
  localStorage.clear();
  ({ default: App, demoDataReady } = require('./App'));
});

async function startAt(path) {
  await demoDataReady;
  render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
    </MemoryRouter>
  );
}

function logIn(email, password) {
  userEvent.type(screen.getByLabelText('Email'), email);
  userEvent.type(screen.getByLabelText('Password'), password);
  userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('App', () => {
  it('sends a visitor to the login page', async () => {
    await startAt('/dashboard');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeTruthy();
  });

  it('logs staff in to the staff home, with the dashboard and the demo gym', async () => {
    await startAt('/login');
    logIn('staff@demo.gym', 'demo123');
    expect(await screen.findByRole('heading', { name: 'Staff home' })).toBeTruthy();
    expect(screen.getByText('Signed in as Demo Staff (staff)')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Members' }).textContent).toBe('Members7');
    expect(screen.getByText(/Priya Shah: Semester ends/)).toBeTruthy();
    userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  });

  it('logs the demo member in to the member home with membership, records and plans', async () => {
    await startAt('/login');
    logIn('member@demo.gym', 'demo123');
    expect(await screen.findByRole('heading', { name: 'Member home' })).toBeTruthy();
    expect(screen.getByText('Status: Active')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Personal records' }).textContent).toContain('150 lbs x 5');
    expect(screen.getByRole('table', { name: 'Membership plans' }).textContent).toContain('Your plan');

    userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
  });

  it('turns away a wrong password', async () => {
    await startAt('/login');
    logIn('member@demo.gym', 'wrong-password');
    expect(await screen.findByText('Wrong email or password')).toBeTruthy();
  });
});
