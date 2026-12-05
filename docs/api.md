# API Reference (v1.0.0)

The app has no HTTP API: the React pages call these service classes directly, and `src/App.js` creates them. This page documents every public method, the types they use, and where the data is stored. A future REST API would expose the same operations, one endpoint per method.

Dates are strings: days as `YYYY-MM-DD` in the gym's local time zone, and moments as ISO 8601 timestamps (`2026-12-01T20:15:00.000Z`).

## AuthSession

`src/services/auth/AuthSession.ts`. Holds the signed-in user and tells the pages when it changes (Observer pattern). The session is saved in localStorage under `gym.session`, so it survives a refresh.

| Member | Returns | Description |
| --- | --- | --- |
| `currentUser` | `SessionUser \| null` | The signed-in user, or `null`. |
| `signIn(email, password)` | `Promise<SessionUser \| null>` | Checks the password through the `AuthProvider` (Strategy pattern). Returns `null` for a wrong email or password; otherwise saves the session and notifies subscribers. |
| `signOut()` | `void` | Clears the session and notifies subscribers. |
| `subscribe(listener)` | `() => void` | Calls `listener(user)` whenever the user changes. The returned function unsubscribes. |

## SignUpService

`src/services/auth/SignUpService.ts`.

| Method | Returns | Description |
| --- | --- | --- |
| `signUp({ displayName, email, password, confirmPassword })` | `Promise<SignUpResult>` | Creates a member account and signs it in. New accounts are always members; staff accounts can't be created here. |

Errors returned, all at once: `Enter your name`, `Enter a valid email`, `Password must be at least 8 characters`, `Passwords do not match`, `An account with that email already exists`.

## StaffService

`src/services/staff/StaffService.ts`. Every method takes the signed-in user as `actor` and throws `NotAuthorizedError` ("Only staff can do that") when `actor.role` isn't `staff` (ADR-004).

| Method | Returns | Description |
| --- | --- | --- |
| `searchMembers(actor, query, today)` | `MemberSummary[]` | Members whose name or email contains `query` (any case), sorted by name; an empty query lists everyone. Staff accounts and password hashes are never included. |
| `activePlans(actor)` | `MembershipPlan[]` | Plans that can be assigned (`isActive` true). |
| `checkIn(actor, memberId, today, now?)` | `CheckInResult` | Lets the member in if their status is active or grace, and records who let them in. One visit per member per day: a second check-in that day returns the first one with `alreadyCheckedIn: true`. |
| `assignPlan(actor, memberId, planId, today)` | `Membership` | Starts a new active membership today, ending `durationDays` later. Older memberships stay as history. Throws `That plan is not available` or `No member with that id`. |

Check-in refusal reasons: `No membership on file`, `Membership is frozen`, `Membership is cancelled`, `Membership expired on YYYY-MM-DD`.

## LiftService

`src/services/lifts/LiftService.ts`.

| Method | Returns | Description |
| --- | --- | --- |
| `listExercises()` | `Exercise[]` | All exercises, sorted by name. |
| `logSet(user, { exerciseId, weightLbs, reps }, now?)` | `LogResult` | Validates and saves one set. Sets logged on the same local day share one workout session and are numbered per exercise (set 1, 2, 3). |
| `history(user, exerciseId)` | `HistoryRow[]` | That member's sets for one exercise, newest day first, then by set number. Never includes other members' sets. |

Validation errors: `Choose an exercise`, `Weight must be between 0 and 2000 lbs`, `Reps must be a whole number from 1 to 100`.

## Domain functions

`src/domain/membership.ts` and `src/domain/util.ts`. Pure functions with no storage.

| Function | Returns | Description |
| --- | --- | --- |
| `membershipStatus(membership, plan, today)` | `MembershipStatus` | Frozen and cancelled win; otherwise active through `endDate`, then grace for `plan.graceDays`, then expired. |
| `currentMembership(memberships, userId)` | `Membership \| null` | The member's membership with the latest start date. |
| `addDays(day, n)` | `string` | `YYYY-MM-DD` plus `n` days. |
| `localDay(dateOrTimestamp)` | `string` | The `YYYY-MM-DD` day in the browser's time zone. |

## Types

| Type | Fields |
| --- | --- |
| `SessionUser` | `id`, `email`, `displayName`, `role` (`member` or `staff`) |
| `MembershipPlan` | `id`, `name`, `durationDays`, `graceDays`, `isActive` |
| `Membership` | `id`, `userId`, `planId`, `startDate`, `endDate`, `state` (`active`, `frozen` or `cancelled`) |
| `MembershipStatus` | `active`, `grace`, `expired`, `frozen` or `cancelled` (calculated, never stored) |
| `MemberSummary` | `member`, `membership`, `plan`, `status` (the last three `null` when the member has no membership) |
| `CheckIn` | `id`, `memberId`, `staffId`, `checkedInAt` |
| `CheckInResult` | `{ ok: true, status, checkIn, alreadyCheckedIn }` or `{ ok: false, reason }` |
| `Exercise` | `id`, `name`, `muscleGroup` |
| `WorkoutSession` | `id`, `userId`, `startedAt` |
| `LiftSet` | `id`, `sessionId`, `exerciseId`, `setNumber`, `weightLbs`, `reps` |
| `LogResult` | `{ ok: true, set, exercise }` or `{ ok: false, errors }` |
| `HistoryRow` | `date`, `setNumber`, `weightLbs`, `reps` |
| `SignUpResult` | `{ ok: true, user }` or `{ ok: false, errors }` |

## Storage

Each repository keeps one JSON array in the browser's localStorage.

| Key | Holds |
| --- | --- |
| `users` | Accounts, with password hashes |
| `gym.session` | The signed-in user |
| `gym.membershipPlans` | Monthly (30 days, 5 grace), Semester (120, 7), Annual (365, 14) |
| `gym.memberships` | Memberships |
| `gym.checkIns` | Check-ins |
| `gym.exercises` | Back Squat, Bench Press, Deadlift, Overhead Press, Barbell Row |
| `gym.workoutSessions` | One per member per day with logged sets |
| `gym.liftSets` | Logged sets |

The same data has a SQL design in `db/schema.sql` and Sequelize models in `server/models`, ready for when the app moves to a server.
