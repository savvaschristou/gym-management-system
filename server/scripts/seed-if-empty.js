'use strict';

/**
 * Adds the demo data, but only to an empty database, so restarting the
 * container never duplicates rows. Set SEED_DEMO_DATA=false to skip it,
 * as you would in production.
 */
const { execSync } = require('child_process');
const { sequelize, User } = require('../models');

async function main() {
  if (process.env.SEED_DEMO_DATA === 'false') {
    console.log('Skipping demo data (SEED_DEMO_DATA=false)');
    return;
  }
  const users = await User.count();
  if (users > 0) {
    console.log(`Database already has ${users} users; not adding demo data`);
    return;
  }
  execSync('npx sequelize-cli db:seed:all', { stdio: 'inherit' });
  console.log('Demo data added');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
