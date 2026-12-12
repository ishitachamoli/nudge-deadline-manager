/**
 * Reminder Service
 * Owner-scoped business logic for reminder operations and analytics.
 */

const { Reminder, NotificationLog } = require('../models');
const {
  REMINDER_STATUS,
  NOTIFICATION_STATUS,
  DEFAULT_REMIND_BEFORE_MINUTES
} = require('@nudge/shared');
const { AppError, NotFoundError } = require('../middleware');

async function createReminder(userId, data) {
  const reminder = await Reminder.create({
    userId,
    title: data.title,
    description: data.description || '',
    category: data.category,
    dueDate: new Date(data.dueDate),
    timezone: data.timezone,
    priority: data.priority,
    status: REMINDER_STATUS.PENDING,
    estimatedMinutes: data.estimatedMinutes ?? null,
    remindBeforeMinutes: data.remindBeforeMinutes ?? [...DEFAULT_REMIND_BEFORE_MINUTES]
  });

  return reminder;
}

async function getReminderById(userId, id) {
  const reminder = await Reminder.findOne({ _id: id, userId });
  if (!reminder) {
    throw new NotFoundError('Reminder');
  }
  return reminder;
}

async function listReminders(userId, options = {}) {
  const {
    status,
    category,
    priority,
    page = 1,
    limit = 20,
    sortBy = 'dueDate',
    sortOrder = 'asc'
  } = options;

  const filter = { userId };
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (priority) filter.priority = priority;

  const isPrioritySort = sortBy === 'priority';
  const sortField = isPrioritySort ? 'dueDate' : sortBy;
  const sort = { [sortField]: sortOrder === 'asc' ? 1 : -1 };
  const skip = (page - 1) * limit;
  const fetchLimit = isPrioritySort ? Math.min(limit * 5, 100) : limit;

  const [reminders, total] = await Promise.all([
    Reminder.find(filter).sort(sort).skip(skip).limit(fetchLimit),
    Reminder.countDocuments(filter)
  ]);

  let data = reminders;
  if (isPrioritySort) {
    const priorityRank = { high: 3, medium: 2, low: 1 };
    data = reminders.sort((a, b) => {
      const rankA = priorityRank[a.priority] || 0;
      const rankB = priorityRank[b.priority] || 0;
      return sortOrder === 'asc' ? rankA - rankB : rankB - rankA;
    });
    data = data.slice(0, limit);
  }

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

async function updateReminder(userId, id, data) {
  const reminder = await getReminderById(userId, id);

  const originalDueDate = reminder.dueDate.getTime();
  const originalStatus = reminder.status;
  const wasPending = originalStatus === REMINDER_STATUS.PENDING;

  const dueDateChanged = data.dueDate
    ? new Date(data.dueDate).getTime() !== originalDueDate
    : false;

  const blockedKeys = new Set(['_id', 'id', 'userId', 'createdAt', 'updatedAt']);

  Object.keys(data).forEach(key => {
    if (blockedKeys.has(key)) return;
    if (key === 'dueDate') {
      reminder.dueDate = new Date(data.dueDate);
    } else {
      reminder[key] = data[key];
    }
  });

  if (dueDateChanged && reminder.status !== REMINDER_STATUS.PENDING) {
    reminder.status = REMINDER_STATUS.PENDING;
    reminder.completedAt = null;
  } else if (data.status === REMINDER_STATUS.COMPLETED && !reminder.completedAt) {
    reminder.completedAt = new Date();
  } else if (data.status && data.status !== REMINDER_STATUS.COMPLETED) {
    reminder.completedAt = null;
  }

  await reminder.save();

  let cancelledNotifications = 0;
  if (dueDateChanged || reminder.status === REMINDER_STATUS.COMPLETED || reminder.status === REMINDER_STATUS.CANCELLED) {
    const cancelResult = await NotificationLog.updateMany(
      {
        reminderId: reminder._id,
        status: { $in: [NOTIFICATION_STATUS.PENDING, NOTIFICATION_STATUS.FAILED] }
      },
      {
        $set: {
          status: NOTIFICATION_STATUS.CANCELLED,
          nextRetryAt: null
        }
      }
    );
    cancelledNotifications = cancelResult.modifiedCount || 0;
  }

  return {
    reminder,
    meta: {
      dueDateChanged,
      wasPending,
      statusChanged: reminder.status !== originalStatus,
      originalStatus,
      originalDueDate,
      cancelledNotifications
    }
  };
}

async function completeReminder(userId, id) {
  const reminder = await getReminderById(userId, id);

  if (reminder.status === REMINDER_STATUS.COMPLETED) {
    return reminder;
  }

  if (reminder.status === REMINDER_STATUS.CANCELLED) {
    throw new AppError('Cannot complete a cancelled reminder', 400);
  }

  await reminder.markCompleted();

  await NotificationLog.updateMany(
    {
      reminderId: reminder._id,
      status: { $in: [NOTIFICATION_STATUS.PENDING, NOTIFICATION_STATUS.FAILED] }
    },
    {
      $set: {
        status: NOTIFICATION_STATUS.CANCELLED,
        nextRetryAt: null
      }
    }
  );

  return reminder;
}

async function deleteReminder(userId, id) {
  const reminder = await getReminderById(userId, id);

  await NotificationLog.updateMany(
    {
      reminderId: reminder._id,
      status: { $in: [NOTIFICATION_STATUS.PENDING, NOTIFICATION_STATUS.FAILED] }
    },
    {
      $set: {
        status: NOTIFICATION_STATUS.CANCELLED,
        nextRetryAt: null
      }
    }
  );

  await Reminder.deleteOne({ _id: reminder._id, userId });
}

async function getOverdueReminders(userId) {
  return Reminder.findOverdue(userId);
}

async function getUpcomingReminders(userId, limit = 50) {
  return Reminder.findUpcoming(limit, userId);
}

async function getReminderStats(userId) {
  const now = new Date();
  const [total, pending, completed, overdue, completedWithTimestamp] = await Promise.all([
    Reminder.countDocuments({ userId }),
    Reminder.countDocuments({ userId, status: REMINDER_STATUS.PENDING }),
    Reminder.countDocuments({ userId, status: REMINDER_STATUS.COMPLETED }),
    Reminder.countDocuments({
      userId,
      status: REMINDER_STATUS.PENDING,
      dueDate: { $lt: now }
    }),
    Reminder.find({
      userId,
      status: REMINDER_STATUS.COMPLETED,
      completedAt: { $ne: null }
    })
      .select('completedAt dueDate')
      .lean()
  ]);

  const completionRate = total > 0
    ? Number(((completed / total) * 100).toFixed(1))
    : null;

  const timedCount = completedWithTimestamp.length;
  const onTimeCount = completedWithTimestamp.filter(
    r => new Date(r.completedAt).getTime() <= new Date(r.dueDate).getTime()
  ).length;

  const onTimeCompletionRate = timedCount > 0
    ? Number(((onTimeCount / timedCount) * 100).toFixed(1))
    : null;

  return {
    total,
    pending,
    completed,
    overdue,
    completionRate,
    onTimeCompletionRate,
    timedCompletionsCount: timedCount
  };
}

module.exports = {
  createReminder,
  getReminderById,
  listReminders,
  updateReminder,
  completeReminder,
  deleteReminder,
  getOverdueReminders,
  getUpcomingReminders,
  getReminderStats
};