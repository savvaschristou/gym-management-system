# Architecture (v1.1.0)

This document describes the system as built for release 1.1.0, the final version for the course. It updates our original architecture and design document (`Gym_Management_Architecture_and_Design.pdf`, October 2026); the differences are listed at the end.

## Context

```mermaid
flowchart LR
  member([Member]) --> app
  staff([Staff]) --> app
  app["Gym Management web app<br/>(React, runs in the browser)"] --> ls[("Browser localStorage")]
  db["server/: Sequelize + SQLite<br/>(prepared, not yet connected)"] -.-> sqlite[("gym.sqlite")]
```

The app is a single-page React app. Everything, including the rules, runs in the browser and data is saved in that browser's localStorage (ADR-002). `server/` holds the database layer the app will move to.

## Layers

```mermaid
flowchart TB
  ui["UI: Login, SignUpPage, MemberHome, StaffHome and their parts, ProtectedRoute"]
  svc["Services: AuthSession, SignUpService, ProfileService, MembershipService, StaffService, LiftService"]
  dom["Domain: types, membershipStatus, lifts, validation, dates"]
  data["Data: UserRepository, LocalStorageRepository&lt;T&gt;, demo data"]
  ui --> svc --> data
  svc --> dom
  ui --> dom
```

| Layer | Folder | Responsibility |
| --- | --- | --- |
| UI | `src/ui`, `src/Login.tsx` | Forms and pages. No rules and no storage access. `MemberHome` and `StaffHome` compose each role's page from small components. `LiftProgressChart` draws plain SVG; colors come from CSS variables, which `theme.ts` switches between light and dark. |
| Services | `src/services` | The rules: who may do what, validation, check-in decisions, lift sessions, personal records, dashboard numbers. |
| Domain | `src/domain` | Types and pure functions such as `membershipStatus`, `estimatedOneRepMax` and the shared field rules. |
| Data | `src/data` | Repositories that hide where records are stored, and the demo data a fresh install starts with. |
| Composition root | `src/App.js` | Creates every repository and service, adds the demo data on first run, and defines the routes. |

**SOLID in practice**

- **Single responsibility:** each service owns one area (sign-up, profile, memberships, staff work, lifts), and each page part one job (`LiftLog` logs, `LiftHistory` lists, `LiftStats` summarizes).
- **Open/closed:** a new way to log in is a new `AuthProvider`; `AuthSession` doesn't change.
- **Liskov substitution:** both `UserRepository` implementations pass the same contract tests (`src/data/UserRepository.test.ts`).
- **Interface segregation:** services ask only for the repository methods they use (`Store<T>`, `ReadStore<T>`), so `MembershipService` can't write anything.
- **Dependency inversion:** services depend on repository interfaces, not on localStorage; `App.js` is the one place that picks the real classes.

## Components

```mermaid
classDiagram
  class AuthSession {
    +currentUser
    +signIn(email, password)
    +signOut()
    +subscribe(listener)
    +updateCurrentUser(user)
  }
  class AuthProvider {
    <<interface>>
    +signIn(email, password)
  }
  class StaffService {
    +dashboard(actor, today)
    +searchMembers(actor, query, today)
    +activePlans(actor)
    +checkIn(actor, memberId, today)
    +assignPlan(actor, memberId, planId, today)
  }
  class LiftService {
    +listExercises()
    +logSet(user, input)
    +history(user, exerciseId)
    +progress(user, exerciseId)
    +personalRecords(user)
    +stats(user)
  }
  class SignUpService {
    +signUp(input)
  }
  class ProfileService {
    +updateProfile(user, input)
  }
  class MembershipService {
    +myMembership(user)
    +availablePlans()
  }
  class UserRepository {
    <<interface>>
    +findById(id)
    +findByEmail(email)
    +findAll()
    +save(user)
  }
  class LocalStorageRepository~T~ {
    +findAll()
    +findById(id)
    +save(record)
  }
  AuthSession --> AuthProvider : Strategy
  AuthProvider <|.. LocalAuthProvider
  AuthProvider <|.. DemoAuthProvider
  LocalAuthProvider --> UserRepository
  LocalAuthProvider --> PasswordHasher
  SignUpService --> UserRepository
  SignUpService --> AuthSession
  ProfileService --> UserRepository
  ProfileService --> AuthSession
  MembershipService --> LocalStorageRepository~T~ : plans, memberships
  StaffService --> UserRepository
  StaffService --> LocalStorageRepository~T~ : plans, memberships, check-ins
  LiftService --> LocalStorageRepository~T~ : exercises, sessions, sets
```

**Design patterns**

