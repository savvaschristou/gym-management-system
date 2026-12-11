"""System (end-to-end) test scenarios for the Gym Management System.

Drives the app in Chromium through every major workflow and records each
result in e2e/results/results.json. Each scenario starts in a fresh browser,
so localStorage is empty and the app saves its demo data again.

Run against a production build:
    npm run build && npx serve -s build -l 5057
    pip install playwright && python -m playwright install chromium
    python e2e/system_tests.py http://localhost:5057
"""
import json, re, sys, time, traceback
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5057"
OUT = Path(__file__).parent / "results"
OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=5000)
results = []
SCENARIOS = []


def scenario(sid, title, workflow, expected):
    def wrap(fn):
        SCENARIOS.append((sid, title, workflow, expected, fn))
        return fn
    return wrap


class Run:
    def __init__(self, page):
        self.page, self.steps, self.notes = page, [], []

    def step(self, text):
        self.steps.append(text)

    def fill(self, label, value, **kw):
        self.page.get_by_label(label, **kw).fill(value)

    def login(self, email, password):
        self.page.goto(BASE + "/login")
        self.fill("Email", email)
        self.fill("Password", password)
        self.page.get_by_role("button", name="Log in").click()

    def signup(self, name, email, pw, confirm=None):
        self.page.goto(BASE + "/signup")
        self.fill("Name", name)
        self.fill("Email", email)
        self.fill("Password", pw, exact=True)
        self.fill("Confirm password", confirm if confirm is not None else pw)
        self.page.get_by_role("button", name="Sign up").click()

    def signout(self):
        self.page.get_by_role("button", name="Sign out").click()
        self.page.wait_for_url("**/login")

    def log_set(self, exercise, weight, reps):
        self.page.get_by_label("Exercise").select_option(label=exercise)
        self.fill("Weight (lbs)", str(weight))
        self.fill("Reps", str(reps))
        self.page.get_by_role("button", name="Log set").click()

    def storage(self, key):
        return json.loads(self.page.evaluate(f"localStorage.getItem('{key}')") or "[]")

    def new_member(self, name="Ava Thompson", email="ava@example.com"):
        """Signs up a member with no lifts or membership, and lands on their home page."""
        self.signup(name, email, "password1")
        self.page.wait_for_url("**/dashboard")

    def stat(self, label):
        return self.page.get_by_role("group", name=label, exact=True).locator("dd").inner_text()

    def history_rows(self):
        return self.page.get_by_role("table", name=re.compile("^History")).locator("tbody tr")

    def card(self):
        return self.page.locator("section.membership")


# A fresh install has the 2 demo logins and a demo gym of 6 more members.
DEMO_USERS = 8
DEMO_MEMBERS = 7


def ready(page):
    # The app saves its demo data on first load (password hashing is async).
    page.goto(BASE + "/login")
    page.wait_for_function(f"(JSON.parse(localStorage.getItem('users')||'[]')).length >= {DEMO_USERS}")


# ------------------------------------------------------------------ scenarios
@scenario("E2E-01", "New visitor signs up and lands on the member home", "Sign up",
          "Account created as a member; member home shows the name and \"No membership yet\".")
def _(r):
    r.step("Open /signup; enter Ava Thompson, ava@example.com, password1 twice; click Sign up")
    r.signup("Ava Thompson", "ava@example.com", "password1")
    r.page.wait_for_url("**/dashboard")
    expect(r.page.get_by_text("Signed in as Ava Thompson (member)")).to_be_visible()
    expect(r.page.get_by_text("No membership yet")).to_be_visible()
    users = r.storage("users")
    ava = next(u for u in users if u["email"] == "ava@example.com")
    assert ava["role"] == "member", ava["role"]
    assert "password1" not in json.dumps(ava), "password stored in plain text"
    r.step("Check stored user: role member, password stored only as a hash")
    r.notes.append("Redirected to /dashboard; stored role 'member'; no plain-text password in storage.")


@scenario("E2E-02", "Sign-up rejects bad input and duplicate emails", "Sign up (validation)",
          "Errors shown for blank name, bad email, short password, mismatched passwords and an existing email; no account created.")
