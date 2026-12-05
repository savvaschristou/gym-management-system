// Runs once before the test workers start, so every test file sees the gym's time zone
// (Jest gives each file its own copy of process.env, so setting TZ inside a test has no effect).
module.exports = () => {
  process.env.TZ = 'America/New_York';
};
