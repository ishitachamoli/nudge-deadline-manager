/**
 * Feasibility Controller Tests
 */

const mongoose = require('mongoose');
const { evaluateDeadlineFeasibility } = require('../../src/services/feasibility-service');
const { REMINDER_STATUS, DEFAULT_DAILY_CAPACITY_MINUTES } = require('@nudge/shared');
const { Reminder } = require('../../src/models');

const testUserId = new mongoose.Types.ObjectId();
const otherUserId = new mongoose.Types.ObjectId();

describe('Feasibility Controller', () => {
  describe('evaluateDeadlineFeasibility (service)', () => {
    beforeEach(async () => {
      await Reminder.deleteMany({ userId: testUserId });
      await Reminder.deleteMany({ userId: otherUserId });
    });

    it('should return feasible true when no pending reminders', async () => {
      const result = await evaluateDeadlineFeasibility(testUserId, DEFAULT_DAILY_CAPACITY_MINUTES, new Date('2026-01-01T12:00:00.000Z'));

      expect(result).toEqual({
        feasible: true,
        firstConflictAt: null,
        excessMinutes: 0,
        unknownEffortCount: 0,
        overdueCount: 0
      });
    });

    it('should return feasible true when all tasks fit within capacity', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      // Task due in 3 days (4320 min) - available = (4320/1440)*240 = 720 min
      // Task due in 5 days (7200 min) - available = (7200/1440)*240 = 1200 min
      await Reminder.create([
        { userId: testUserId, title: 'Task 1', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 60 },
        { userId: testUserId, title: 'Task 2', dueDate: new Date(now.getTime() + 5 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 60 },
      ]);

      const result = await evaluateDeadlineFeasibility(testUserId, 240, now);

      expect(result.feasible).toBe(true);
      expect(result.excessMinutes).toBe(0);
    });

    it('should return feasible false when overloaded (proven overload)', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      // 240 minutes capacity per day, but 300 minutes of work due in 1 hour
      await Reminder.create([
        { userId: testUserId, title: 'Task 1', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 150 },
        { userId: testUserId, title: 'Task 2', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 150 },
      ]);

      const result = await evaluateDeadlineFeasibility(testUserId, 240, now);

      expect(result.feasible).toBe(false);
      expect(result.excessMinutes).toBeGreaterThan(0);
      expect(result.firstConflictAt).toBeDefined();
    });

    it('should return feasible null when unknown effort (indeterminate)', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      // Task with estimate due in 3 days (plenty of capacity)
      // Task without estimate due in 5 days
      await Reminder.create([
        { userId: testUserId, title: 'Task with estimate', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 60 },
        { userId: testUserId, title: 'Task without estimate', dueDate: new Date(now.getTime() + 5 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: null },
      ]);

      const result = await evaluateDeadlineFeasibility(testUserId, 240, now);

      expect(result.feasible).toBeNull();
      expect(result.unknownEffortCount).toBe(1);
    });

    it('should count overdue tasks separately', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      await Reminder.create([
        { userId: testUserId, title: 'Overdue', dueDate: new Date(now.getTime() - 3600000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 60 },
        { userId: testUserId, title: 'Future', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 60 },
      ]);

      const result = await evaluateDeadlineFeasibility(testUserId, 240, now);

      expect(result.overdueCount).toBe(1);
      // Future task fits in capacity (3 days = 720 min available)
      expect(result.feasible).toBe(true);
    });

    it('should isolate data by userId', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      // User 1 has overload (task due in 1 hour = 10 min available, but 300 min needed)
      await Reminder.create([
        { userId: testUserId, title: 'Task 1', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 300 },
      ]);
      // User 2 has light load (task due in 3 days = 720 min available, 30 min needed)
      await Reminder.create([
        { userId: otherUserId, title: 'Task 1', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 30 },
      ]);

      const result1 = await evaluateDeadlineFeasibility(testUserId, 240, now);
      const result2 = await evaluateDeadlineFeasibility(otherUserId, 240, now);

      expect(result1.feasible).toBe(false);
      expect(result2.feasible).toBe(true);
    });

    it('should respect custom daily capacity', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      // Task due in 3 days: available = (4320/1440)*capacity
      // With 240 capacity = 720 min available
      // With 120 capacity = 360 min available
      await Reminder.create([
        { userId: testUserId, title: 'Task 1', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 500 },
      ]);

      // With default 240 capacity - 720 min available, 500 needed = feasible
      const resultDefault = await evaluateDeadlineFeasibility(testUserId, 240, now);
      expect(resultDefault.feasible).toBe(true);

      // With 120 capacity - 360 min available, 500 needed = not feasible
      const resultCustom = await evaluateDeadlineFeasibility(testUserId, 120, now);
      expect(resultCustom.feasible).toBe(false);
    });

    it('should handle completed reminders correctly', async () => {
      const now = new Date('2026-01-01T12:00:00.000Z');
      await Reminder.create([
        { userId: testUserId, title: 'Completed', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.COMPLETED, estimatedMinutes: 600 },
        { userId: testUserId, title: 'Pending', dueDate: new Date(now.getTime() + 3 * 86400000), status: REMINDER_STATUS.PENDING, estimatedMinutes: 30 },
      ]);

      const result = await evaluateDeadlineFeasibility(testUserId, 240, now);

      expect(result.feasible).toBe(true);
      // Only pending task counts (30 min, due in 3 days = 720 min available)
    });
  });
});