def _(r):
    r.step("Submit with blank name, email 'not-an-email', password 'short', confirm 'different'")
    r.signup("", "not-an-email", "short", "different")
    for msg in ["Enter your name", "Enter a valid email", "Password must be at least 8 characters", "Passwords do not match"]:
        expect(r.page.get_by_text(msg)).to_be_visible()
    r.step("Submit a valid form using the demo member's email member@demo.gym")
    r.signup("Copy Cat", "member@demo.gym", "password1")
    expect(r.page.get_by_text("An account with that email already exists")).to_be_visible()
    assert "/signup" in r.page.url
    assert len(r.storage("users")) == DEMO_USERS, "an account was created"
    r.notes.append(f"All 5 messages shown; still on /signup; user count unchanged at {DEMO_USERS} (the demo data).")


@scenario("E2E-03", "Member logs in, sees an active membership, and logs out", "Log in / log out",
          "Member home shows Monthly, Active; after sign out, /dashboard redirects to /login.")
def _(r):
    r.step("Log in as member@demo.gym / demo123")
    r.login("member@demo.gym", "demo123")
    r.page.wait_for_url("**/dashboard")
    expect(r.card()).to_contain_text("Monthly")
    expect(r.card()).to_contain_text("Status: Active")
    r.step("Click Sign out, then open /dashboard directly")
    r.signout()
    r.page.goto(BASE + "/dashboard")
    r.page.wait_for_url("**/login")
    r.notes.append("Membership card showed Monthly, Active; /dashboard after sign-out went to /login.")


@scenario("E2E-04", "Wrong password is refused", "Log in (failure)",
          "\"Wrong email or password\" shown; user stays on /login with no session.")
def _(r):
    r.step("Log in as member@demo.gym with password wrongpass")
    r.login("member@demo.gym", "wrongpass")
    expect(r.page.get_by_text("Wrong email or password")).to_be_visible()
    assert r.page.url.endswith("/login")
    r.step("Open /dashboard directly")
    r.page.goto(BASE + "/dashboard")
    r.page.wait_for_url("**/login")
    r.notes.append("Error shown; no session created (/dashboard redirected to /login).")


@scenario("E2E-05", "Pages are protected by role", "Role-based access",
          "Signed-out users go to /login; a member opening /admin goes to /dashboard; staff opening /dashboard go to /admin; unknown paths go to /login.")
def _(r):
    r.step("Signed out: open /admin and /no-such-page")
    r.page.goto(BASE + "/admin"); r.page.wait_for_url("**/login")
    r.page.goto(BASE + "/no-such-page"); r.page.wait_for_url("**/login")
    r.step("As member: open /admin")
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.page.goto(BASE + "/admin"); r.page.wait_for_url("**/dashboard")
    expect(r.page.get_by_text("Search members")).to_have_count(0)
    r.signout()
    r.step("As staff: open /dashboard and /login")
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    r.page.goto(BASE + "/dashboard"); r.page.wait_for_url("**/admin")
    r.page.goto(BASE + "/login"); r.page.wait_for_url("**/admin")
    r.notes.append("All five redirects went where expected; member never saw staff tools.")


@scenario("E2E-06", "Staff search members by name or email", "Search members",
          "Typing narrows the table by name or email; no match shows \"No members found\".")
def _(r):
    r.step("Sign up Ava Thompson and Liam Carter, then log in as staff")
    r.signup("Ava Thompson", "ava@example.com", "password1"); r.page.wait_for_url("**/dashboard"); r.signout()
    r.signup("Liam Carter", "liam@example.com", "password1"); r.page.wait_for_url("**/dashboard"); r.signout()
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    rows = r.page.get_by_role("table", name="Member list").locator("tbody tr")
    expect(rows).to_have_count(DEMO_MEMBERS + 2)
    r.step("Search 'liam', then 'example.com', then 'zzz'")
    r.fill("Search members", "liam"); expect(rows).to_have_count(1); expect(rows).to_contain_text("Liam Carter")
    r.fill("Search members", "example.com"); expect(rows).to_have_count(2)
    r.fill("Search members", "zzz"); expect(r.page.get_by_text("No members found")).to_be_visible()
    r.notes.append(f"{DEMO_MEMBERS + 2} members listed (the demo gym, Ava, Liam); 'liam' gave 1 row, 'example.com' 2 rows, 'zzz' no rows.")


