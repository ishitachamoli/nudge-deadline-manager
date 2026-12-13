/**
 * Reminder Service
 * Business logic for reminder operations.
 * Separated from controllers for testability and reusability.
 */

const { Reminder, NotificationLog } = require('../models');
const { REMINDER_STATUS, NOTIFICATION_STATUS } = require('@nudge/shared');
const { AppError, NotFoundError } = require('../middleware');

async function createReminder(data) {
  const reminder = await Reminder.create({
    title: data.title,
    description: data.description || '',
    category: data.category,
    dueDate: new Date(data.dueDate),
    timezone: data.timezone,
    priority: data.priority,
    estimatedMinutes: data.estimatedMinutes ?? null,
    remindBeforeMinutes: data.remindBeforeMinutes ?? [1440, 120, 0],
    status: REMINDER_STATUS.PENDING
  });

  return reminder;
}

async function getReminderById(id) {
  const reminder = await Reminder.findById(id);
  if (!reminder) {
    throw new NotFoundError('Reminder');
  }
  return reminder;
}

async function listReminders(options = {}) {
  const {
    status,
    category,
    priority,
    page = 1,
    limit = 20,
    sortBy = 'dueDate',
    sortOrder = 'asc'
  } = options;

  const filter = {};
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

async function updateReminder(id, data) {
  const reminder = await getReminderById(id);

  const originalDueDate = reminder.dueDate.getTime();
  const originalStatus = reminder.status;
  const wasPending = originalStatus === REMINDER_STATUS.PENDING;

  const dueDateChanged = data.dueDate
    ? new Date(data.dueDate).getTime() !== originalDueDate
    : false;

  Object.keys(data).forEach(key => {
    if (key === 'dueDate') {
      reminder.dueDate = new Date(data.dueDate);
    } else if (key !== '_id' && key !== 'id' && key !== 'createdAt' && key !== 'updatedAt') {
      reminder[key] = data[key];
    }
  });

  if (dueDateChanged && reminder.status !== REMINDER_STATUS.PENDING) {
    reminder.status = REMINDER_STATUS.PENDING;
    reminder.completedAt = null;
  }

  await reminder.save();

  let cancelledNotifications = 0;
  if (dueDateChanged) {
    const cancelResult = await NotificationLog.updateMany(
      {
        reminderId: reminder._id,
        status: NOTIFICATION_STATUS.PENDING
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

async function completeReminder(id) {
  const reminder = await getReminderById(id);

  if (reminder.status === REMINDER_STATUS.COMPLETED) {
    return reminder;
  }

  if (reminder.status === REMINDER_STATUS.CANCELLED) {
    throw new AppError('Cannot complete a cancelled reminder', 400);
  }

  reminder.status = REMINDER_STATUS.COMPLETED;
  reminder.completedAt = new Date();
  await reminder.save();

  return reminder;
}

async function deleteReminder(id) {
  await getReminderById(id);
  await Reminder.findByIdAndDelete(id);
}

async function getOverdueReminders() {
  return Reminder.findOverdue();
}

async function getUpcomingReminders(limit = 50) {
  return Reminder.findUpcoming(limit);
}


async function getWorkloadFeasibility(dailyCapacityMinutes = 240) {
  const pending = await Reminder.find({ status: REMINDER_STATUS.PENDING }).sort({ dueDate: 1 });
  const now = new Date();
  const overdueCount = pending.filter(r => r.dueDate < now).length;
  const unknownEffortCount = pending.filter(r => !Number.isFinite(r.estimatedMinutes) || r.estimatedMinutes <= 0).length;
  const known = pending.filter(r => Number.isFinite(r.estimatedMinutes) && r.estimatedMinutes > 0);
  const dailyLoads = new Map();
  for (const reminder of known) {
    const day = new Date(reminder.dueDate); day.setHours(0,0,0,0);
    const key = day.toISOString();
    dailyLoads.set(key, (dailyLoads.get(key) || 0) + reminder.estimatedMinutes);
  }
  let firstConflictAt = null;
  let excessMinutes = 0;
  let cumulativeEffort = 0;
  for (const reminder of known) {
    cumulativeEffort += reminder.estimatedMinutes;
    const daysAvailable = Math.max(1, Math.ceil((reminder.dueDate - now) / 86400000));
    const available = daysAvailable * dailyCapacityMinutes;
    if (!firstConflictAt && cumulativeEffort > available) firstConflictAt = reminder.dueDate;
  }
  for (const load of dailyLoads.values()) excessMinutes = Math.max(excessMinutes, load - dailyCapacityMinutes);
  excessMinutes = Math.max(0, excessMinutes);
  return {
    feasible: unknownEffortCount > 0 ? null : firstConflictAt ? false : true,
    firstConflictAt,
    excessMinutes,
    unknownEffortCount,
    overdueCount
  };
}

async function getRecommendations(dailyCapacityMinutes = 240) {
  const pending = await Reminder.find({ status: REMINDER_STATUS.PENDING }).sort({ dueDate: 1 });
  const now = Date.now();
  const rank = { high: 3, medium: 2, low: 1 };
  return pending.map(reminder => {
    const hoursLeft = (new Date(reminder.dueDate).getTime() - now) / 3600000;
    const overdue = hoursLeft < 0;
    const urgency = overdue ? 100 : Math.max(0, 72 - hoursLeft / 3);
    const priorityScore = (rank[reminder.priority] || 1) * 8;
    const effort = reminder.estimatedMinutes;
    const score = Math.round(urgency + priorityScore + (effort ? Math.max(0, 15 - effort / dailyCapacityMinutes * 15) : 0));
    const riskLevel = overdue || score >= 85 ? 'high' : score >= 55 ? 'medium' : 'low';
    const reason = overdue ? 'This task is overdue and needs attention.' : hoursLeft <= 24 ? 'The deadline is approaching.' : reminder.priority === 'high' ? 'Marked as high priority.' : effort == null ? 'Add an effort estimate to improve planning.' : 'Ranked by deadline, priority, and estimated effort.';
    return { ...reminder.toObject(), score, riskLevel, reason, effortUnknown: effort == null };
  }).sort((a,b) => b.score - a.score);
}

async function getReminderStats() {
  const [total, pending, completed, overdue] = await Promise.all([
    Reminder.countDocuments(),
    Reminder.countDocuments({ status: REMINDER_STATUS.PENDING }),
    Reminder.countDocuments({ status: REMINDER_STATUS.COMPLETED }),
    Reminder.countDocuments({
      status: REMINDER_STATUS.PENDING,
      dueDate: { $lt: new Date() }
    })
  ]);

  return { total, pending, completed, overdue };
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
  getReminderStats,
  getWorkloadFeasibility,
  getRecommendations
};
