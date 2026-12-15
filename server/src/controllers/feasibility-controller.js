/**
 * Feasibility Controller
 * Handles deadline feasibility analysis using EDF algorithm.
 */

const { evaluateDeadlineFeasibility } = require('../services/feasibility-service');
const { ApiResponse } = require('@nudge/shared');
const { requireAuth } = require('../middleware/auth');

/**
 * GET /api/feasibility
 * Evaluate deadline feasibility for the authenticated user
 * Query params: dailyCapacityMinutes (optional)
 */
async function getFeasibility(req, res) {
  try {
    const userId = req.user.id;
    const dailyCapacityMinutes = req.query.dailyCapacityMinutes
      ? parseInt(req.query.dailyCapacityMinutes, 10)
      : undefined;

    const result = await evaluateDeadlineFeasibility(userId, dailyCapacityMinutes);

    res.json(ApiResponse.success(result, 'Feasibility analysis complete'));
  } catch (error) {
    res.status(500).json(ApiResponse.serverError(error.message));
  }
}

module.exports = {
  getFeasibility
};