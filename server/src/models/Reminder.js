/**
 * Reminder Model
 * Mongoose schema for user-owned reminders with effort estimation, advance alerts, and indexes.
 */

const mongoose = require('mongoose');
const {
  REMINDER_STATUS,
  REMINDER_PRIORITY,
  REMINDER_CATEGORY,
  DEFAULT_REMIND_BEFORE_MINUTES
} = require('@nudge/shared');

const reminderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    minlength: [1, 'Title cannot be empty'],
    maxlength: [200, 'Title cannot exceed 200 characters'],
    trim: true
  },
  description: {
    type: String,
    maxlength: [2000, 'Description cannot exceed 2000 characters'],
    trim: true,
    default: ''
  },
  category: {
    type: String,
    enum: {
      values: Object.values(REMINDER_CATEGORY),
      message: 'Invalid category'
    },
    default: REMINDER_CATEGORY.OTHER,
    index: true
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required'],
    index: true,
    validate: {
      validator: function(v) {
        return v instanceof Date && !Number.isNaN(v.getTime());
      },
      message: 'Due date must be a valid date'
    }
  },
  timezone: {
    type: String,
    trim: true,
    default: 'UTC',
    validate: {
      validator: function(v) {
        if (!v) return true;
        try {
          Intl.DateTimeFormat(undefined, { timeZone: v });
          return true;
        } catch {
          return false;
        }
      },
      message: 'Invalid timezone identifier'
    }
  },
  priority: {
    type: String,
    enum: {
      values: Object.values(REMINDER_PRIORITY),
      message: 'Invalid priority'
    },
    default: REMINDER_PRIORITY.MEDIUM,
    index: true
  },
  status: {
    type: String,
    enum: {
      values: Object.values(REMINDER_STATUS),
      message: 'Invalid status'
    },
    default: REMINDER_STATUS.PENDING,
    index: true
  },
  estimatedMinutes: {
    type: Number,
    default: null,
    validate: {
      validator: function(v) {
        return v === null || v === undefined || (Number.isInteger(v) && v >= 1);
      },
      message: 'Estimated minutes must be null or a positive integer'
    }
  },
  completedAt: {
    type: Date,
    default: null
  },
  remindBeforeMinutes: {
    type: [Number],
    default: () => [...DEFAULT_REMIND_BEFORE_MINUTES],
    validate: {
      validator: function(arr) {
        if (!Array.isArray(arr)) return false;
        const allValid = arr.every(n => Number.isInteger(n) && n >= 0);
        const allUnique = new Set(arr).size === arr.length;
        return allValid && allUnique;
      },
      message: 'remindBeforeMinutes must be an array of unique non-negative integers'
    }
  }
}, {
  timestamps: true,
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      ret.id = ret._id.toString();
      if (ret.userId && ret.userId._id) {
        ret.userId = ret.userId._id.toString();
      } else if (ret.userId) {
        ret.userId = ret.userId.toString();
      }
      delete ret._id;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    transform: function(doc, ret) {
      ret.id = ret._id.toString();
      if (ret.userId && ret.userId._id) {
        ret.userId = ret.userId._id.toString();
      } else if (ret.userId) {
        ret.userId = ret.userId.toString();
      }
      delete ret._id;
      return ret;
    }
  }
});

// Owner-scoped compound indexes for authenticated API queries
reminderSchema.index({ userId: 1, status: 1, dueDate: 1 });
reminderSchema.index({ userId: 1, status: 1, priority: 1, dueDate: 1 });
reminderSchema.index({ userId: 1, status: 1, category: 1, dueDate: 1 });
reminderSchema.index({ userId: 1, createdAt: -1 });

// Global scheduler index for background due-reminder polling
reminderSchema.index({ status: 1, dueDate: 1 });

// Virtual for checking if reminder is overdue
reminderSchema.virtual('isOverdue').get(function() {
  return this.status === REMINDER_STATUS.PENDING && this.dueDate < new Date();
});

// Virtual for time until due (in milliseconds)
reminderSchema.virtual('timeUntilDue').get(function() {
  return this.dueDate.getTime() - Date.now();
});

// Virtual for priority rank (for proper sorting: high=3, medium=2, low=1)
reminderSchema.virtual('priorityRank').get(function() {
  const ranks = {
    [REMINDER_PRIORITY.HIGH]: 3,
    [REMINDER_PRIORITY.MEDIUM]: 2,
    [REMINDER_PRIORITY.LOW]: 1
  };
  return ranks[this.priority] || 0;
});

// Instance method to mark as completed
reminderSchema.methods.markCompleted = function() {
  this.status = REMINDER_STATUS.COMPLETED;
  if (!this.completedAt) {
    this.completedAt = new Date();
  }
  return this.save();
};

// Instance method to cancel
reminderSchema.methods.cancel = function() {
  this.status = REMINDER_STATUS.CANCELLED;
  return this.save();
};

// Instance method to reschedule
reminderSchema.methods.reschedule = function(newDueDate, newTimezone) {
  this.dueDate = newDueDate;
  if (newTimezone) this.timezone = newTimezone;
  this.status = REMINDER_STATUS.PENDING;
  this.completedAt = null;
  return this.save();
};

// Static method to find pending reminders due before a certain time (optionally scoped by userId)
reminderSchema.statics.findDueReminders = function(beforeDate = new Date(), userId = null) {
  const filter = {
    status: REMINDER_STATUS.PENDING,
    dueDate: { $lte: beforeDate }
  };
  if (userId) filter.userId = userId;
  return this.find(filter).sort({ dueDate: 1 });
};

// Static method to find upcoming reminders (optionally scoped by userId)
reminderSchema.statics.findUpcoming = function(limit = 50, userId = null) {
  const filter = {
    status: REMINDER_STATUS.PENDING,
    dueDate: { $gte: new Date() }
  };
  if (userId) filter.userId = userId;
  return this.find(filter).sort({ dueDate: 1 }).limit(limit);
};

// Static method to find overdue reminders (optionally scoped by userId)
reminderSchema.statics.findOverdue = function(userId = null) {
  const filter = {
    status: REMINDER_STATUS.PENDING,
    dueDate: { $lt: new Date() }
  };
  if (userId) filter.userId = userId;
  return this.find(filter).sort({ dueDate: 1 });
};

const Reminder = mongoose.models.Reminder || mongoose.model('Reminder', reminderSchema);

module.exports = Reminder;