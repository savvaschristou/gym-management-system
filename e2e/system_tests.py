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


def ready(page):
    # The app saves the demo accounts on first load (password hashing is async).
    page.goto(BASE + "/login")
    page.wait_for_function("(JSON.parse(localStorage.getItem('users')||'[]')).length >= 2")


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
    assert len(r.storage("users")) == 2, "an account was created"
    r.notes.append("All 5 messages shown; still on /signup; user count unchanged at 2 (the demo accounts).")


@scenario("E2E-03", "Member logs in, sees an active membership, and logs out", "Log in / log out",
          "Member home shows Monthly, Active; after sign out, /dashboard redirects to /login.")
def _(r):
    r.step("Log in as member@demo.gym / demo123")
    r.login("member@demo.gym", "demo123")
    r.page.wait_for_url("**/dashboard")
    expect(r.page.get_by_text("Monthly")).to_be_visible()
    expect(r.page.get_by_text(re.compile("Active"))).to_be_visible()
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
    rows = r.page.locator("tbody tr")
    expect(rows).to_have_count(3)
    r.step("Search 'liam', then 'example.com', then 'zzz'")
    r.fill("Search members", "liam"); expect(rows).to_have_count(1); expect(rows).to_contain_text("Liam Carter")
    r.fill("Search members", "example.com"); expect(rows).to_have_count(2)
    r.fill("Search members", "zzz"); expect(r.page.get_by_text("No members found")).to_be_visible()
    r.notes.append("3 members listed (demo member, Ava, Liam); 'liam' gave 1 row, 'example.com' 2 rows, 'zzz' no rows.")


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
    expect(r.page.get_by_text("Semester")).to_be_visible()
    r.page.screenshot(path=str(OUT / "E2E-07.png"))
    r.notes.append(f"Refused with 'No membership on file'; plan ends {end} (120 days); 1 check-in stored; member sees Semester.")


@scenario("E2E-08", "Member logs lifts and sees history per exercise", "Log a lift set / lift history",
          "Sets are numbered per exercise; history shows only the chosen exercise, newest first.")
def _(r):
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.step("Log Bench Press 135x8, Back Squat 185x5, Bench Press 145x6")
    r.log_set("Bench Press", 135, 8)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 1: Bench Press, 135 lbs x 8")
    r.log_set("Back Squat", 185, 5)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 1: Back Squat, 185 lbs x 5")
    r.log_set("Bench Press", 145, 6)
    expect(r.page.get_by_role("status")).to_have_text("Logged set 2: Bench Press, 145 lbs x 6")
    r.step("View Bench Press history, then Back Squat, then Deadlift")
    expect(r.page.locator("tbody tr")).to_have_count(2)
    r.page.screenshot(path=str(OUT / "E2E-08.png"))
    r.page.get_by_label("Exercise").select_option(label="Back Squat")
    expect(r.page.locator("tbody tr")).to_have_count(1)
    r.page.get_by_label("Exercise").select_option(label="Deadlift")
    expect(r.page.get_by_text("No sets logged yet")).to_be_visible()
    assert len(r.storage("gym.workoutSessions")) == 1
    r.notes.append("Set numbers 1, 1, 2; Bench history 2 rows, Squat 1, Deadlift none; all sets in 1 workout session.")


@scenario("E2E-09", "Lift input limits are enforced at the edges", "Log a lift set (validation)",
          "0 lbs x 1 rep and 2000 lbs x 100 reps accepted; -1 lbs, 2001 lbs, 0 reps, 101 reps and 2.5 reps rejected with messages; nothing saved for rejected input.")
def _(r):
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    ok, bad = [(0, 1), (2000, 100)], [(-1, 5), (2001, 5), (100, 0), (100, 101), (100, 2.5)]
    r.step("Log 0x1 and 2000x100")
    for w, n in ok:
        r.log_set("Deadlift", w, n); expect(r.page.get_by_role("status")).to_contain_text("Logged set")
    r.step("Log -1x5, 2001x5, 100x0, 100x101 and 100x2.5")
    for w, n in bad:
        r.log_set("Deadlift", w, n); expect(r.page.get_by_role("alert").first).to_be_visible()
    assert len(r.storage("gym.liftSets")) == 2, "a rejected set was saved"
    r.notes.append("2 boundary sets accepted; all 5 invalid sets rejected with an error; 2 sets stored.")


@scenario("E2E-10", "Data and session survive a refresh and a new tab", "Persistence",
          "After reload the member is still signed in with the same membership and history; a new tab opens straight to the member home.")
def _(r):
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.log_set("Overhead Press", 95, 5)
    r.step("Reload the page and choose Overhead Press")
    r.page.reload()
    expect(r.page.get_by_text("Signed in as Demo Member (member)")).to_be_visible()
    r.page.get_by_label("Exercise").select_option(label="Overhead Press")
    expect(r.page.locator("tbody tr")).to_have_count(1)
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
    r.login("member@demo.gym", "demo123"); r.page.wait_for_url("**/dashboard")
    r.step("Set the clock to 8:00 pm Eastern on Dec 1; log Bench Press 135x5")
    r.log_set("Bench Press", 135, 5)
    shown = r.page.locator("tbody tr").first.locator("td").first.inner_text()
    r.notes.append(f"History shows {shown}.")
    assert shown == "2026-12-01", "LiftService dates sessions by the UTC day"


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
