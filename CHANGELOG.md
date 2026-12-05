# Changelog

This project follows [semantic versioning](https://semver.org): MAJOR.MINOR.PATCH.

## v1.0.0 (December 2026)

The first release of the Gym Management System: membership management for front-desk staff and lift tracking for members, in one web app.

### Features

**Members**
- Sign up with name, email and password; new accounts are always members.
- Log in and out; the session survives a page refresh.
- See their membership plan, status (active, grace period, expired, frozen, cancelled) and end date.
- Log lift sets (exercise, weight, reps) with validation; sets on the same day form one workout, numbered per exercise.
- See their history for each exercise, newest first.

**Staff**
- Search members by name or email, with each member's plan and status.
- Check members in. Members with no membership, or a frozen, cancelled or expired one, are turned away with the reason; members in their grace period are let in.
- Assign or renew a plan (Monthly, Semester, Annual); the end date is calculated from the plan.

**Everyone**
- Role-based pages: members and staff each have their own home, and staff actions are checked again in the service layer.

### Fixed in this release

Both were found by end-to-end system testing and are now covered by unit, integration and system tests.

- Lift sets logged in the evening were dated the next day, because workouts were grouped by the UTC date. They now use the local day.
- Clicking **Check in** twice recorded two visits. A member now gets one check-in per day, and staff see "already checked in today".

### Infrastructure

- GitHub Actions CI on every pull request: lint, type check, tests with coverage, production build, database migrations and checks, and a Docker build with a smoke test.
- Protected main branch: pull request, one approval and passing CI required.
- Docker images for the web app (nginx) and the database (Sequelize + SQLite), run with `docker compose up --build`.
- Database layer in `server/`: seven tables with migrations, seed data and automated checks.

### Quality

- 100 automated tests (88 unit, 12 integration), all passing; 86.9% statement coverage.
- 14 of 14 end-to-end system test scenarios passing ([docs/system-tests.md](docs/system-tests.md)).

### Known issues

- **Data stays in one browser.** Accounts, memberships and lifts are saved in the browser's localStorage, so they don't move between computers. Use one browser on the front-desk computer.
- **Client-side only security.** Rules run in the browser, so a user with developer tools can edit their own data. Passwords are stored as unsalted SHA-256 hashes, and the demo accounts have published passwords.
- **No password reset**, and no way in the app to freeze, cancel or edit a membership or a member's profile.
- **The database in `server/` isn't connected to the app yet.** The Docker db container prepares it, but the web app doesn't read it.
- 14 warnings remain from the stricter static-analysis rules, mostly page components longer than 60 lines.

### Future enhancements

- Browse membership plans as a member.
- Stats and personal records from logged lifts.
- An admin dashboard with check-ins, members and plan mix.
- Editing member profiles; freezing and cancelling memberships.
- A server API on the existing database, with server-side login and salted, slow password hashing.
- Hosted deployment, check-in by QR code, a phone-friendly layout, and automated dependency updates.
