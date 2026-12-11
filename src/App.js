import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import './App.css';
import Login from './Login';
import { LocalStorageRepository } from './data/LocalStorageRepository';
import { LocalStorageUserRepository } from './data/LocalStorageUserRepository';
import { ROLE_HOME } from './domain/auth/roleHome';
import { AuthSession } from './services/auth/AuthSession';
import { DEMO_ACCOUNTS } from './services/auth/DemoAuthProvider';
import { LocalAuthProvider } from './services/auth/LocalAuthProvider';
import { LoginValidator } from './services/auth/LoginValidator';
import { LiftService } from './services/lifts/LiftService';
import { MembershipService } from './services/membership/MembershipService';
import { Sha256PasswordHasher } from './services/auth/PasswordHasher';
import { SignUpService } from './services/auth/SignUpService';
import { ProfileService } from './services/profile/ProfileService';
import { StaffService } from './services/staff/StaffService';
import MemberHome from './ui/MemberHome';
import ProtectedRoute from './ui/ProtectedRoute';
import SignUpPage from './ui/SignUpPage';
import StaffHome from './ui/StaffHome';
import { applyTheme, deviceWantsDark, initialTheme } from './ui/theme';
import ThemeToggle from './ui/ThemeToggle';

// Created once at startup. This is the only place that picks the real
// classes; everything else receives them (dependency injection).
const users = new LocalStorageUserRepository();
const hasher = new Sha256PasswordHasher();
const session = new AuthSession(new LocalAuthProvider(users, hasher), window.localStorage);
const validator = new LoginValidator();
const signUpService = new SignUpService(users, hasher, session);
const plans = new LocalStorageRepository('gym.membershipPlans');
const memberships = new LocalStorageRepository('gym.memberships');
const checkIns = new LocalStorageRepository('gym.checkIns');
const staffService = new StaffService(users, plans, memberships, checkIns);
const exercises = new LocalStorageRepository('gym.exercises');
const memberServices = {
  membership: new MembershipService(plans, memberships),
  lifts: new LiftService(exercises, new LocalStorageRepository('gym.workoutSessions'), new LocalStorageRepository('gym.liftSets')),
  profile: new ProfileService(users, session),
};

// Light or dark mode: the saved choice, otherwise the device's setting.
applyTheme(initialTheme(window.localStorage, deviceWantsDark()));

const DEMO_MEMBERSHIP_DAYS = 30; // matches the Monthly plan below

/** A date as 'YYYY-MM-DD' in the user's own time zone, `daysFromNow` days ahead. */
function localDate(daysFromNow = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toLocaleDateString('en-CA'); // en-CA formats as YYYY-MM-DD
}

// Save the demo accounts as real users the first time the app runs, so the
// demo logins work through LocalAuthProvider like any other account.
DEMO_ACCOUNTS.forEach(async (account) => {
  if (users.findByEmail(account.email)) return;
  users.save({
    id: `demo-${account.role}`,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    passwordHash: await hasher.hash(account.password),
  });
});

// Save the membership plans (same values as db/schema.sql) and give the demo
// member a monthly membership, the first time the app runs.
if (plans.findAll().length === 0) {
  plans.save({ id: 'monthly', name: 'Monthly', durationDays: 30, graceDays: 5, isActive: true });
  plans.save({ id: 'semester', name: 'Semester', durationDays: 120, graceDays: 7, isActive: true });
  plans.save({ id: 'annual', name: 'Annual', durationDays: 365, graceDays: 14, isActive: true });
}
if (!memberships.findAll().some((m) => m.userId === 'demo-member')) {
  memberships.save({
    id: 'demo-membership',
    userId: 'demo-member',
    planId: 'monthly',
    state: 'active',
    startDate: localDate(),
    endDate: localDate(DEMO_MEMBERSHIP_DAYS),
  });
}

// Save a starter list of exercises (the same five as db/schema.sql's original
// demo data) the first time the app runs.
if (exercises.findAll().length === 0) {
  exercises.save({ id: 'back-squat', name: 'Back Squat', muscleGroup: 'Legs' });
  exercises.save({ id: 'bench-press', name: 'Bench Press', muscleGroup: 'Chest' });
  exercises.save({ id: 'deadlift', name: 'Deadlift', muscleGroup: 'Back' });
  exercises.save({ id: 'overhead-press', name: 'Overhead Press', muscleGroup: 'Shoulders' });
  exercises.save({ id: 'barbell-row', name: 'Barbell Row', muscleGroup: 'Back' });
}

/** The frame around every signed-in page: header bar, page title, content. */
function Home({ title, user, children }) {
  return (
    <>
      <header className="topbar">
        <span className="brand">Gym Management</span>
        <span className="who">
          Signed in as {user.displayName} ({user.role})
        </span>
        <ThemeToggle store={window.localStorage} />
        <button className="secondary" onClick={() => session.signOut()}>
          Sign out
        </button>
      </header>
      <main>
        <h1>{title}</h1>
        {children}
      </main>
    </>
  );
}

function App() {
  const [user, setUser] = useState(session.currentUser);

  useEffect(() => session.subscribe(setUser), []);

  // Signed-in users who open /login or /signup go to their own home page.
  const homeIfSignedIn = (page) => (user ? <Navigate to={ROLE_HOME[user.role]} replace /> : page);

  return (
    <div className="App">
      <Routes>
        <Route
          path="/login"
          element={homeIfSignedIn(
            <div className="auth card">
              <Login session={session} validator={validator} />
              <p>
                <Link to="/signup">New here? Create an account</Link>
              </p>
              <ThemeToggle store={window.localStorage} />
            </div>
          )}
        />
        <Route
          path="/signup"
          element={homeIfSignedIn(
            <div className="auth card">
              <SignUpPage signUpService={signUpService} />
              <ThemeToggle store={window.localStorage} />
            </div>
          )}
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute user={user} role="member">
              <Home title="Member home" user={user}>
                <MemberHome services={memberServices} user={user} today={localDate()} />
              </Home>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute user={user} role="staff">
              <Home title="Staff home" user={user}>
                <StaffHome service={staffService} staff={user} today={localDate()} />
              </Home>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

export default App;
