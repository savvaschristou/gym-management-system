import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import './App.css';
import Login from './Login';
import { LocalStorageRepository } from './data/LocalStorageRepository';
import { LocalStorageUserRepository } from './data/LocalStorageUserRepository';
import { seedDemoData } from './data/demoData';
import { ROLE_HOME } from './domain/auth/roleHome';
import { localDay } from './domain/util';
import { AuthSession } from './services/auth/AuthSession';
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
const exercises = new LocalStorageRepository('gym.exercises');
const sessions = new LocalStorageRepository('gym.workoutSessions');
const sets = new LocalStorageRepository('gym.liftSets');
const staffService = new StaffService(users, plans, memberships, checkIns);
const memberServices = {
  membership: new MembershipService(plans, memberships),
  lifts: new LiftService(exercises, sessions, sets),
  profile: new ProfileService(users, session),
};

/** Today as 'YYYY-MM-DD' in the gym's (the browser's) time zone. */
const today = () => localDay(new Date());

// Light or dark mode: the saved choice, otherwise the device's setting.
applyTheme(initialTheme(window.localStorage, deviceWantsDark()));

// Add the plans, exercises, demo logins and demo gym the first time the app runs.
export const demoDataReady = seedDemoData({ users, plans, memberships, exercises, sessions, sets }, hasher, today());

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
                <MemberHome services={memberServices} user={user} today={today()} />
              </Home>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute user={user} role="staff">
              <Home title="Staff home" user={user}>
                <StaffHome service={staffService} staff={user} today={today()} />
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
