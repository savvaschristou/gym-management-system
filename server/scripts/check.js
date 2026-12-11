'use strict';

/**
 * Proves the database works through the ORM: counts every table, follows the
 * relationships, and confirms foreign keys and validations reject bad data.
 * Run after `npm run db:reset` with `npm run db:check`. Exits with an error
 * code if anything is wrong, so CI fails loudly.
 */
const { sequelize, User, MembershipPlan, Membership, CheckIn, Exercise, WorkoutSession, LiftSet } = require('../models');

const MINIMUM_ROWS = 20; // every table except the small plans lookup table
const MODELS = new Map([
  ['users', User],
  ['membership_plans', MembershipPlan],
  ['memberships', Membership],
  ['check_ins', CheckIn],
  ['exercises', Exercise],
  ['workout_sessions', WorkoutSession],
  ['lift_sets', LiftSet],
]);

const failures = [];
const fail = (msg) => {
  console.log(`FAIL  ${msg}`);
  failures.push(msg);
};

async function countRows() {
  console.log('Rows per table');
  for (const [table, model] of MODELS) {
    const n = await model.count();
    console.log(`  ${table.padEnd(18)} ${n}`);
    if (table !== 'membership_plans' && n < MINIMUM_ROWS) fail(`${table} has fewer than ${MINIMUM_ROWS} rows`);
  }
}

async function followRelationships() {
  console.log('\nFollowing relationships through the ORM');
  const demo = await User.findOne({ where: { email: 'member@demo.gym' }, include: { model: Membership, include: MembershipPlan } });
  const m = demo.Memberships[0];
  console.log(`  ${demo.displayName}: ${m.MembershipPlan.name} membership, ${m.state}, ${m.startDate} to ${m.endDate}`);

  const session = await WorkoutSession.findOne({
    include: [User, { model: LiftSet, as: 'sets', include: Exercise }],
    order: [['startedAt', 'DESC']],
  });
  const first = session.sets[0];
  console.log(`  Latest session: ${session.User.displayName}, ${session.sets.length} sets, e.g. ${first.Exercise.name} ${first.weightLbs} lbs x ${first.reps}`);

  const visit = await CheckIn.findOne({ include: [{ model: User, as: 'member' }, { model: User, as: 'staff' }] });
  console.log(`  A check-in: ${visit.member.displayName} let in by ${visit.staff.displayName}`);
  return demo;
}

async function expectRejected(label, fn) {
  try {
    await fn();
    fail(`${label} was accepted`);
  } catch (e) {
    console.log(`  rejected: ${label}`);
  }
}

async function rejectBadData(demo) {
  console.log('\nRejecting bad data');
  await expectRejected('a role that is not member or staff (ORM validation)', () =>
    User.create({ email: 'x@example.com', displayName: 'X', passwordHash: 'h', role: 'admin' })
  );
  await expectRejected('a membership ending before it starts (ORM validation)', () =>
    Membership.create({ userId: demo.userId, planId: 1, startDate: '2026-12-01', endDate: '2026-11-01' })
  );
  await expectRejected('a membership for a user that does not exist (foreign key)', () =>
    sequelize.query(`INSERT INTO memberships (user_id, plan_id, start_date, end_date) VALUES (9999, 1, '2026-11-01', '2026-12-01')`)
  );
  await expectRejected('a lift set with 0 reps (CHECK constraint)', () =>
    sequelize.query(`INSERT INTO lift_sets (session_id, exercise_id, set_number, weight_lbs, reps) VALUES (1, 1, 99, 100, 0)`)
  );

  const [problems] = await sequelize.query('PRAGMA foreign_key_check');
  if (problems.length) fail(`${problems.length} rows break a foreign key`);
  else console.log('  foreign_key_check: every row points at a real parent');
}

async function main() {
  await countRows();
  const demo = await followRelationships();
  await rejectBadData(demo);
  await sequelize.close();
  console.log(failures.length ? '\nCHECK FAILED' : '\nAll checks passed');
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