@scenario("E2E-07", "Check-in refused, plan assigned, check-in succeeds", "Check-in and plan assignment",
          "First check-in refused (no membership); Semester plan assigned with an end date 120 days out; second check-in accepted; member then sees Semester, Active.")
def _(r):
    r.signup("Ava Thompson", "ava@example.com", "password1"); r.page.wait_for_url("**/dashboard"); r.signout()
    r.step("Log in as staff; search 'ava'; click Check in")
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    r.fill("Search members", "ava")
    r.page.get_by_role("button", name="Check in Ava Thompson").click()
    expect(r.page.get_by_role("status")).to_have_text("Ava Thompson can't check in: No membership on file")
    r.step("Choose Semester and click Assign plan")
    r.page.get_by_label("Plan for Ava Thompson").select_option(label="Semester")
    r.page.get_by_role("button", name="Assign plan to Ava Thompson").click()
    msg = r.page.get_by_role("status").inner_text()
    end = re.search(r"until (\d{4}-\d{2}-\d{2})", msg).group(1)
    today = r.page.evaluate("new Date().toLocaleDateString('en-CA')")
    days = (datetime.fromisoformat(end) - datetime.fromisoformat(today)).days
    assert days == 120, f"end date {days} days out"
    r.step("Click Check in again")
    r.page.get_by_role("button", name="Check in Ava Thompson").click()
    expect(r.page.get_by_role("status")).to_have_text("Ava Thompson checked in (Active)")
    assert len(r.storage("gym.checkIns")) == 1
    r.signout()
    r.step("Log in as Ava and view the membership card")
    r.login("ava@example.com", "password1"); r.page.wait_for_url("**/dashboard")
    expect(r.card()).to_contain_text("Semester")
    expect(r.card()).to_contain_text("Status: Active")
    r.page.screenshot(path=str(OUT / "E2E-07.png"))
    r.notes.append(f"Refused with 'No membership on file'; plan ends {end} (120 days); 1 check-in stored; member sees Semester.")


@scenario("E2E-08", "Member logs lifts and sees history per exercise", "Log a lift set / lift history",
          "Sets are numbered per exercise; history shows only the chosen exercise, newest first.")
def _(r):
    r.step("Sign up a new member, Ava Thompson")
    r.new_member()
    r.step("Log Bench Press 135x8, Back Squat 185x5, Bench Press 145x6")
    r.log_set("Bench Press", 135, 8)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 1: Bench Press, 135 lbs x 8")
    r.log_set("Back Squat", 185, 5)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 1: Back Squat, 185 lbs x 5")
    r.log_set("Bench Press", 145, 6)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 2: Bench Press, 145 lbs x 6. New personal record!")
    r.step("View Bench Press history, then Back Squat, then Deadlift")
    expect(r.history_rows()).to_have_count(2)
    r.page.screenshot(path=str(OUT / "E2E-08.png"), full_page=True)
    r.page.get_by_label("Exercise").select_option(label="Back Squat")
    expect(r.history_rows()).to_have_count(1)
    r.page.get_by_label("Exercise").select_option(label="Deadlift")
    expect(r.page.get_by_text("No sets logged yet")).to_be_visible()
    mine = [s for s in r.storage("gym.workoutSessions") if not s["id"].startswith("demo-")]
    assert len(mine) == 1, f"{len(mine)} sessions"
    r.notes.append("Set numbers 1, 1, 2; Bench history 2 rows, Squat 1, Deadlift none; all sets in 1 workout session.")


@scenario("E2E-09", "Lift input limits are enforced at the edges", "Log a lift set (validation)",
          "0 lbs x 1 rep and 2000 lbs x 100 reps accepted; -1 lbs, 2001 lbs, 0 reps, 101 reps and 2.5 reps rejected with messages; nothing saved for rejected input.")
