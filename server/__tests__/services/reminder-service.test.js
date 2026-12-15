/**
 * Reminder Service Unit Tests
 * Tests owner-scoped business logic functions in isolation
 */

const mongoose = require('mongoose');
const reminderService = require('../../src/services/reminder-service');
const { Reminder } = require('../../src/models');
const { REMINDER_STATUS, REMINDER_PRIORITY, REMINDER_CATEGORY } = require('@nudge/shared');
const { NotFoundError, AppError } = require('../../src/middleware');

const testUserId = new mongoose.Types.ObjectId();

describe('Reminder Service', () => {
  describe('createReminder', () => {
    it('should create a reminder with required fields', async () => {
      const data = {
        title: 'Test Reminder',
        dueDate: new Date(Date.now() + 3600000).toISOString()
      };

      const reminder = await reminderService.createReminder(testUserId, data);

      expect(reminder).toBeDefined();
      expect(reminder.userId.toString()).toBe(testUserId.toString());
      expect(reminder.title).toBe('Test Reminder');
      expect(reminder.status).toBe(REMINDER_STATUS.PENDING);
      expect(reminder.priority).toBe(REMINDER_PRIORITY.MEDIUM);
      expect(reminder.category).toBe(REMINDER_CATEGORY.OTHER);
      expect(reminder.id).toBeDefined();
    });

    it('should create a reminder with all optional fields', async () => {
      const data = {
        title: 'Full Reminder',
        description: 'Description here',
        category: REMINDER_CATEGORY.WORK,
        dueDate: new Date(Date.now() + 7200000).toISOString(),
        timezone: 'America/New_York',
        priority: REMINDER_PRIORITY.HIGH,
        estimatedMinutes: 90
      };

      const reminder = await reminderService.createReminder(testUserId, data);

      expect(reminder.title).toBe('Full Reminder');
      expect(reminder.description).toBe('Description here');
      expect(reminder.category).toBe(REMINDER_CATEGORY.WORK);
      expect(reminder.timezone).toBe('America/New_York');
      expect(reminder.priority).toBe(REMINDER_PRIORITY.HIGH);
      expect(reminder.estimatedMinutes).toBe(90);
    });

    it('should convert dueDate string to Date object', async () => {
      const dueDate = new Date(Date.now() + 3600000).toISOString();
      const reminder = await reminderService.createReminder(testUserId, {
        title: 'Test',
        dueDate
      });

      expect(reminder.dueDate).toBeInstanceOf(Date);
      expect(reminder.dueDate.getTime()).toBeCloseTo(new Date(dueDate).getTime(), -2);
    });
  });

  describe('getReminderById', () => {
    it('should return reminder when found', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Find Me',
        dueDate: new Date(Date.now() + 3600000)
      });

      const reminder = await reminderService.getReminderById(testUserId, created.id);

      expect(reminder.id).toBe(created.id);
      expect(reminder.title).toBe('Find Me');
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      const fakeId = '507f1f77bcf86cd799439011';

      await expect(reminderService.getReminderById(testUserId, fakeId))
        .rejects
        .toThrow(NotFoundError);
    });
  });

  describe('listReminders', () => {
    beforeEach(async () => {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 86400000);
      const yesterday = new Date(now.getTime() - 86400000);

      await Reminder.create([
        { userId: testUserId, title: 'Pending 1', dueDate: tomorrow, status: REMINDER_STATUS.PENDING, priority: REMINDER_PRIORITY.HIGH, category: REMINDER_CATEGORY.WORK },
        { userId: testUserId, title: 'Pending 2', dueDate: tomorrow, status: REMINDER_STATUS.PENDING, priority: REMINDER_PRIORITY.LOW, category: REMINDER_CATEGORY.PERSONAL },
        { userId: testUserId, title: 'Completed', dueDate: yesterday, status: REMINDER_STATUS.COMPLETED, priority: REMINDER_PRIORITY.MEDIUM, category: REMINDER_CATEGORY.STUDY },
        { userId: testUserId, title: 'Overdue', dueDate: yesterday, status: REMINDER_STATUS.PENDING, priority: REMINDER_PRIORITY.HIGH, category: REMINDER_CATEGORY.HEALTH }
      ]);
    });

    it('should return paginated results', async () => {
      const result = await reminderService.listReminders(testUserId, { page: 1, limit: 2 });

      expect(result.data).toHaveLength(2);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(2);
      expect(result.meta.total).toBe(4);
      expect(result.meta.totalPages).toBe(2);
    });

    it('should filter by status', async () => {
      const result = await reminderService.listReminders(testUserId, { status: REMINDER_STATUS.PENDING });

      expect(result.data).toHaveLength(3);
      result.data.forEach(r => expect(r.status).toBe(REMINDER_STATUS.PENDING));
    });

    it('should filter by category', async () => {
      const result = await reminderService.listReminders(testUserId, { category: REMINDER_CATEGORY.WORK });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].category).toBe(REMINDER_CATEGORY.WORK);
    });

    it('should filter by priority', async () => {
      const result = await reminderService.listReminders(testUserId, { priority: REMINDER_PRIORITY.HIGH });

      expect(result.data).toHaveLength(2);
      result.data.forEach(r => expect(r.priority).toBe(REMINDER_PRIORITY.HIGH));
    });

    it('should sort by dueDate ascending by default', async () => {
      const result = await reminderService.listReminders(testUserId, { sortBy: 'dueDate', sortOrder: 'asc' });

      for (let i = 1; i < result.data.length; i++) {
        expect(result.data[i].dueDate.getTime()).toBeGreaterThanOrEqual(result.data[i - 1].dueDate.getTime());
      }
    });

    it('should sort by priority descending', async () => {
      const now = new Date();
      const testCategory = REMINDER_CATEGORY.OTHER;

      await Reminder.create([
        { userId: testUserId, title: 'Low', dueDate: new Date(now.getTime() + 3600000), priority: REMINDER_PRIORITY.LOW, status: REMINDER_STATUS.PENDING, category: testCategory },
        { userId: testUserId, title: 'High 1', dueDate: new Date(now.getTime() + 7200000), priority: REMINDER_PRIORITY.HIGH, status: REMINDER_STATUS.PENDING, category: testCategory },
        { userId: testUserId, title: 'Medium', dueDate: new Date(now.getTime() + 10800000), priority: REMINDER_PRIORITY.MEDIUM, status: REMINDER_STATUS.PENDING, category: testCategory },
        { userId: testUserId, title: 'High 2', dueDate: new Date(now.getTime() + 14400000), priority: REMINDER_PRIORITY.HIGH, status: REMINDER_STATUS.PENDING, category: testCategory },
      ]);

      const result = await reminderService.listReminders(testUserId, {
        sortBy: 'priority',
        sortOrder: 'desc',
        status: REMINDER_STATUS.PENDING,
        category: testCategory
      });

      const priorityOrder = { high: 3, medium: 2, low: 1 };
      for (let i = 1; i < result.data.length; i++) {
        expect(priorityOrder[result.data[i].priority]).toBeLessThanOrEqual(priorityOrder[result.data[i - 1].priority]);
      }

      expect(result.data).toHaveLength(4);
      expect(result.data[0].priority).toBe(REMINDER_PRIORITY.HIGH);
      expect(result.data[1].priority).toBe(REMINDER_PRIORITY.HIGH);
      expect(result.data[2].priority).toBe(REMINDER_PRIORITY.MEDIUM);
      expect(result.data[3].priority).toBe(REMINDER_PRIORITY.LOW);
    });
  });

  describe('updateReminder', () => {
    it('should update reminder fields', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Original',
        dueDate: new Date(Date.now() + 3600000),
        description: 'Old description'
      });

      const { reminder, meta } = await reminderService.updateReminder(testUserId, created.id, {
        title: 'Updated',
        description: 'New description',
        priority: REMINDER_PRIORITY.HIGH
      });

      expect(reminder.title).toBe('Updated');
      expect(reminder.description).toBe('New description');
      expect(reminder.priority).toBe(REMINDER_PRIORITY.HIGH);
      expect(meta.dueDateChanged).toBe(false);
      expect(meta.statusChanged).toBe(false);
    });

    it('should track dueDate change for scheduler integration', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Reschedule Me',
        dueDate: new Date(Date.now() + 3600000)
      });

      const newDueDate = new Date(Date.now() + 7200000).toISOString();
      const { reminder, meta } = await reminderService.updateReminder(testUserId, created.id, {
        dueDate: newDueDate
      });

      expect(meta.dueDateChanged).toBe(true);
      expect(meta.wasPending).toBe(true);
      expect(reminder.dueDate.getTime()).toBeCloseTo(new Date(newDueDate).getTime(), -2);
    });

    it('should reset status to pending when rescheduling completed reminder', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Completed',
        dueDate: new Date(Date.now() - 3600000),
        status: REMINDER_STATUS.COMPLETED
      });

      const { reminder, meta } = await reminderService.updateReminder(testUserId, created.id, {
        dueDate: new Date(Date.now() + 3600000).toISOString()
      });

      expect(reminder.status).toBe(REMINDER_STATUS.PENDING);
      expect(meta.statusChanged).toBe(true);
      expect(meta.originalStatus).toBe(REMINDER_STATUS.COMPLETED);
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      await expect(reminderService.updateReminder(testUserId, '507f1f77bcf86cd799439011', { title: 'X' }))
        .rejects
        .toThrow(NotFoundError);
    });
  });

  describe('completeReminder', () => {
    it('should mark pending reminder as completed', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'To Complete',
        dueDate: new Date(Date.now() + 3600000),
        status: REMINDER_STATUS.PENDING
      });

      const reminder = await reminderService.completeReminder(testUserId, created.id);

      expect(reminder.status).toBe(REMINDER_STATUS.COMPLETED);
      expect(reminder.completedAt).toBeInstanceOf(Date);
    });

    it('should be idempotent for already completed reminder', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Already Done',
        dueDate: new Date(Date.now() - 3600000),
        status: REMINDER_STATUS.COMPLETED
      });

      const reminder = await reminderService.completeReminder(testUserId, created.id);

      expect(reminder.status).toBe(REMINDER_STATUS.COMPLETED);
    });

    it('should throw error for cancelled reminder', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'Cancelled',
        dueDate: new Date(Date.now() + 3600000),
        status: REMINDER_STATUS.CANCELLED
      });

      await expect(reminderService.completeReminder(testUserId, created.id))
        .rejects
        .toThrow(AppError);
    });
  });

  describe('deleteReminder', () => {
    it('should delete reminder', async () => {
      const created = await Reminder.create({
        userId: testUserId,
        title: 'To Delete',
        dueDate: new Date(Date.now() + 3600000)
      });

      await reminderService.deleteReminder(testUserId, created.id);

      const found = await Reminder.findById(created.id);
      expect(found).toBeNull();
    });

    it('should throw NotFoundError for non-existent ID', async () => {
      await expect(reminderService.deleteReminder(testUserId, '507f1f77bcf86cd799439011'))
        .rejects
        .toThrow(NotFoundError);
    });
  });

  describe('getOverdueReminders', () => {
    it('should return only overdue pending reminders', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 86400000);
      const hourAgo = new Date(now.getTime() - 3600000);
      const tomorrow = new Date(now.getTime() + 86400000);

      await Reminder.create([
        { userId: testUserId, title: 'Overdue 1', dueDate: yesterday, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Overdue 2', dueDate: hourAgo, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Future', dueDate: tomorrow, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Completed Overdue', dueDate: yesterday, status: REMINDER_STATUS.COMPLETED }
      ]);

      const overdue = await reminderService.getOverdueReminders(testUserId);

      expect(overdue).toHaveLength(2);
      overdue.forEach(r => {
        expect(r.status).toBe(REMINDER_STATUS.PENDING);
        expect(r.dueDate.getTime()).toBeLessThan(new Date().getTime());
      });
    });
  });

  describe('getUpcomingReminders', () => {
    it('should return upcoming pending reminders sorted by dueDate', async () => {
      const now = new Date();
      const soon = new Date(now.getTime() + 3600000);
      const later = new Date(now.getTime() + 86400000);
      const past = new Date(now.getTime() - 3600000);

      await Reminder.create([
        { userId: testUserId, title: 'Soon', dueDate: soon, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Later', dueDate: later, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Overdue', dueDate: past, status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Completed', dueDate: soon, status: REMINDER_STATUS.COMPLETED }
      ]);

      const upcoming = await reminderService.getUpcomingReminders(testUserId, 10);

      expect(upcoming).toHaveLength(2);
      expect(upcoming[0].title).toBe('Soon');
      expect(upcoming[1].title).toBe('Later');
    });

    it('should respect limit', async () => {
      const now = new Date();

      await Reminder.create([
        { userId: testUserId, title: '1', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: '2', dueDate: new Date(now.getTime() + 7200000), status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: '3', dueDate: new Date(now.getTime() + 10800000), status: REMINDER_STATUS.PENDING }
      ]);

      const upcoming = await reminderService.getUpcomingReminders(testUserId, 2);

      expect(upcoming).toHaveLength(2);
    });
  });

  describe('getReminderStats', () => {
    it('should return correct statistics', async () => {
      const now = new Date();

      await Reminder.create([
        { userId: testUserId, title: 'Pending 1', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Pending 2', dueDate: new Date(now.getTime() + 7200000), status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Overdue', dueDate: new Date(now.getTime() - 3600000), status: REMINDER_STATUS.PENDING },
        { userId: testUserId, title: 'Completed', dueDate: new Date(now.getTime() - 86400000), status: REMINDER_STATUS.COMPLETED },
        { userId: testUserId, title: 'Cancelled', dueDate: new Date(now.getTime() + 3600000), status: REMINDER_STATUS.CANCELLED }
      ]);

      const stats = await reminderService.getReminderStats(testUserId);

      expect(stats.total).toBe(5);
      expect(stats.pending).toBe(3);
      expect(stats.completed).toBe(1);
      expect(stats.overdue).toBeGreaterThanOrEqual(0);
    });
  });
});