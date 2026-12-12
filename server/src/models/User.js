/**
 * User Model
 * Mongoose schema for authenticated users with normalized email and bcrypt password hash.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [100, 'Name cannot exceed 100 characters'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: [254, 'Email cannot exceed 254 characters'],
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    index: true
  },
  passwordHash: {
    type: String,
    required: [true, 'Password is required'],
    select: false
  }
}, {
  timestamps: true,
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: function(doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.passwordHash;
      return ret;
    }
  },
  toObject: {
    virtuals: true,
    transform: function(doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.passwordHash;
      return ret;
    }
  }
});

// Hash password before saving if modified
userSchema.pre('save', async function(next) {
  if (!this.isModified('passwordHash')) {
    return next();
  }
  if (/^\$2[aby]\$\d{2}\$/.test(this.passwordHash)) {
    return next();
  }
  this.passwordHash = await bcrypt.hash(this.passwordHash, SALT_ROUNDS);
  next();
});

// Compare candidate plaintext password against stored hash
userSchema.methods.comparePassword = function(candidatePassword) {
  if (!candidatePassword || !this.passwordHash) {
    return Promise.resolve(false);
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Static helper for normalized email lookup including passwordHash
userSchema.statics.findByEmailWithPassword = function(email) {
  if (!email) return null;
  return this.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
};

const User = mongoose.models.User || mongoose.model('User', userSchema);

module.exports = User;