def _(r):
    r.new_member()
    ok, bad = [(0, 1), (2000, 100)], [(-1, 5), (2001, 5), (100, 0), (100, 101), (100, 2.5)]
    r.step("Log 0x1 and 2000x100")
    for w, n in ok:
        r.log_set("Deadlift", w, n); expect(r.page.get_by_role("status")).to_contain_text("Logged set")
    r.step("Log -1x5, 2001x5, 100x0, 100x101 and 100x2.5")
    for w, n in bad:
        r.log_set("Deadlift", w, n); expect(r.page.get_by_role("alert").first).to_be_visible()
    mine = [s for s in r.storage("gym.liftSets") if not s["id"].startswith("demo-")]
    assert len(mine) == 2, "a rejected set was saved"
    r.notes.append("2 boundary sets accepted; all 5 invalid sets rejected with an error; 2 sets stored.")


@scenario("E2E-10", "Data and session survive a refresh and a new tab", "Persistence",
          "After reload the member is still signed in with the same membership and history; a new tab opens straight to the member home.")
def _(r):
    r.new_member()
    r.log_set("Overhead Press", 95, 5)
    r.step("Reload the page and choose Overhead Press")
    r.page.reload()
    expect(r.page.get_by_text("Signed in as Ava Thompson (member)")).to_be_visible()
    r.page.get_by_label("Exercise").select_option(label="Overhead Press")
    expect(r.history_rows()).to_have_count(1)
    r.step("Open the app in a new tab")
    p2 = r.page.context.new_page()
    p2.goto(BASE + "/"); p2.wait_for_url("**/dashboard")
    p2.close()
    r.notes.append("Still signed in after reload; history row kept; new tab went straight to /dashboard.")


@scenario("E2E-11", "Members never see each other's lifts", "Data isolation",
          "A second member's history is empty for an exercise the first member logged.")
def _(r):
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.log_set("Bench Press", 225, 3); r.signout()
    r.step("Sign up Liam Carter and open Bench Press history")
    r.signup("Liam Carter", "liam@example.com", "password1"); r.page.wait_for_url("**/dashboard")
    r.page.get_by_label("Exercise").select_option(label="Bench Press")
    expect(r.page.get_by_text("No sets logged yet")).to_be_visible()
    r.notes.append("Liam's Bench Press history empty while the demo member's 225x3 set is stored.")


@scenario("E2E-12", "Frozen or expired members are turned away at check-in", "Check-in rules",
          "Check-in refused with the reason (frozen; expired with the date); a member in the grace period is let in.")
def _(r):
    r.step("Prepare three members in storage: frozen, expired 30 days ago, in grace period (ended 2 days ago)")
    r.page.goto(BASE + "/login")
    r.page.evaluate("""() => {
      const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
      const users = JSON.parse(localStorage.getItem('users'));
      const ms = JSON.parse(localStorage.getItem('gym.memberships') || '[]');
      for (const [id, name] of [['f','Frank Frozen'],['e','Erin Expired'],['g','Gina Grace']])
        users.push({ id, email: id + '@example.com', displayName: name, role: 'member', passwordHash: 'x' });
      ms.push({ id: 'mf', userId: 'f', planId: 'monthly', startDate: d(-10), endDate: d(20), state: 'frozen' });
      ms.push({ id: 'me', userId: 'e', planId: 'monthly', startDate: d(-60), endDate: d(-30), state: 'active' });
      ms.push({ id: 'mg', userId: 'g', planId: 'monthly', startDate: d(-32), endDate: d(-2), state: 'active' });
      localStorage.setItem('users', JSON.stringify(users));
      localStorage.setItem('gym.memberships', JSON.stringify(ms));
    }""")
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    r.step("Check in each of the three")
    status = r.page.get_by_role("status")
    r.page.get_by_role("button", name="Check in Frank Frozen").click()
    expect(status).to_have_text("Frank Frozen can't check in: Membership is frozen")
    r.page.get_by_role("button", name="Check in Erin Expired").click()
    expect(status).to_have_text(re.compile(r"Erin Expired can't check in: Membership expired on \d{4}-\d{2}-\d{2}"))
    r.page.get_by_role("button", name="Check in Gina Grace").click()
    expect(status).to_have_text(re.compile("Gina Grace checked in"))
    r.notes.append(f"Frozen refused; expired refused with date; grace-period member let in ('{status.inner_text()}').")


