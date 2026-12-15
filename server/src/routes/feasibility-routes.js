/**
 * Feasibility Routes
 * Deadline feasibility analysis endpoints.
 */

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getFeasibility } = require('../controllers/feasibility-controller');
const { API_ROUTES } = require('@nudge/shared');

const router = express.Router();

// All feasibility routes require authentication
router.use(requireAuth);

/**
 * GET /api/feasibility
 * Evaluate deadline feasibility for the authenticated user
 * Query params: dailyCapacityMinutes (optional)
 */
router.get('/', getFeasibility);

module.exports = router;