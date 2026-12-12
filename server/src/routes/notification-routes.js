/**
 * Notification Routes
 * Authenticated, owner-scoped RESTful API routes for notification log operations.
 */

const express = require('express');
const router = express.Router();
const { z } = require('zod');
const { NotificationLog, Reminder } = require('../models');
const {
  requireAuth,
  validate,
  listNotificationsQuerySchema,
  objectIdSchema,
  asyncHandler
} = require('../middleware');
const { ApiResponse, NOTIFICATION_STATUS } = require('@nudge/shared');

const reminderIdParamSchema = z.object({
  params: z.object({
    reminderId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid reminder ID format')
  })
});

router.use(requireAuth);

/**
 * Helper to fetch all reminder ObjectIds belonging to the authenticated user
 */
async function getUserReminderIds(userId) {
  const reminders = await Reminder.find({ userId }).select('_id').lean();
  return reminders.map(r => r._id);
}

/**
 * @route GET /api/notifications
 */
router.get(
  '/',
  validate(listNotificationsQuerySchema),
  asyncHandler(async (req, res) => {
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      status,
      reminderId
    } = req.validated.query;

    const userReminderIds = await getUserReminderIds(req.user._id);

    const filter = {
      $or: [
        { userId: req.user._id },
        { reminderId: { $in: userReminderIds } }
      ]
    };

    if (status) filter.status = status;
    if (reminderId) {
      const ownsReminder = userReminderIds.some(id => id.toString() === reminderId);
      if (!ownsReminder) {
        const { response, statusCode } = ApiResponse.success(
          [],
          'Notifications retrieved',
          { page, limit, total: 0, totalPages: 0 }
        );
        return res.status(statusCode).json(response);
      }
      filter.reminderId = reminderId;
    }

    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      NotificationLog.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('reminderId', 'title category dueDate'),
      NotificationLog.countDocuments(filter)
    ]);

    const { response, statusCode } = ApiResponse.success(
      notifications,
      'Notifications retrieved',
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
    res.status(statusCode).json(response);
  })
);

/**
 * @route GET /api/notifications/reminder/:reminderId
 */
router.get(
  '/reminder/:reminderId',
  validate(reminderIdParamSchema),
  asyncHandler(async (req, res) => {
    const reminder = await Reminder.findOne({
      _id: req.validated.params.reminderId,
      userId: req.user._id
    });

    if (!reminder) {
      const { response, statusCode } = ApiResponse.notFound('Reminder');
      return res.status(statusCode).json(response);
    }

    const notifications = await NotificationLog.find({ reminderId: reminder._id })
      .sort({ scheduledAt: 1 })
      .populate('reminderId', 'title category dueDate');

    const { response, statusCode } = ApiResponse.success(notifications, 'Notifications retrieved');
    res.status(statusCode).json(response);
  })
);

/**
 * @route GET /api/notifications/:id
 */
router.get(
  '/:id',
  validate(objectIdSchema),
  asyncHandler(async (req, res) => {
    const userReminderIds = await getUserReminderIds(req.user._id);

    const notification = await NotificationLog.findOne({
      _id: req.validated.params.id,
      $or: [
        { userId: req.user._id },
        { reminderId: { $in: userReminderIds } }
      ]
    }).populate('reminderId', 'title category dueDate priority status');

    if (!notification) {
      const { response, statusCode } = ApiResponse.notFound('Notification');
      return res.status(statusCode).json(response);
    }

    const { response, statusCode } = ApiResponse.success(notification, 'Notification retrieved');
    res.status(statusCode).json(response);
  })
);

/**
 * @route POST /api/notifications/:id/retry
 */
router.post(
  '/:id/retry',
  validate(objectIdSchema),
  asyncHandler(async (req, res) => {
    const userReminderIds = await getUserReminderIds(req.user._id);

    const notification = await NotificationLog.findOne({
      _id: req.validated.params.id,
      $or: [
        { userId: req.user._id },
        { reminderId: { $in: userReminderIds } }
      ]
    });

    if (!notification) {
      const { response, statusCode } = ApiResponse.notFound('Notification');
      return res.status(statusCode).json(response);
    }

    if (notification.status !== NOTIFICATION_STATUS.FAILED) {
      const { response, statusCode } = ApiResponse.error(
        'Only failed notifications can be retried',
        null,
        400
      );
      return res.status(statusCode).json(response);
    }

    notification.status = NOTIFICATION_STATUS.PENDING;
    notification.nextRetryAt = null;
    await notification.save();

    const { response, statusCode } = ApiResponse.success(notification, 'Notification queued for retry');
    res.status(statusCode).json(response);
  })
);

module.exports = router;