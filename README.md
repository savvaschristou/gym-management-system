# Gym Management System

A web app for a small gym. Members see their membership status and log their lifts; staff search members, check them in and assign membership plans. The app enforces the gym's rules for them, such as turning away a member whose plan has expired.

Built with React and TypeScript by Savvas Christou, Elif Akcivi, Chinguun Maidar and Sawyer Hess for a software engineering course.

**What works today:** sign up, log in and out, membership status, member search, check-in, plan assignment, lift logging and lift history (9 of the 13 planned use cases). Still to come: browsing plans, stats and personal records, an admin dashboard and profile editing.

## Contents

- [Architecture overview](#architecture-overview)
- [Prerequisites](#prerequisites)
- [Installation and setup](#installation-and-setup)
- [Running the application](#running-the-application)
- [Running with Docker](#running-with-docker)
- [Running tests](#running-tests)
- [API documentation](#api-documentation)
- [Database](#database)
- [Contributing](#contributing)
- [Project documents](#project-documents)

## Architecture overview

The app is a single-page React app in layers. Each layer only calls the one below it.

```
UI          src/ui, src/Login.tsx       React pages and forms
  |
Services    src/services                the rules: AuthSession, SignUpService, StaffService, LiftService
  |
Domain      src/domain                  types and pure functions such as membershipStatus()
Data        src/data                    repositories that hide where data is stored
  |
Storage     browser localStorage        (server/ holds a SQLite database, not yet used by the app)
```

- `src/App.js` creates every repository and service and passes them to the pages. It's the only place things are wired together.
- **Patterns:** Strategy (`AuthProvider`, with real and demo logins), Observer (`AuthSession.subscribe`), Repository (`UserRepository`, `LocalStorageRepository<T>`) and dependency injection (services take repositories in their constructors, so tests can pass fakes).
- **Roles:** routes are guarded by `ProtectedRoute`, and staff-only actions are checked again inside `StaffService`.
- **Derived values are calculated, not stored.** Membership status (active, grace period, expired) and end dates come from the stored start date and plan.

The reasons behind these choices are in [docs/adr.md](docs/adr.md).

## Prerequisites

| Tool | Version | Needed for |
| --- | --- | --- |
| Node.js | 24 (npm 11) | Running and testing the app. Older npm versions reject our lockfile. |
| Git | any recent | Cloning and contributing |
| Docker Desktop or Docker Engine with Compose | 25 or newer | Optional: running the app in containers |

## Installation and setup

```bash
git clone https://github.com/savvaschristou/gym-management-system.git
cd gym-management-system
npm ci
```

`npm ci` installs the exact versions in `package-lock.json`. No environment variables are needed to run the app locally.

## Running the application

```bash
npm start
```

Open http://localhost:3000. The page reloads as you edit.

| Email | Password | Role |
| --- | --- | --- |
| member@demo.gym | demo123 | Member |
| staff@demo.gym | demo123 | Staff |

You can also sign up as a new member. Data is kept in your browser; to start fresh, clear the site data in your browser's developer tools.

To build the production version, run `npm run build`. The optimized files go to `build/`.

## Running with Docker

```bash
cp .env.example .env        # optional: change the port or other settings
docker compose up --build
```

Open http://localhost:8080. Two containers start:

| Service | Image | What it does |
| --- | --- | --- |
| `web` | `gym-management-web` | Builds the React app in a Node stage, then serves it with nginx. Health check at `/healthz`. |
| `db` | `gym-management-db` | Runs the database migrations, adds demo data to an empty database, then exits. The SQLite file is kept in the `db-data` volume. |

Stop with `docker compose down`. Add `-v` to also delete the database volume.

| Variable | Default | Meaning |
| --- | --- | --- |
| `WEB_PORT` | `8080` | Host port for the web container |
| `IMAGE_TAG` | `latest` | Tag for the built images, so older versions can be kept for rollback |
| `SEED_DEMO_DATA` | `true` | Add demo users and data to an empty database. Use `false` in production. |

How the images are built, and how to deploy them, is in the [deployment guide](docs/deployment.md).

## Running tests

```bash
npm test                    # watch mode while you work
npm test -- --watchAll=false   # every unit and integration test, once
npm run test:coverage       # the same, plus a coverage report in coverage/
npm run lint                # ESLint
npx tsc --noEmit            # TypeScript type check
```

- **Unit tests** sit next to the code they test (`membership.test.ts`, `StaffService.test.ts`) and use in-memory fakes from `src/testUtils.ts`.
- **Integration tests** in `src/integration/` render a real screen wired to the real services and repositories, then check both the screen and the stored data.

CI runs all of this on every pull request, plus the database checks and a Docker build with a smoke test. See [.github/workflows/ci.yml](.github/workflows/ci.yml).

## API documentation

The app has no HTTP API yet: the pages call the services directly. These service methods are the app's API, and a future REST API would expose the same operations.

### AuthSession (`src/services/auth/AuthSession.ts`)

| Method | Returns | Notes |
| --- | --- | --- |
| `signIn(email, password)` | `Promise<SessionUser \| null>` | `null` for a wrong email or password. Notifies subscribers on success. |
| `signOut()` | `void` | Clears the session and notifies subscribers. |
| `subscribe(listener)` | unsubscribe function | Called with the current user whenever it changes. |

### SignUpService (`src/services/auth/SignUpService.ts`)

| Method | Returns | Notes |
| --- | --- | --- |
| `signUp({ displayName, email, password, confirmPassword })` | `Promise<SignUpResult>` | Validates the form, rejects a duplicate email, and always creates a member (never staff). |

### StaffService (`src/services/staff/StaffService.ts`)

Every method takes the signed-in user as `actor` and throws `NotAuthorizedError` ("Only staff can do that") if they aren't staff. Dates are `YYYY-MM-DD`.

| Method | Returns | Notes |
| --- | --- | --- |
| `searchMembers(actor, query, today)` | `MemberSummary[]` | Matches name or email; each member comes with their current plan and status. |
| `activePlans(actor)` | `MembershipPlan[]` | Plans that can be assigned. |
| `checkIn(actor, memberId, today)` | `{ ok: true, status, checkIn }` or `{ ok: false, reason }` | Refuses members with no membership, or one that's frozen, cancelled or expired. |
| `assignPlan(actor, memberId, planId, today)` | `Membership` | Starts a new membership today; the end date comes from the plan's length. Throws for an unknown member or inactive plan. |

### LiftService (`src/services/lifts/LiftService.ts`)

| Method | Returns | Notes |
| --- | --- | --- |
| `listExercises()` | `Exercise[]` | Sorted by name. |
| `logSet(user, { exerciseId, weightLbs, reps })` | `{ ok: true, set, exercise }` or `{ ok: false, errors }` | Weight 0 to 2000 lbs, reps a whole number from 1 to 100. Sets on the same day share one workout session and are numbered per exercise. |
| `history(user, exerciseId)` | `HistoryRow[]` | That member's sets for one exercise, newest day first. |

## Database

`server/` holds the database layer the app will move to: Sequelize models, migrations and seed data, using SQLite (one file, nothing to install). It has 7 tables: users, membership_plans, memberships, check_ins, exercises, workout_sessions and lift_sets.

```bash
cd server
npm ci
npm run db:reset   # build every table from scratch, then add test data
npm run db:check   # row counts, relationships and constraint checks
npm run db:setup   # migrate, then add demo data only if the database is empty (used by Docker)
```

Set `DB_STORAGE` to keep the database file somewhere other than `server/gym.sqlite`. The reference PostgreSQL schema is in [db/schema.sql](db/schema.sql).

## Contributing

1. **Branch from main** using `type/short-name`, for example `feature/plan-browser` or `fix/check-in-twice`.
2. **Commit** with `type: short summary` messages (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `ci:`).
3. **Write tests** for any new rule. Business rules go in a service or domain function, not in a page, so they can be unit tested.
4. **Check locally** with `npm run lint` and `npm test -- --watchAll=false` before pushing.
5. **Open a pull request** into main and fill in the template: summary, changes, how to test.
6. **Get a review.** main is protected: a pull request needs one approval, passing CI and an up-to-date branch, and is merged with squash. Reviewers leave at least one specific comment, not just an approval.

The full process is in [docs/git-workflow.md](docs/git-workflow.md).

## Project documents

- [Architecture decision records](docs/adr.md)
- [Git workflow](docs/git-workflow.md)
- [Deployment guide](docs/deployment.md)
- [Architecture and design](docs/Gym_Management_Architecture_and_Design.pdf)
- [Testing strategy](docs/Gym_Management_Testing_Strategy.pdf)