- **Strategy:** `AuthSession` signs in through an `AuthProvider`. `LocalAuthProvider` checks stored accounts; `DemoAuthProvider` holds the demo logins.
- **Observer:** `AuthSession.subscribe` lets `App` re-render the moment someone signs in or out, or changes their name in their profile.
- **Repository:** services read and write through `UserRepository` and `LocalStorageRepository<T>`, never localStorage directly. Tests swap in in-memory fakes.
- **Dependency injection:** services receive their repositories in their constructors; `App.js` wires them.

## Key flows

**Staff check a member in**

```mermaid
sequenceDiagram
  actor Staff
  participant UI as StaffTools
  participant S as StaffService
  participant D as membershipStatus
  participant R as Repositories
  Staff->>UI: Click "Check in"
  UI->>S: checkIn(staff, memberId, today)
  S->>S: requireStaff(actor)
  S->>R: member, current membership, plan
  S->>D: status on today
  alt frozen, cancelled, expired or no membership
    S-->>UI: { ok: false, reason }
  else already checked in today
    S-->>UI: { ok: true, alreadyCheckedIn: true }
  else active or grace
    S->>R: save CheckIn
    S-->>UI: { ok: true, status }
  end
  UI-->>Staff: Message in the status line
```

**A member logs a set**

```mermaid
sequenceDiagram
  actor Member
  participant UI as LiftLog
  participant L as LiftService
  participant R as Repositories
  Member->>UI: Exercise, weight, reps, "Log set"
  UI->>L: logSet(user, input)
  L->>L: validate limits
  L->>R: member's best earlier set of this exercise
  L->>R: find today's session (local day) or create one
  L->>R: count earlier sets of this exercise, save new set
  L-->>UI: { ok: true, set, personalRecord }
  UI->>L: history, personalRecords, stats
  UI-->>Member: Confirmation (and "New personal record!"), updated history and records
```

## Data

Eight localStorage keys, one per record type (listed in [api.md](api.md#storage)). They match the seven tables of `db/schema.sql` and the Sequelize models in `server/models`: users, membership_plans, memberships, check_ins, exercises, workout_sessions and lift_sets. Membership status and end-of-grace dates are calculated, never stored (ADR-003).

## Security

- Routes: `ProtectedRoute` sends signed-out users to `/login` and users with the wrong role to their own home page.
- Services: `StaffService` checks the role again on every call, so a page bug can't skip it (ADR-004).
- Passwords are hashed with SHA-256 (Web Crypto) before they are stored, so plain text is never saved. The hash isn't salted; the server version should use a slow, salted hash such as bcrypt.
- Limits: because everything runs in the browser, someone with developer tools can change their own data. Real security needs the planned server API.

## Deployment

```mermaid
flowchart LR
  browser([Browser]) -- HTTPS --> caddy["Caddy (TLS)"] --> web["web container<br/>nginx + built React app"]
  dbc["db container<br/>migrations + seed, then exits"] --> vol[("db-data volume")]
```

`docker compose up --build` builds both images. See [deployment.md](deployment.md).

## Quality

- 162 automated tests (141 unit, 17 integration, 4 full-app), 99.5% statement and 93.4% branch coverage.
- 21 end-to-end system scenarios ([system-tests.md](system-tests.md)).
- Static analysis (complexity, security and SonarJS rules) reports zero findings and is enforced in CI.
- CI on every pull request: lint, static analysis, type check, tests with coverage, build, database checks and a Docker smoke test. main requires a passing CI run and one approval.

## Changes since the original design

| Area | Original design | As built |
| --- | --- | --- |
| Login state | `AuthService` plus a separate event bus | `AuthSession`, which is also the Observer subject |
| User record | `passwordHash` and `salt` fields | `passwordHash` only (unsalted SHA-256); `displayName` added |
| Routes | `/member`, `/staff` | `/dashboard` (member), `/admin` (staff), `/login`, `/signup` |
| Lift tracking | `LiftLogService` with personal records | `LiftService`: logging, history, a progress chart per exercise, personal records (with an estimated one-rep max) and stats |
| Appearance | Not covered | A responsive layout with light and dark themes; dark mode follows the device until the user picks one |
| Dashboard | Planned as an admin use case | A dashboard on the staff home page (`StaffService.dashboard`); staff run the front desk, so a separate admin role wasn't needed |
| Staff features | Not detailed | `StaffService`: dashboard, search, check-in (one per member per day), plan assignment |
| Member self-service | Planned use cases: edit profile, browse plans | On the member home: `ProfileService` for name and email, `MembershipService` for plans |
| Dates | UTC timestamps | Days grouped by the local time zone (`localDay`), fixed in 1.0.0 |
| Persistence | localStorage | localStorage in the app, plus `server/` with Sequelize and SQLite |
| Deployment | Not covered | Docker images, docker compose and a deployment guide |
