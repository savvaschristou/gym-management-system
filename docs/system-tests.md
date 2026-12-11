# System Test Results (v1.1.0)

End-to-end tests of every workflow in the app, run in a real browser against a production build of the final release.

## How the tests were run

- **Tool:** `e2e/system_tests.py` drives Chromium with Playwright, the way a person would: typing into labelled fields, clicking buttons and reading the screen. It also checks what was saved in localStorage.
- **Isolation:** each scenario starts in a fresh browser with empty storage, so the app adds its demo data again and no scenario depends on another.
- **Time zone:** the browser runs in America/New_York, the gym's time zone.
- **Build under test:** `npm run build`, served with `npx serve -s build`, in Chromium 153.0.8010.12.
- **To rerun:** see the instructions at the top of `e2e/system_tests.py`.

## Summary

| Run | Code | Scenarios | Passed | Failed |
| --- | --- | --- | --- | --- |
| v1.0.0, run 1 | main at `41acbdc` | 14 | 12 | 2 |
| v1.0.0, run 2 | release/v1.0.0 with both fixes | 14 | 14 | 0 |
| v1.1.0 | release/v1.1.0 | 21 | 21 | 0 |

The first v1.0.0 run found two defects, both fixed and retested before that release (below). For v1.1.0 the 14 scenarios were updated for the demo gym that a fresh install now gets, and seven were added: one for each new feature, one for phone-sized screens, and one for dark mode. All 21 pass.

## Defects found by system testing

| Defect | Found by | Cause | Fix |
| --- | --- | --- | --- |
| Evening lift sets dated the next day | E2E-14 (v1.0.0) | `LiftService` grouped workouts by the UTC date; 8 pm in Kentucky is already the next day in UTC. | Group by the local day with a new `localDay` helper (v1.0.0). |
| Double-clicking Check in recorded two visits | E2E-13 (v1.0.0) | `StaffService.checkIn` saved a new check-in on every click. | Return the member's existing check-in for that day, and show "already checked in today" (v1.0.0). |
| Staff page wider than a phone screen | E2E-19 (v1.1.0) | The member table's five columns and buttons made the page 513 px wide at 390 px. | Hide the email column on narrow screens and let wide tables scroll inside their card (v1.1.0). |

## Scenarios

| ID | Scenario | Workflow | Expected result | Result |
| --- | --- | --- | --- | --- |
| E2E-01 | New visitor signs up and lands on the member home | Sign up | Account created as a member; member home shows the name and "No membership yet". | Pass |
| E2E-02 | Sign-up rejects bad input and duplicate emails | Sign up (validation) | Errors shown for blank name, bad email, short password, mismatched passwords and an existing email; no account created. | Pass |
| E2E-03 | Member logs in, sees an active membership, and logs out | Log in / log out | Member home shows Monthly, Active; after sign out, /dashboard redirects to /login. | Pass |
| E2E-04 | Wrong password is refused | Log in (failure) | "Wrong email or password" shown; user stays on /login with no session. | Pass |
| E2E-05 | Pages are protected by role | Role-based access | Signed-out users go to /login; a member opening /admin goes to /dashboard; staff opening /dashboard go to /admin; unknown paths go to /login. | Pass |
| E2E-06 | Staff search members by name or email | Search members | Typing narrows the table by name or email; no match shows "No members found". | Pass |
| E2E-07 | Check-in refused, plan assigned, check-in succeeds | Check-in and plan assignment | First check-in refused (no membership); Semester plan assigned with an end date 120 days out; second check-in accepted; member then sees Semester, Active. | Pass |
| E2E-08 | Member logs lifts and sees history per exercise | Log a lift set / lift history | Sets are numbered per exercise; history shows only the chosen exercise, newest first. | Pass |
| E2E-09 | Lift input limits are enforced at the edges | Log a lift set (validation) | 0 lbs x 1 rep and 2000 lbs x 100 reps accepted; -1 lbs, 2001 lbs, 0 reps, 101 reps and 2.5 reps rejected with messages; nothing saved for rejected input. | Pass |
| E2E-10 | Data and session survive a refresh and a new tab | Persistence | After reload the member is still signed in with the same membership and history; a new tab opens straight to the member home. | Pass |
| E2E-11 | Members never see each other's lifts | Data isolation | A second member's history is empty for an exercise the first member logged. | Pass |
| E2E-12 | Frozen or expired members are turned away at check-in | Check-in rules | Check-in refused with the reason (frozen; expired with the date); a member in the grace period is let in. | Pass |
| E2E-13 | Double-clicking Check in records one visit | Check-in (repeat) | Clicking Check in twice for the same member on the same day stores one check-in. | Pass |
| E2E-14 | An evening workout is dated on the right day | Lift history (time zones) | With the browser in America/New_York at 8:00 pm on Dec 1, a logged set shows the date 2026-12-01. | Pass |
| E2E-15 | Member browses the membership plans (new) | Browse membership plans | Member home lists Monthly (30 days, 5 grace), Semester (120, 7) and Annual (365, 14), with the member's own plan marked. | Pass |
| E2E-16 | Member sees personal records and training stats (new) | View stats and personal records | A heavier set is announced as a new record; stats show 1 workout, 2 sets, 1,545 lbs; the record table shows 155 lbs x 3 with a 171 lb estimated max; the demo member's seeded records appear. | Pass |
| E2E-17 | Member edits their profile (new) | Edit member profile | Name and email saved and shown in the header at once; the new email logs in and the old one no longer does; another member's email is refused. | Pass |
| E2E-18 | Staff dashboard shows today at the gym (new) | View the staff dashboard | Dashboard shows 7 members, 4 who can train, 0 check-ins and Priya Shah's plan ending in 3 days; checking Jordan in makes 1 check-in; assigning Sofia a plan makes 5 who can train. | Pass |
| E2E-19 | Pages fit a phone screen (new) | Usability (390 px wide) | Login, member home and staff home all fit a 390-pixel-wide screen with no sideways scrolling. | Pass |
| E2E-20 | Member sees a progress chart for each lift (new) | View lift progress | Bench Press chart has one point per workout day (135, 145, 150 lbs); logging 155 lbs adds a point and moves the latest label to 155 lbs; an exercise done on only one day shows a hint instead. | Pass |
| E2E-21 | Dark mode follows the device and remembers a choice (new) | Usability (dark mode) | A device set to dark starts dark; the Dark mode button switches to light and back; the choice survives a reload and logging in. | Pass |

