# System Test Results (v1.0.0)

End-to-end tests of every major workflow, run in a real browser against a production build before tagging v1.0.0.

## How the tests were run

- **Tool:** `e2e/system_tests.py` drives Chromium with Playwright, the way a person would: typing into labelled fields, clicking buttons and reading the screen. It also checks what was saved in localStorage.
- **Isolation:** each scenario starts in a fresh browser with empty storage, so the app saves its demo accounts and plans again and no scenario depends on another.
- **Time zone:** the browser runs in America/New_York, the gym's time zone.
- **Build under test:** `npm run build`, served with `npx serve -s build`, in Chromium 153.0.8010.12.
- **To rerun:** see the instructions at the top of `e2e/system_tests.py`.

## Summary

| Run | Code | Passed | Failed |
| --- | --- | --- | --- |
| 1 | main at `41acbdc` (after PR #8) | 12 | 2 |
| 2 | release/v1.0.0, with both fixes | 14 | 0 |

Run 1 found two defects. Both were fixed on the release branch, with new unit and integration tests, and run 2 passed every scenario.

| Defect | Found by | Cause | Fix |
| --- | --- | --- | --- |
| Evening lift sets dated the next day | E2E-14 | `LiftService` grouped workouts by the UTC date; 8 pm in Kentucky is already the next day in UTC. | Group by the local day with a new `localDay` helper. |
| Double-clicking Check in recorded two visits | E2E-13 | `StaffService.checkIn` saved a new check-in on every click. | Return the member's existing check-in for that day, and show "already checked in today". |

## Scenarios

| ID | Scenario | Workflow | Expected result | Run 1 | Run 2 |
| --- | --- | --- | --- | --- | --- |
| E2E-01 | New visitor signs up and lands on the member home | Sign up | Account created as a member; member home shows the name and "No membership yet". | Pass | Pass |
| E2E-02 | Sign-up rejects bad input and duplicate emails | Sign up (validation) | Errors shown for blank name, bad email, short password, mismatched passwords and an existing email; no account created. | Pass | Pass |
| E2E-03 | Member logs in, sees an active membership, and logs out | Log in / log out | Member home shows Monthly, Active; after sign out, /dashboard redirects to /login. | Pass | Pass |
| E2E-04 | Wrong password is refused | Log in (failure) | "Wrong email or password" shown; user stays on /login with no session. | Pass | Pass |
| E2E-05 | Pages are protected by role | Role-based access | Signed-out users go to /login; a member opening /admin goes to /dashboard; staff opening /dashboard go to /admin; unknown paths go to /login. | Pass | Pass |
| E2E-06 | Staff search members by name or email | Search members | Typing narrows the table by name or email; no match shows "No members found". | Pass | Pass |
| E2E-07 | Check-in refused, plan assigned, check-in succeeds | Check-in and plan assignment | First check-in refused (no membership); Semester plan assigned with an end date 120 days out; second check-in accepted; member then sees Semester, Active. | Pass | Pass |
| E2E-08 | Member logs lifts and sees history per exercise | Log a lift set / lift history | Sets are numbered per exercise; history shows only the chosen exercise, newest first. | Pass | Pass |
| E2E-09 | Lift input limits are enforced at the edges | Log a lift set (validation) | 0 lbs x 1 rep and 2000 lbs x 100 reps accepted; -1 lbs, 2001 lbs, 0 reps, 101 reps and 2.5 reps rejected with messages; nothing saved for rejected input. | Pass | Pass |
| E2E-10 | Data and session survive a refresh and a new tab | Persistence | After reload the member is still signed in with the same membership and history; a new tab opens straight to the member home. | Pass | Pass |
| E2E-11 | Members never see each other's lifts | Data isolation | A second member's history is empty for an exercise the first member logged. | Pass | Pass |
| E2E-12 | Frozen or expired members are turned away at check-in | Check-in rules | Check-in refused with the reason (frozen; expired with the date); a member in the grace period is let in. | Pass | Pass |
| E2E-13 | Double-clicking Check in records one visit | Check-in (repeat) | Clicking Check in twice for the same member on the same day stores one check-in. | Fail | Pass |
| E2E-14 | An evening workout is dated on the right day | Lift history (time zones) | With the browser in America/New_York at 8:00 pm on Dec 1, a logged set shows the date 2026-12-01. | Fail | Pass |

## Steps and actual results (run 2)

### E2E-01: New visitor signs up and lands on the member home

Steps:

1. Open /signup; enter Ava Thompson, ava@example.com, password1 twice; click Sign up
2. Check stored user: role member, password stored only as a hash

**Expected:** Account created as a member; member home shows the name and "No membership yet".

**Actual:** Redirected to /dashboard; stored role 'member'; no plain-text password in storage. **Pass.**

### E2E-02: Sign-up rejects bad input and duplicate emails

Steps:

1. Submit with blank name, email 'not-an-email', password 'short', confirm 'different'
2. Submit a valid form using the demo member's email member@demo.gym

**Expected:** Errors shown for blank name, bad email, short password, mismatched passwords and an existing email; no account created.

**Actual:** All 5 messages shown; still on /signup; user count unchanged at 2 (the demo accounts). **Pass.**

### E2E-03: Member logs in, sees an active membership, and logs out

Steps:

1. Log in as member@demo.gym / demo123
2. Click Sign out, then open /dashboard directly

**Expected:** Member home shows Monthly, Active; after sign out, /dashboard redirects to /login.

**Actual:** Membership card showed Monthly, Active; /dashboard after sign-out went to /login. **Pass.**

### E2E-04: Wrong password is refused

Steps:

1. Log in as member@demo.gym with password wrongpass
2. Open /dashboard directly

**Expected:** "Wrong email or password" shown; user stays on /login with no session.

**Actual:** Error shown; no session created (/dashboard redirected to /login). **Pass.**

### E2E-05: Pages are protected by role

Steps:

1. Signed out: open /admin and /no-such-page
2. As member: open /admin
3. As staff: open /dashboard and /login

**Expected:** Signed-out users go to /login; a member opening /admin goes to /dashboard; staff opening /dashboard go to /admin; unknown paths go to /login.

**Actual:** All five redirects went where expected; member never saw staff tools. **Pass.**

### E2E-06: Staff search members by name or email

Steps:

1. Sign up Ava Thompson and Liam Carter, then log in as staff
2. Search 'liam', then 'example.com', then 'zzz'

**Expected:** Typing narrows the table by name or email; no match shows "No members found".

**Actual:** 3 members listed (demo member, Ava, Liam); 'liam' gave 1 row, 'example.com' 2 rows, 'zzz' no rows. **Pass.**

### E2E-07: Check-in refused, plan assigned, check-in succeeds

Steps:

1. Log in as staff; search 'ava'; click Check in
2. Choose Semester and click Assign plan
3. Click Check in again
4. Log in as Ava and view the membership card

**Expected:** First check-in refused (no membership); Semester plan assigned with an end date 120 days out; second check-in accepted; member then sees Semester, Active.

**Actual:** Refused with 'No membership on file'; plan ends 2027-04-01 (120 days); 1 check-in stored; member sees Semester. **Pass.**

### E2E-08: Member logs lifts and sees history per exercise

Steps:

1. Log Bench Press 135x8, Back Squat 185x5, Bench Press 145x6
2. View Bench Press history, then Back Squat, then Deadlift

**Expected:** Sets are numbered per exercise; history shows only the chosen exercise, newest first.

**Actual:** Set numbers 1, 1, 2; Bench history 2 rows, Squat 1, Deadlift none; all sets in 1 workout session. **Pass.**

### E2E-09: Lift input limits are enforced at the edges

Steps:

1. Log 0x1 and 2000x100
2. Log -1x5, 2001x5, 100x0, 100x101 and 100x2.5

**Expected:** 0 lbs x 1 rep and 2000 lbs x 100 reps accepted; -1 lbs, 2001 lbs, 0 reps, 101 reps and 2.5 reps rejected with messages; nothing saved for rejected input.

**Actual:** 2 boundary sets accepted; all 5 invalid sets rejected with an error; 2 sets stored. **Pass.**

### E2E-10: Data and session survive a refresh and a new tab

Steps:

1. Reload the page and choose Overhead Press
2. Open the app in a new tab

**Expected:** After reload the member is still signed in with the same membership and history; a new tab opens straight to the member home.

**Actual:** Still signed in after reload; history row kept; new tab went straight to /dashboard. **Pass.**

### E2E-11: Members never see each other's lifts

Steps:

1. Sign up Liam Carter and open Bench Press history

**Expected:** A second member's history is empty for an exercise the first member logged.

**Actual:** Liam's Bench Press history empty while the demo member's 225x3 set is stored. **Pass.**

### E2E-12: Frozen or expired members are turned away at check-in

Steps:

1. Prepare three members in storage: frozen, expired 30 days ago, in grace period (ended 2 days ago)
2. Check in each of the three

**Expected:** Check-in refused with the reason (frozen; expired with the date); a member in the grace period is let in.

**Actual:** Frozen refused; expired refused with date; grace-period member let in ('Gina Grace checked in (Grace period)'). **Pass.**

### E2E-13: Double-clicking Check in records one visit

Steps:

1. Click Check in twice for Demo Member
2. Check the stored check-ins and the message shown

**Expected:** Clicking Check in twice for the same member on the same day stores one check-in.

**Actual:** 1 check-in stored for one visit; message: 'Demo Member already checked in today (Active)'. **Pass.**

**Run 1:** 2 check-ins stored for one visit: StaffService.checkIn saves a new check-in on every click. **Fail.**

### E2E-14: An evening workout is dated on the right day

Steps:

1. Set the clock to 8:00 pm Eastern on Dec 1; log Bench Press 135x5

**Expected:** With the browser in America/New_York at 8:00 pm on Dec 1, a logged set shows the date 2026-12-01.

**Actual:** History shows 2026-12-01. **Pass.**

**Run 1:** History shows 2026-12-02. LiftService dates sessions by the UTC day. **Fail.**
