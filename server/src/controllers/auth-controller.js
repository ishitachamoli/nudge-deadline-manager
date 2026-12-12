/**
 * Authentication Controller
 * Handles user registration, login, session inspection, and logout via HttpOnly JWT cookies.
 */

const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { ApiResponse } = require('@nudge/shared');
const { asyncHandler, AppError, ConflictError } = require('../middleware/errorHandler');
const { jwtSecret, jwtExpiresIn, cookieName, nodeEnv } = require('../config/env');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function signSessionToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email
    },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
}

function getCookieOptions() {
  const isProduction = nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SEVEN_DAYS_MS
  };
}

function setAuthCookie(res, token) {
  res.cookie(cookieName, token, getCookieOptions());
}

function clearAuthCookie(res) {
  const { maxAge, ...clearOptions } = getCookieOptions();
  res.clearCookie(cookieName, clearOptions);
}

/**
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.validated.body;
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ConflictError('An account with this email already exists');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: password
  });

  const token = signSessionToken(user);
  setAuthCookie(res, token);

  const { response, statusCode } = ApiResponse.success(
    { user: user.toJSON() },
    'Registration successful',
    {},
    201
  );
  res.status(statusCode).json(response);
});

/**
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;

  const user = await User.findByEmailWithPassword(email);
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isValid = await user.comparePassword(password);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signSessionToken(user);
  setAuthCookie(res, token);

  const { response, statusCode } = ApiResponse.success(
    { user: user.toJSON() },
    'Login successful'
  );
  res.status(statusCode).json(response);
});

/**
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  const { response, statusCode } = ApiResponse.success(
    { user: req.user.toJSON() },
    'Authenticated user retrieved'
  );
  res.status(statusCode).json(response);
});

/**
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  const { response, statusCode } = ApiResponse.success(
    null,
    'Logged out successfully'
  );
  res.status(statusCode).json(response);
});

module.exports = {
  register,
  login,
  getMe,
  logout
};