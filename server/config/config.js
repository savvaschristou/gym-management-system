'use strict';

// Database connection settings, used by both the models and sequelize-cli.
// SQLite keeps the whole database in one file (server/gym.sqlite), so nobody
// has to install or run a database server. DB_STORAGE moves the file
// (the Docker container keeps it in /data/gym.sqlite).
const path = require('path');

module.exports = {
  development: {
    dialect: 'sqlite',
    storage: process.env.DB_STORAGE || path.resolve(__dirname, '..', 'gym.sqlite'),
    logging: false,
  },
};
