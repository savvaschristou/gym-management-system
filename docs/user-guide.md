# User Guide (v1.1.0)

How to use the Gym Management System as a member or as front-desk staff.

## Getting started

Open the app in a web browser (Chrome, Edge, Firefox or Safari). When it runs on your own computer the address is http://localhost:3000, or http://localhost:8080 with Docker.

To try it out, use a demo account:

| Email | Password | You'll see |
| --- | --- | --- |
| member@demo.gym | demo123 | The member home, with an active Monthly membership and a few weeks of lifts |
| staff@demo.gym | demo123 | The staff home, with the dashboard and every member |

A new install also comes with six demo members (Jordan, Priya, Marcus, Hannah, Tyler and Sofia, all `@demo.gym` with password `demo123`), so the staff pages have people in every membership status.

**Light or dark:** the app follows your device's light or dark setting. Click **Dark mode** (at the top of every page, or under the login form) to switch; the app remembers your choice on that browser.

**Important:** this version keeps all data in the browser you use. Accounts, memberships and lifts created on one computer or browser don't appear on another. Use one browser on the front-desk computer for staff work.

## For members

### Create an account

1. On the login page, click **New here? Create an account**.
2. Enter your name, email and a password of at least 8 characters, then type the password again.
3. Click **Sign up**. You're signed in and taken to your home page.

If something is wrong, a message under the form says what to fix, such as "Passwords do not match" or "An account with that email already exists".

### Log in and out

Enter your email and password on the login page and click **Log in**. Click **Sign out** at the bottom of your home page when you're done, especially on a shared computer. If you close the browser without signing out, you stay signed in on that browser.

### Check your membership

The **Membership** section shows your plan, its status and the day it ends.

| Status | Meaning |
| --- | --- |
| Active | You can check in. |
| Grace period | Your plan has ended, but you can still check in for a few days while you renew (5 days for Monthly, 7 for Semester, 14 for Annual). |
| Expired | The grace period is over. Ask the front desk to renew. |
| Frozen | Your membership is on hold. |
| Cancelled | Your membership has been cancelled. |
| No membership yet | Ask the front desk to start a plan for you. |

### Log a lift

1. Under **Log a lift**, choose the exercise.
2. Enter the weight in pounds (0 for bodyweight, up to 2000) and the reps (a whole number from 1 to 100).
3. Click **Log set**. The confirmation shows the set number, for example "Logged set 2: Bench Press, 145 lbs x 6".

Sets on the same day are one workout. Set numbers count up for each exercise, so your third bench set of the day is set 3.

When a set beats your best for that exercise (more weight, or the same weight for more reps), the message ends with **New personal record!**

### See your history

The **History** table under the form shows every set you've logged for the chosen exercise, newest day first. Pick another exercise to see its history. Only you can see your lifts.

### See your progress

Under the form, **Progress** charts the exercise you've picked: one point for each day you trained it, at the weight of your heaviest set that day, with the latest weight labelled at the end. Hold the pointer over a point to see that day's set and its estimated one-rep max. The chart appears once you've logged the exercise on two different days.

### See your records and stats

**Records and stats** shows how many days you've trained, how many sets you've logged, and the total weight you've lifted (weight x reps, added up). Below it, **Personal records** lists your best set for each exercise, with an estimated one-rep max: roughly the most you could lift once, worked out from that set with the Epley formula. Everything updates as soon as you log a set.

### Browse the membership plans

**Membership plans** lists every plan the gym sells, with its length and grace period, and marks **Your plan**. To start, renew or change a plan, ask at the front desk.

### Change your name or email

Under **Your profile**, change your name or email and click **Save profile**. The new name shows at the top of the page straight away, and from then on you log in with the new email. Your password stays the same. You can't use an email that another member already has.

## For staff

Log in with a staff account; you're taken to the staff home.

### See today at the gym

The top of the staff home shows the day at a glance:

| Number | Meaning |
| --- | --- |
| Members | Everyone with a member account |
| Can train today | Members whose membership is active or in its grace period |
| Checked in today | Visits recorded today |
| Ending within 7 days | Active memberships that end in the next week; the list below names them, so you can offer a renewal |

The two tables show how many members are in each status, and how many on each plan. The numbers update as soon as you check someone in or assign a plan.

### Find a member

Type part of a member's name or email in **Search members**. The table updates as you type and shows each member's plan and status. "No members found" means nothing matched.

### Check a member in

Click **Check in** on the member's row. The message above the table tells you what happened:

| Message | What to do |
| --- | --- |
| *Name* checked in (Active) | Let them in. |
| *Name* checked in (Grace period) | Let them in, and remind them to renew. |
| *Name* already checked in today | Nothing; the visit was already recorded. |
| *Name* can't check in: No membership on file | Offer them a plan (below). |
| *Name* can't check in: Membership expired on *date* | Offer to renew with a new plan. |
| *Name* can't check in: Membership is frozen or cancelled | Explain why, and check with a manager. |

### Assign or renew a plan

1. On the member's row, choose a plan in the plan menu.
2. Click **Assign plan**. The plan starts today, and the message shows the end date.

| Plan | Length | Grace period |
| --- | --- | --- |
| Monthly | 30 days | 5 days |
| Semester | 120 days | 7 days |
| Annual | 365 days | 14 days |

Assigning a plan to someone who already has one starts a new plan today; the old one is kept as history.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Wrong email or password" | Check the email and caps lock. There's no password reset in this version; staff can't see passwords either. |
| A member who signed up isn't in the staff list | They signed up in a different browser or on a different computer. Have them sign up on the front-desk computer. |
| "An account with that email already exists" when saving your profile | Another member uses that email. Choose a different one, or keep your current email. |
| The page is cut off on a phone | Tables scroll sideways inside their box; swipe the table, not the page. |
| The page shows old or odd data | Sign out and in again. To start over completely, clear the site's data in the browser settings; this deletes every account and lift saved in that browser. |
| You see the login page instead of your home page | Your session ended or you opened a page for the other role. Log in again. |
