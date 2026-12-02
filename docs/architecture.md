# Architecture (v1.0.0)

This document describes the system as built for release 1.0.0. It updates our original architecture and design document (`Gym_Management_Architecture_and_Design.pdf`, October 2026); the differences are listed at the end.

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
  ui["UI: Login, SignUpPage, MembershipCard, StaffTools, LiftLog, ProtectedRoute"]
  svc["Services: AuthSession, SignUpService, StaffService, LiftService"]
  dom["Domain: types, membershipStatus, addDays, localDay"]
  data["Data: UserRepository, LocalStorageRepository&lt;T&gt;"]
  ui --> svc --> data
  svc --> dom
  ui --> dom
```

| Layer | Folder | Responsibility |
| --- | --- | --- |
| UI | `src/ui`, `src/Login.tsx` | Forms and pages. No rules and no storage access. |
| Services | `src/services` | The rules: who may do what, validation, check-in decisions, lift sessions. |
| Domain | `src/domain` | Types and pure functions such as `membershipStatus`. |
| Data | `src/data` | Repositories that hide where records are stored. |
| Composition root | `src/App.js` | Creates every repository and service, saves the demo data on first run, and defines the routes. |

## Components

```mermaid
classDiagram
  class AuthSession {
    +currentUser
    +signIn(email, password)
    +signOut()
    +subscribe(listener)
  }
  class AuthProvider {
    <<interface>>
    +signIn(email, password)
  }
  class StaffService {
    +searchMembers(actor, query, today)
    +activePlans(actor)
    +checkIn(actor, memberId, today)
    +assignPlan(actor, memberId, planId, today)
  }
  class LiftService {
    +listExercises()
    +logSet(user, input)
    +history(user, exerciseId)
  }
  class UserRepository {
    <<interface>>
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
  StaffService --> UserRepository
  StaffService --> LocalStorageRepository~T~ : plans, memberships, check-ins
  LiftService --> LocalStorageRepository~T~ : exercises, sessions, sets
```

**Design patterns**

- **Strategy:** `AuthSession` signs in through an `AuthProvider`. `LocalAuthProvider` checks stored accounts; `DemoAuthProvider` holds the demo logins.
- **Observer:** `AuthSession.subscribe` lets `App` re-render the moment someone signs in or out.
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
  L->>R: find today's session (local day) or create one
  L->>R: count earlier sets of this exercise, save new set
  L-->>UI: { ok: true, set }
  UI->>L: history(user, exerciseId)
  UI-->>Member: Confirmation and updated history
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

- 100 automated tests (88 unit, 12 integration), 86.9% statement coverage.
- 14 end-to-end system scenarios ([system-tests.md](system-tests.md)).
- CI on every pull request: lint, type check, tests with coverage, build, database checks and a Docker smoke test. main requires a passing CI run and one approval.

## Changes since the original design

| Area | Original design | As built |
| --- | --- | --- |
| Login state | `AuthService` plus a separate event bus | `AuthSession`, which is also the Observer subject |
| User record | `passwordHash` and `salt` fields | `passwordHash` only (unsalted SHA-256); `displayName` added |
| Routes | `/member`, `/staff` | `/dashboard` (member), `/admin` (staff), `/login`, `/signup` |
| Lift tracking | `LiftLogService` with personal records | `LiftService` with logging and history; personal records later |
| Staff features | Not detailed | `StaffService`: search, check-in, plan assignment |
| Dates | UTC timestamps | Days grouped by the local time zone (`localDay`), fixed in 1.0.0 |
| Persistence | localStorage | localStorage in the app, plus `server/` with Sequelize and SQLite |
| Deployment | Not covered | Docker images, docker compose and a deployment guide |
