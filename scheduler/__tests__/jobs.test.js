const { describe, it, mock } = require('node:test');
const assert = require('node:assert/strict');

const { processDueReminders, buildIdempotencyKey } = require('../src/jobs/process-due-reminders');
const { retryFailedNotifications, getBackoffDelayMs } = require('../src/jobs/retry-failed-notifications');
const { BASE_RETRY_DELAY_MS, MAX_RETRY_ATTEMPTS, NOTIFICATION_STATUS, DEFAULT_REMIND_BEFORE_MINUTES } = require('@nudge/shared');

describe('processDueReminders', () => {
  it('creates notification with reminderId:scheduledAt:attempt key and skips duplicates (single offset)', async () => {
    const dueDate = new Date('2026-11-23T10:00:00.000Z');
    const reminderId = 'rem-123';
    const expectedKey = buildIdempotencyKey(reminderId, dueDate, 0);
    assert.equal(expectedKey, 'rem-123:2026-11-23T10:00:00.000Z:0');

    const createdDocs = [];
    const seenKeys = new Set();

    const Reminder = {
      find: () => ({
        select: () => ({
          lean: async () => [{
            _id: reminderId,
            dueDate,
            title: 'Submit tax doc',
            remindBeforeMinutes: [0] // Only at deadline
          }]
        })
      })
    };

    const NotificationLog = {
      findOne: ({ idempotencyKey }) => ({
        lean: async () => (seenKeys.has(idempotencyKey) ? { idempotencyKey } : null)
      }),
      create: async (doc) => {
        seenKeys.add(doc.idempotencyKey);
        createdDocs.push(doc);
        return doc;
      }
    };

    const firstRun = await processDueReminders(Reminder, NotificationLog);
    assert.equal(firstRun.created, 1);
    assert.equal(firstRun.skipped, 0);
    assert.equal(createdDocs[0].idempotencyKey, expectedKey);

    const secondRun = await processDueReminders(Reminder, NotificationLog);
    assert.equal(secondRun.created, 0);
    assert.equal(secondRun.skipped, 1);
    assert.equal(createdDocs.length, 1);
  });

  it('creates multiple notifications for multiple remindBeforeMinutes offsets', async () => {
    const dueDate = new Date('2026-11-23T10:00:00.000Z');
    const reminderId = 'rem-456';

    const createdDocs = [];
    const seenKeys = new Set();

    const Reminder = {
      find: () => ({
        select: () => ({
          lean: async () => [{
            _id: reminderId,
            dueDate,
            title: 'Multi-offset reminder',
            remindBeforeMinutes: DEFAULT_REMIND_BEFORE_MINUTES // [1440, 120, 0]
          }]
        })
      })
    };

    const NotificationLog = {
      findOne: ({ idempotencyKey }) => ({
        lean: async () => (seenKeys.has(idempotencyKey) ? { idempotencyKey } : null)
      }),
      create: async (doc) => {
        seenKeys.add(doc.idempotencyKey);
        createdDocs.push(doc);
        return doc;
      }
    };

    const firstRun = await processDueReminders(Reminder, NotificationLog);
    // Should create 3 notifications (24h before, 2h before, at deadline)
    assert.equal(firstRun.created, 3);
    assert.equal(firstRun.skipped, 0);
    assert.equal(createdDocs.length, 3);

    // Verify each has a different scheduledAt
    const scheduledTimes = createdDocs.map(d => d.scheduledAt.getTime()).sort();
    const expectedTimes = DEFAULT_REMIND_BEFORE_MINUTES.map(offset => dueDate.getTime() - offset * 60 * 1000).sort();
    assert.deepEqual(scheduledTimes, expectedTimes);

    const secondRun = await processDueReminders(Reminder, NotificationLog);
    assert.equal(secondRun.created, 0);
    assert.equal(secondRun.skipped, 3);
    assert.equal(createdDocs.length, 3);
  });

  it('skips offsets that are in the future', async () => {
    const dueDate = new Date(Date.now() + 2 * 86400000); // 2 days in future
    const reminderId = 'rem-789';

    const createdDocs = [];
    const seenKeys = new Set();

    const Reminder = {
      find: () => ({
        select: () => ({
          lean: async () => [{
            _id: reminderId,
            dueDate,
            title: 'Future reminder',
            remindBeforeMinutes: [1440, 120, 0] // 24h, 2h, at deadline
          }]
        })
      })
    };

    const NotificationLog = {
      findOne: ({ idempotencyKey }) => ({
        lean: async () => (seenKeys.has(idempotencyKey) ? { idempotencyKey } : null)
      }),
      create: async (doc) => {
        seenKeys.add(doc.idempotencyKey);
        createdDocs.push(doc);
        return doc;
      }
    };

    // Run before any offsets are due
    const firstRun = await processDueReminders(Reminder, NotificationLog);
    assert.equal(firstRun.created, 0);
    assert.equal(firstRun.skipped, 0);
  });
});

describe('retryFailedNotifications', () => {
  it('computes exponential backoff BASE_RETRY_DELAY_MS * 2^attemptCount and caps at MAX_RETRY_ATTEMPTS', async () => {
    assert.equal(getBackoffDelayMs(0), BASE_RETRY_DELAY_MS * 1);
    assert.equal(getBackoffDelayMs(1), BASE_RETRY_DELAY_MS * 2);
    assert.equal(getBackoffDelayMs(2), BASE_RETRY_DELAY_MS * 4);
    assert.equal(MAX_RETRY_ATTEMPTS, 3);

    const docAtMax = {
      _id: 'notif-1',
      status: NOTIFICATION_STATUS.FAILED,
      attemptCount: MAX_RETRY_ATTEMPTS - 1,
      nextRetryAt: new Date(Date.now() - 1000),
      save: mock.fn(async () => {})
    };

    const NotificationLog = {
      find: async () => [docAtMax]
    };

    const res = await retryFailedNotifications(NotificationLog);
    assert.equal(res.processed, 1);
    assert.equal(docAtMax.attemptCount, MAX_RETRY_ATTEMPTS);
    assert.equal(docAtMax.nextRetryAt, null);
    assert.equal(docAtMax.status, NOTIFICATION_STATUS.FAILED);
  });
});