@scenario("E2E-13", "Double-clicking Check in records one visit", "Check-in (repeat)",
          "Clicking Check in twice for the same member on the same day stores one check-in.")
def _(r):
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    r.step("Click Check in twice for Demo Member")
    btn = r.page.get_by_role("button", name="Check in Demo Member")
    btn.click(); btn.click()
    n = len(r.storage("gym.checkIns"))
    r.step("Check the stored check-ins and the message shown")
    r.notes.append(f"{n} check-in{'s' if n != 1 else ''} stored for one visit; message: '{r.page.get_by_role('status').inner_text()}'.")
    assert n == 1, "StaffService.checkIn saves a new check-in on every click"


@scenario("E2E-14", "An evening workout is dated on the right day", "Lift history (time zones)",
          "With the browser in America/New_York at 8:00 pm on Dec 1, a logged set shows the date 2026-12-01.")
def _(r):
    r.page.clock.set_fixed_time(datetime.fromisoformat("2026-12-02T01:00:00+00:00"))  # 8 pm Dec 1 in New York
    r.new_member()
    r.step("Set the clock to 8:00 pm Eastern on Dec 1; sign up a member; log Bench Press 135x5")
    r.log_set("Bench Press", 135, 5)
    shown = r.history_rows().first.locator("td").first.inner_text()
    r.notes.append(f"History shows {shown}.")
    assert shown == "2026-12-01", "LiftService dates sessions by the UTC day"


@scenario("E2E-15", "Member browses the membership plans", "Browse membership plans",
          "Member home lists Monthly (30 days, 5 grace), Semester (120, 7) and Annual (365, 14), with the member's own plan marked.")
def _(r):
    r.step("Log in as member@demo.gym and find Membership plans")
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    table = r.page.get_by_role("table", name="Membership plans")
    expect(table.locator("tbody tr")).to_have_count(3)
    rows = [row.locator("td").all_inner_texts() for row in table.locator("tbody tr").all()]
    assert rows == [["Monthly", "30 days", "5 days", "Your plan"], ["Semester", "120 days", "7 days", ""],
                    ["Annual", "365 days", "14 days", ""]], rows
    expect(r.page.get_by_text("To start, renew or change a plan, ask at the front desk.")).to_be_visible()
    r.notes.append("3 plans shown, shortest first, with Monthly marked 'Your plan'.")


@scenario("E2E-16", "Member sees personal records and training stats", "View stats and personal records",
          "A heavier set is announced as a new record; stats show 1 workout, 2 sets, 1,545 lbs; the record table shows 155 lbs x 3 with a 171 lb estimated max; the demo member's seeded records appear.")
def _(r):
    r.step("Sign up a new member; check the empty record book")
    r.new_member()
    expect(r.page.get_by_text("No personal records yet. Log a set to start.")).to_be_visible()
    r.step("Log Bench Press 135x8, then 155x3")
    r.log_set("Bench Press", 135, 8)
    r.log_set("Bench Press", 155, 3)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 2: Bench Press, 155 lbs x 3. New personal record!")
    stats = [r.stat("Workouts"), r.stat("Sets"), r.stat("Total lifted")]
    assert stats == ["1", "2", "1,545 lbs"], stats
    record = r.page.get_by_role("table", name="Personal records").locator("tbody tr").first.locator("td").all_inner_texts()
    assert record[:3] == ["Bench Press", "155 lbs x 3", "171 lbs"], record
    r.page.screenshot(path=str(OUT / "E2E-16.png"), full_page=True)
    r.signout()
    r.step("Log in as the demo member and read their records")
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    expect(r.page.get_by_role("table", name="Personal records").locator("tbody tr")).to_have_count(5)
    r.notes.append(f"Record announced; stats {stats}; best set {record[1]}, est. max {record[2]}; demo member has 5 records.")


@scenario("E2E-17", "Member edits their profile", "Edit member profile",
          "Name and email saved and shown in the header at once; the new email logs in and the old one no longer does; another member's email is refused.")
