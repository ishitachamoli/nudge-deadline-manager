/**
 * Deadline Feasibility Service
 * Implements Earliest Deadline First (EDF) scheduling analysis to detect
 * workload overload before deadlines are missed.
 */

const { Reminder } = require('../models');
const { REMINDER_STATUS, DEFAULT_DAILY_CAPACITY_MINUTES } = require('@nudge/shared');

const MINUTES_PER_DAY = 24 * 60;

/**
 * Evaluate whether pending tasks for a user are achievable within daily working capacity.
 *
 * Complexity:
 * - Time: O(n log n) to sort pending future tasks by dueDate + O(n) single pass
 * - Space: O(n) for filtered task list
 *
 * @param {string|ObjectId} userId - Authenticated owner ID
 * @param {number} [dailyCapacityMinutes=240] - Available working minutes per 24h day (60..1440)
 * @param {Date} [now=new Date()] - Reference timestamp for deterministic testing
 * @returns {Promise<Object>}
 */
async function evaluateDeadlineFeasibility(
  userId,
  dailyCapacityMinutes = DEFAULT_DAILY_CAPACITY_MINUTES,
  now = new Date()
) {
  const capacity = Number.isFinite(dailyCapacityMinutes) && dailyCapacityMinutes > 0
    ? dailyCapacityMinutes
    : DEFAULT_DAILY_CAPACITY_MINUTES;

  const pendingReminders = await Reminder.find({
    userId,
    status: REMINDER_STATUS.PENDING
  }).lean();

  let overdueCount = 0;
  let unknownEffortCount = 0;
  const futureTasks = [];

  for (const task of pendingReminders) {
    const dueTime = new Date(task.dueDate).getTime();
    if (dueTime < now.getTime()) {
      overdueCount += 1;
      continue;
    }

    if (task.estimatedMinutes === null || task.estimatedMinutes === undefined) {
      unknownEffortCount += 1;
    }

    futureTasks.push(task);
  }

  // Earliest Deadline First (EDF) ordering: O(n log n)
  futureTasks.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  let cumulativeEffortMinutes = 0;
  let firstConflictAt = null;
  let maxExcessMinutes = 0;

  for (const task of futureTasks) {
    if (task.estimatedMinutes === null || task.estimatedMinutes === undefined) {
      continue;
    }

    cumulativeEffortMinutes += task.estimatedMinutes;

    const elapsedMs = Math.max(0, new Date(task.dueDate).getTime() - now.getTime());
    const availableMinutesBeforeDue = (elapsedMs / (1000 * 60 * MINUTES_PER_DAY)) * capacity;

    const excess = cumulativeEffortMinutes - availableMinutesBeforeDue;
    if (excess > 0) {
      if (!firstConflictAt) {
        firstConflictAt = new Date(task.dueDate).toISOString();
      }
      if (excess > maxExcessMinutes) {
        maxExcessMinutes = excess;
      }
    }
  }

  const excessMinutes = Math.ceil(maxExcessMinutes);
  const hasProvenOverload = excessMinutes > 0;

  // Per shared contract: proven overload returns false even if other durations are unknown;
  // otherwise unknown effort returns null (indeterminate); else true.
  let feasible;
  if (hasProvenOverload) {
    feasible = false;
  } else if (unknownEffortCount > 0) {
    feasible = null;
  } else {
    feasible = true;
  }

  return {
    feasible,
    firstConflictAt,
    excessMinutes,
    unknownEffortCount,
    overdueCount
  };
}

module.exports = {
  evaluateDeadlineFeasibility
};