/**
 * Reminder Controller
 * HTTP request handlers for authenticated, owner-scoped reminder endpoints.
 */

const reminderService = require('../services/reminder-service');
const feasibilityService = require('../services/feasibility-service');
const { asyncHandler } = require('../middleware');
const { ApiResponse, DEFAULT_DAILY_CAPACITY_MINUTES } = require('@nudge/shared');

/**
 * POST /api/reminders
 */
const createReminder = asyncHandler(async (req, res) => {
  const reminder = await reminderService.createReminder(req.user._id, req.validated.body);
  const { response, statusCode } = ApiResponse.success(reminder, 'Reminder created', {}, 201);
  res.status(statusCode).json(response);
});

/**
 * GET /api/reminders
 */
const listReminders = asyncHandler(async (req, res) => {
  const { page, limit, sortBy, sortOrder, ...filters } = req.validated.query;
  const result = await reminderService.listReminders(req.user._id, {
    ...filters,
    page,
    limit,
    sortBy,
    sortOrder
  });
  const { response, statusCode } = ApiResponse.success(result.data, 'Reminders retrieved', result.meta);
  res.status(statusCode).json(response);
});

/**
 * GET /api/reminders/:id
 */
const getReminder = asyncHandler(async (req, res) => {
  const reminder = await reminderService.getReminderById(req.user._id, req.validated.params.id);
  const { response, statusCode } = ApiResponse.success(reminder, 'Reminder retrieved');
  res.status(statusCode).json(response);
});

/**
 * PATCH /api/reminders/:id
 */
const updateReminder = asyncHandler(async (req, res) => {
  const { reminder, meta } = await reminderService.updateReminder(
    req.user._id,
    req.validated.params.id,
    req.validated.body
  );
  const { response, statusCode } = ApiResponse.success(
    reminder,
    'Reminder updated',
    { schedulerNotification: meta }
  );
  res.status(statusCode).json(response);
});

/**
 * PATCH /api/reminders/:id/complete
 */
const completeReminder = asyncHandler(async (req, res) => {
  const reminder = await reminderService.completeReminder(req.user._id, req.validated.params.id);
  const { response, statusCode } = ApiResponse.success(reminder, 'Reminder marked as completed');
  res.status(statusCode).json(response);
});

/**
 * DELETE /api/reminders/:id
 */
const deleteReminder = asyncHandler(async (req, res) => {
  await reminderService.deleteReminder(req.user._id, req.validated.params.id);
  const { response, statusCode } = ApiResponse.success(null, 'Reminder deleted');
  res.status(statusCode).json(response);
});

/**
 * GET /api/reminders/stats
 */
const getReminderStats = asyncHandler(async (req, res) => {
  const stats = await reminderService.getReminderStats(req.user._id);
  const { response, statusCode } = ApiResponse.success(stats, 'Statistics retrieved');
  res.status(statusCode).json(response);
});

/**
 * GET /api/reminders/feasibility
 */
const getFeasibility = asyncHandler(async (req, res) => {
  const rawCapacity = Number(req.query.dailyCapacityMinutes);
  const dailyCapacityMinutes = Number.isInteger(rawCapacity) && rawCapacity >= 60 && rawCapacity <= 1440
    ? rawCapacity
    : DEFAULT_DAILY_CAPACITY_MINUTES;

  const feasibility = await feasibilityService.evaluateDeadlineFeasibility(
    req.user._id,
    dailyCapacityMinutes
  );
  const { response, statusCode } = ApiResponse.success(feasibility, 'Deadline feasibility evaluated');
  res.status(statusCode).json(response);
});

module.exports = {
  createReminder,
  listReminders,
  getReminder,
  updateReminder,
  completeReminder,
  deleteReminder,
  getReminderStats,
  getFeasibility
};