def _(r):
    r.new_member()
    r.step("Try another member's email (member@demo.gym)")
    r.fill("Name", "Ava T.", exact=True)
    r.page.get_by_label("Email", exact=True).last.fill("member@demo.gym")
    r.page.get_by_role("button", name="Save profile").click()
    expect(r.page.get_by_role("alert")).to_have_text("An account with that email already exists")
    r.step("Change to Ava T. / ava.t@example.com and save")
    r.page.get_by_label("Email", exact=True).last.fill("ava.t@example.com")
    r.page.get_by_role("button", name="Save profile").click()
    expect(r.page.get_by_text("Profile saved")).to_be_visible()
    expect(r.page.get_by_text("Signed in as Ava T. (member)")).to_be_visible()
    r.signout()
    r.step("Log in with the old email, then the new one")
    r.login("ava@example.com", "password1")
    expect(r.page.get_by_text("Wrong email or password")).to_be_visible()
    r.login("ava.t@example.com", "password1"); r.page.wait_for_url("**/dashboard")
    r.notes.append("Duplicate refused; header updated immediately; old email refused; new email logged in.")


@scenario("E2E-18", "Staff dashboard shows today at the gym", "View the staff dashboard",
          "Dashboard shows 7 members, 4 who can train, 0 check-ins and Priya Shah's plan ending in 3 days; checking Jordan in makes 1 check-in; assigning Sofia a plan makes 5 who can train.")
def _(r):
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    r.step("Read the headline numbers and the ending-soon list")
    first = [r.stat(x) for x in ["Members", "Can train today", "Checked in today", "Ending within 7 days"]]
    assert first == ["7", "4", "0", "1"], first
    expect(r.page.get_by_text(re.compile(r"Priya Shah: Semester ends \d{4}-\d{2}-\d{2} \(in 3 days\)"))).to_be_visible()
    r.step("Check in Jordan Reyes; assign Sofia Martinez the Monthly plan")
    r.page.get_by_role("button", name="Check in Jordan Reyes").click()
    expect(r.page.get_by_role("group", name="Checked in today", exact=True).locator("dd")).to_have_text("1")
    r.page.get_by_role("button", name="Assign plan to Sofia Martinez").click()
    expect(r.page.get_by_role("group", name="Can train today", exact=True).locator("dd")).to_have_text("5")
    r.page.screenshot(path=str(OUT / "E2E-18.png"), full_page=True)
    r.notes.append(f"Started at {first}; 1 check-in after Jordan; 5 can train after Sofia's plan.")


@scenario("E2E-19", "Pages fit a phone screen", "Usability (390 px wide)",
          "Login, member home and staff home all fit a 390-pixel-wide screen with no sideways scrolling.")
def _(r):
    r.page.set_viewport_size({"width": 390, "height": 844})
    fits = lambda: r.page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    widths = {}
    r.step("Open the login page at 390 px wide")
    r.page.goto(BASE + "/login")
    expect(r.page.get_by_role("heading", name="Log in")).to_be_visible(); widths["login"] = fits()
    r.step("Log in as the member, then as staff")
    r.login("member@demo.gym", "demo123")
    expect(r.page.get_by_role("heading", name="Member home")).to_be_visible(); widths["member home"] = fits()
    r.signout()
    r.login("staff@demo.gym", "demo123")
    expect(r.page.get_by_role("heading", name="Staff home")).to_be_visible(); widths["staff home"] = fits()
    r.page.screenshot(path=str(OUT / "E2E-19.png"), full_page=True)
    r.notes.append("Fits: " + ", ".join(f"{k} {'yes' if v else 'no'}" for k, v in widths.items()) + ".")
    assert all(widths.values()), "a page scrolls sideways"


@scenario("E2E-20", "Member sees a progress chart for each lift", "View lift progress",
          "Bench Press chart has one point per workout day (135, 145, 150 lbs); logging 155 lbs adds a point and moves the latest label to 155 lbs; an exercise done on only one day shows a hint instead.")
