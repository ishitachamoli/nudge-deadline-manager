/**
 * Authentication Routes
 * Defines endpoints for user registration, login, session lookup, and logout.
 */

const express = require('express');
const router = express.Router();

const authController = require('../controllers/auth-controller');
const {
  validate,
  registerSchema,
  loginSchema,
  requireAuth
} = require('../middleware');

// Public auth endpoints
router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);

// Authenticated session endpoints
router.get('/me', requireAuth, authController.getMe);
router.post('/logout', authController.logout);

module.exports = router;