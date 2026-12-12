/**
 * Idempotent Data Migration Script
 * Backfills missing fields, normalizes enums, assigns unowned legacy reminders
 * to an authorized demo account, and ensures indexes are built.
 *
 * Usage:
 *   MONGODB_URI="mongodb://localhost:27017/nudge" node server/scripts/migrate.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const User = require('../src/models/User');
const Reminder = require('../src/models/Reminder');
const NotificationLog = require('../src/models/NotificationLog');
const {
  REMINDER_STATUS,
  REMINDER_PRIORITY,
  REMINDER_CATEGORY,
  NOTIFICATION_STATUS,
  DEFAULT_REMIND_BEFORE_MINUTES
} = require('@nudge/shared');

async function migrate(uri = process.env.MONGODB_URI, options = {}) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to run migration');
  }

  const {
    demoEmail = process.env.DEMO_USER_EMAIL || 'demo@nudge.local',
    demoPassword = process.env.DEMO_USER_PASSWORD || 'DemoPass123!',
    demoName = 'Nudge Demo User'
  } = options;

  const shouldDisconnect = mongoose.connection.readyState === 0;
  if (shouldDisconnect) {
    await mongoose.connect(uri);
  }

  try {
    console.log('[migrate] Starting database migration...');

    // 1. Backfill missing Sprint 1 fields on Reminders
    const timezoneResult = await Reminder.updateMany(
      { $or: [{ timezone: { $exists: false } }, { timezone: null }, { timezone: '' }] },
      { $set: { timezone: 'UTC' } }
    );

    const descriptionResult = await Reminder.updateMany(
      { $or: [{ description: { $exists: false } }, { description: null }] },
      { $set: { description: '' } }
    );

    // 2. Backfill missing Sprint 2 fields on Reminders
    const estimatedResult = await Reminder.updateMany(
      { estimatedMinutes: { $exists: false } },
      { $set: { estimatedMinutes: null } }
    );

    const completedAtResult = await Reminder.updateMany(
      { completedAt: { $exists: false } },
      { $set: { completedAt: null } }
    );

    const remindBeforeResult = await Reminder.updateMany(
      { $or: [{ remindBeforeMinutes: { $exists: false } }, { remindBeforeMinutes: null }] },
      { $set: { remindBeforeMinutes: [...DEFAULT_REMIND_BEFORE_MINUTES] } }
    );

    // 3. Assign any unowned legacy reminders explicitly to an authorized demo account
    let demoUser = null;
    const unownedRemindersCount = await Reminder.countDocuments({
      $or: [{ userId: { $exists: false } }, { userId: null }]
    });

    if (unownedRemindersCount > 0) {
      demoUser = await User.findOne({ email: demoEmail.trim().toLowerCase() });
      if (!demoUser) {
        demoUser = await User.create({
          name: demoName,
          email: demoEmail.trim().toLowerCase(),
          passwordHash: demoPassword
        });
      }
    }

    const ownerResult = demoUser
      ? await Reminder.updateMany(
          { $or: [{ userId: { $exists: false } }, { userId: null }] },
          { $set: { userId: demoUser._id } }
        )
      : { modifiedCount: 0 };

    // 4. Normalize invalid or missing category/priority/status
    const categoryResult = await Reminder.updateMany(
      { category: { $nin: Object.values(REMINDER_CATEGORY) } },
      { $set: { category: REMINDER_CATEGORY.OTHER } }
    );

    const priorityResult = await Reminder.updateMany(
      { priority: { $nin: Object.values(REMINDER_PRIORITY) } },
      { $set: { priority: REMINDER_PRIORITY.MEDIUM } }
    );

    const statusResult = await Reminder.updateMany(
      { status: { $nin: Object.values(REMINDER_STATUS) } },
      { $set: { status: REMINDER_STATUS.PENDING } }
    );

    // 5. Backfill missing attemptCount / deliveryMetadata on NotificationLogs
    const attemptResult = await NotificationLog.updateMany(
      { $or: [{ attemptCount: { $exists: false } }, { attemptCount: null }] },
      { $set: { attemptCount: 0 } }
    );

    const metadataResult = await NotificationLog.updateMany(
      { $or: [{ deliveryMetadata: { $exists: false } }, { deliveryMetadata: null }] },
      { $set: { deliveryMetadata: {} } }
    );

    const notifStatusResult = await NotificationLog.updateMany(
      { status: { $nin: Object.values(NOTIFICATION_STATUS) } },
      { $set: { status: NOTIFICATION_STATUS.PENDING } }
    );

    // 6. Sync Mongoose indexes across all collections
    await Promise.all([
      User.syncIndexes(),
      Reminder.syncIndexes(),
      NotificationLog.syncIndexes()
    ]);

    const summary = {
      remindersUpdated: {
        timezone: timezoneResult.modifiedCount,
        description: descriptionResult.modifiedCount,
        estimatedMinutes: estimatedResult.modifiedCount,
        completedAt: completedAtResult.modifiedCount,
        remindBeforeMinutes: remindBeforeResult.modifiedCount,
        userIdAssigned: ownerResult.modifiedCount,
        category: categoryResult.modifiedCount,
        priority: priorityResult.modifiedCount,
        status: statusResult.modifiedCount
      },
      notificationLogsUpdated: {
        attemptCount: attemptResult.modifiedCount,
        deliveryMetadata: metadataResult.modifiedCount,
        status: notifStatusResult.modifiedCount
      },
      indexesSynced: true
    };

    console.log('[migrate] Migration complete:', JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    if (shouldDisconnect) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[migrate] Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { migrate };