def _(r):
    r.step("Log in as member@demo.gym and pick Bench Press")
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.page.get_by_label("Exercise").select_option(label="Bench Press")
    chart = r.page.get_by_role("img", name=re.compile("^Heaviest Bench Press set each day"))
    expect(chart).to_have_attribute("aria-label", re.compile(r": 135 lbs on .*, 150 lbs on .*, over 3 workouts"))
    expect(chart.locator("circle.point")).to_have_count(3)
    r.step("Log Bench Press 155 lbs x 3")
    r.log_set("Bench Press", 155, 3)
    expect(chart.locator("circle.point")).to_have_count(4)
    expect(chart.locator("text.value")).to_have_text("155 lbs")
    r.page.locator("figure.chart").screenshot(path=str(OUT / "E2E-20.png"))
    r.step("Pick Barbell Row (logged on one day only)")
    r.page.get_by_label("Exercise").select_option(label="Barbell Row")
    expect(r.page.get_by_text("Log Barbell Row on two different days to see a progress chart.")).to_be_visible()
    r.notes.append("3 points (135 to 150 lbs), then 4 with the latest label 155 lbs; Barbell Row shows the two-day hint.")


@scenario("E2E-21", "Dark mode follows the device and remembers a choice", "Usability (dark mode)",
          "A device set to dark starts dark; the Dark mode button switches to light and back; the choice survives a reload and logging in.")
def _(r):
    bg = lambda: r.page.evaluate("getComputedStyle(document.body).backgroundColor")
    r.step("Open the app on a device set to dark mode")
    r.page.emulate_media(color_scheme="dark")
    r.page.goto(BASE + "/login")
    expect(r.page.locator("html")).to_have_attribute("data-theme", "dark")
    dark_bg = bg()
    r.step("Click Dark mode to turn it off, then reload")
    toggle = r.page.get_by_role("button", name="Dark mode")
    expect(toggle).to_have_attribute("aria-pressed", "true")
    toggle.click()
    expect(r.page.locator("html")).to_have_attribute("data-theme", "light")
    light_bg = bg()
    r.page.reload()
    expect(r.page.locator("html")).to_have_attribute("data-theme", "light")
    r.step("Turn dark mode back on and log in as staff")
    r.page.get_by_role("button", name="Dark mode").click()
    r.login("staff@demo.gym", "demo123"); r.page.wait_for_url("**/admin")
    expect(r.page.locator("html")).to_have_attribute("data-theme", "dark")
    expect(r.page.get_by_role("button", name="Dark mode")).to_have_attribute("aria-pressed", "true")
    r.page.screenshot(path=str(OUT / "E2E-21.png"), full_page=True)
    assert dark_bg != light_bg, "the page looks the same in both themes"
    r.notes.append(f"Started dark (background {dark_bg}); light after the toggle ({light_bg}) and after a reload; dark again after logging in.")

# ------------------------------------------------------------------ runner
with sync_playwright() as p:
    browser = p.chromium.launch()
    browser_version = browser.version
    for sid, title, workflow, expected, fn in SCENARIOS:
        ctx = browser.new_context(viewport={"width": 1280, "height": 800}, timezone_id="America/New_York")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        r = Run(page)
        t0 = time.time()
        try:
            ready(page)
            fn(r)
            status, actual = "Pass", " ".join(r.notes)
        except AssertionError as e:
            status, actual = "Fail", " ".join(r.notes) + (" " if r.notes else "") + str(e)
            page.screenshot(path=str(OUT / f"{sid}-fail.png"))
        except Exception as e:
            status, actual = "Fail", f"{type(e).__name__}: {str(e).splitlines()[0]}"
            page.screenshot(path=str(OUT / f"{sid}-fail.png"))
        if errors:
            status, actual = "Fail", actual + " Console errors: " + "; ".join(errors)
        results.append(dict(id=sid, title=title, workflow=workflow, steps=r.steps, expected=expected,
                            actual=actual.strip(), status=status, seconds=round(time.time() - t0, 1)))
        print(f"{sid} {status:4} {title} :: {actual.strip()[:150]}")
        ctx.close()
    browser.close()

meta = dict(run_at=datetime.now().astimezone().isoformat(timespec="seconds"), base=BASE, browser=f"Chromium {browser_version}")
(OUT / "results.json").write_text(json.dumps(dict(meta=meta, results=results), indent=2))
print(f"{sum(r['status'] == 'Pass' for r in results)} of {len(results)} passed")
