/**
 * Reminder Routes
 * Authenticated, owner-scoped RESTful API routes for reminder operations.
 */

const express = require('express');
const router = express.Router();
const reminderController = require('../controllers/reminder-controller');
const {
  requireAuth,
  validate,
  createReminderSchema,
  updateReminderSchema,
  objectIdSchema,
  listRemindersQuerySchema
} = require('../middleware');

// All reminder endpoints require an authenticated user
router.use(requireAuth);

router.post(
  '/',
  validate(createReminderSchema),
  reminderController.createReminder
);

router.get(
  '/',
  validate(listRemindersQuerySchema),
  reminderController.listReminders
);

// Static routes must be registered before /:id
router.get(
  '/stats',
  reminderController.getReminderStats
);

router.get(
  '/feasibility',
  reminderController.getFeasibility
);

router.get(
  '/:id',
  validate(objectIdSchema),
  reminderController.getReminder
);

router.patch(
  '/:id',
  validate(objectIdSchema),
  validate(updateReminderSchema),
  reminderController.updateReminder
);

router.patch(
  '/:id/complete',
  validate(objectIdSchema),
  reminderController.completeReminder
);

router.delete(
  '/:id',
  validate(objectIdSchema),
  reminderController.deleteReminder
);

module.exports = router;