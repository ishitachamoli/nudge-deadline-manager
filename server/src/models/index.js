/**
 * Models Index
 * Exports all Mongoose models for the server.
 */

const User = require('./User');
const Reminder = require('./Reminder');
const NotificationLog = require('./NotificationLog');

module.exports = {
  User,
  Reminder,
  NotificationLog
};