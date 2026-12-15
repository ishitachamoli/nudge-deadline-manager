/**
 * Middleware Index
 * Exports all middleware for the server.
 */

const {
  validate,
  registerSchema,
  loginSchema,
  createReminderSchema,
  updateReminderSchema,
  objectIdSchema,
  listRemindersQuerySchema,
  listNotificationsQuerySchema
} = require('./validate');
const {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  AppError,
  NotFoundError,
  ValidationError,
  ConflictError
} = require('./errorHandler');
const { requireAuth, verifyCsrfOrigin } = require('./auth');

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  createReminderSchema,
  updateReminderSchema,
  objectIdSchema,
  listRemindersQuerySchema,
  listNotificationsQuerySchema,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  AppError,
  NotFoundError,
  ValidationError,
  ConflictError,
  requireAuth,
  verifyCsrfOrigin
};