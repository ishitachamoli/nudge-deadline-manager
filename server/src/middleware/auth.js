/**
 * Authentication & CSRF Origin Middleware
 * Verifies HttpOnly JWT session cookies and protects state-changing requests.
 */

const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { jwtSecret, cookieName, corsOrigin, nodeEnv } = require('../config/env');
const { AppError } = require('./errorHandler');

/**
 * Verify JWT cookie and attach authenticated user to req.user
 */
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies[cookieName];

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new AppError('Session expired. Please log in again.', 401));
      }
      return next(new AppError('Invalid authentication token.', 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError('Authenticated user no longer exists.', 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * CSRF / Origin check for cookie-authenticated state-changing requests
 */
function verifyCsrfOrigin(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method) || nodeEnv === 'test') {
    return next();
  }

  const origin = req.get('origin');
  // Non-browser API clients (curl/Postman) without an Origin header are allowed;
  // browsers always attach Origin on cross-origin/state-changing fetch/XHR requests.
  if (!origin) {
    return next();
  }

  const allowedOrigins = corsOrigin === '*'
    ? ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000']
    : corsOrigin.split(',').map(o => o.trim());

  if (!allowedOrigins.includes(origin)) {
    return next(new AppError('Invalid request origin', 403));
  }

  return next();
}

module.exports = {
  requireAuth,
  verifyCsrfOrigin
};