## Steps and actual results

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

**Actual:** All 5 messages shown; still on /signup; user count unchanged at 8 (the demo data). **Pass.**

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

**Actual:** 9 members listed (the demo gym, Ava, Liam); 'liam' gave 1 row, 'example.com' 2 rows, 'zzz' no rows. **Pass.**

### E2E-07: Check-in refused, plan assigned, check-in succeeds

Steps:

1. Log in as staff; search 'ava'; click Check in
2. Choose Semester and click Assign plan
3. Click Check in again
4. Log in as Ava and view the membership card

**Expected:** First check-in refused (no membership); Semester plan assigned with an end date 120 days out; second check-in accepted; member then sees Semester, Active.

**Actual:** Refused with 'No membership on file'; plan ends 2027-04-08 (120 days); 1 check-in stored; member sees Semester. **Pass.**

### E2E-08: Member logs lifts and sees history per exercise

Steps:

1. Sign up a new member, Ava Thompson
2. Log Bench Press 135x8, Back Squat 185x5, Bench Press 145x6
3. View Bench Press history, then Back Squat, then Deadlift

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

### E2E-14: An evening workout is dated on the right day

Steps:

1. Set the clock to 8:00 pm Eastern on Dec 1; sign up a member; log Bench Press 135x5

**Expected:** With the browser in America/New_York at 8:00 pm on Dec 1, a logged set shows the date 2026-12-01.

**Actual:** History shows 2026-12-01. **Pass.**

### E2E-15: Member browses the membership plans

Steps:

1. Log in as member@demo.gym and find Membership plans

**Expected:** Member home lists Monthly (30 days, 5 grace), Semester (120, 7) and Annual (365, 14), with the member's own plan marked.

**Actual:** 3 plans shown, shortest first, with Monthly marked 'Your plan'. **Pass.**

### E2E-16: Member sees personal records and training stats

Steps:

1. Sign up a new member; check the empty record book
2. Log Bench Press 135x8, then 155x3
3. Log in as the demo member and read their records

**Expected:** A heavier set is announced as a new record; stats show 1 workout, 2 sets, 1,545 lbs; the record table shows 155 lbs x 3 with a 171 lb estimated max; the demo member's seeded records appear.

**Actual:** Record announced; stats ['1', '2', '1,545 lbs']; best set 155 lbs x 3, est. max 171 lbs; demo member has 5 records. **Pass.**

### E2E-17: Member edits their profile

Steps:

1. Try another member's email (member@demo.gym)
2. Change to Ava T. / ava.t@example.com and save
3. Log in with the old email, then the new one

**Expected:** Name and email saved and shown in the header at once; the new email logs in and the old one no longer does; another member's email is refused.

**Actual:** Duplicate refused; header updated immediately; old email refused; new email logged in. **Pass.**

### E2E-18: Staff dashboard shows today at the gym

Steps:

1. Read the headline numbers and the ending-soon list
2. Check in Jordan Reyes; assign Sofia Martinez the Monthly plan

**Expected:** Dashboard shows 7 members, 4 who can train, 0 check-ins and Priya Shah's plan ending in 3 days; checking Jordan in makes 1 check-in; assigning Sofia a plan makes 5 who can train.

**Actual:** Started at ['7', '4', '0', '1']; 1 check-in after Jordan; 5 can train after Sofia's plan. **Pass.**

### E2E-19: Pages fit a phone screen

Steps:

1. Open the login page at 390 px wide
2. Log in as the member, then as staff

**Expected:** Login, member home and staff home all fit a 390-pixel-wide screen with no sideways scrolling.

**Actual:** Fits: login yes, member home yes, staff home yes. **Pass.**

### E2E-20: Member sees a progress chart for each lift

Steps:

1. Log in as member@demo.gym and pick Bench Press
2. Log Bench Press 155 lbs x 3
3. Pick Barbell Row (logged on one day only)

**Expected:** Bench Press chart has one point per workout day (135, 145, 150 lbs); logging 155 lbs adds a point and moves the latest label to 155 lbs; an exercise done on only one day shows a hint instead.

**Actual:** 3 points (135 to 150 lbs), then 4 with the latest label 155 lbs; Barbell Row shows the two-day hint. **Pass.**

### E2E-21: Dark mode follows the device and remembers a choice

Steps:

1. Open the app on a device set to dark mode
2. Click Dark mode to turn it off, then reload
3. Turn dark mode back on and log in as staff

**Expected:** A device set to dark starts dark; the Dark mode button switches to light and back; the choice survives a reload and logging in.

**Actual:** Started dark (background rgb(15, 18, 21)); light after the toggle (rgb(244, 246, 248)) and after a reload; dark again after logging in. **Pass.**
