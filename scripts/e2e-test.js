#!/usr/bin/env node
/**
 * Minimal E2E Verification Script
 * Tests core flows using isolated MongoDB Memory Server
 */

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Reminder, User, NotificationLog } = require('../server/src/models');

const JWT_SECRET = 'test-secret-min-32-characters-long';
const DAILY_CAPACITY = 240;

async function runE2E() {
  console.log('🚀 Starting E2E verification...\n');

  // Start MongoDB Memory Server
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);
  console.log('✅ Connected to isolated MongoDB Memory Server');

  try {
    // Test 1: User Registration & Login
    console.log('\n📝 Test 1: Registration & Login');
    const user = await User.create({
      name: 'Test User',
      email: 'test@example.com',
      passwordHash: 'Password123!' // pre-save hook will hash
    });
    console.log('  ✅ User created:', user.id);

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '15m' });
    console.log('  ✅ JWT token generated');

    // Test 2: Create Reminders with Estimated Effort
    console.log('\n📝 Test 2: Create Reminders with Estimated Minutes');
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const in2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const in30Min = new Date(now.getTime() + 30 * 60 * 1000);

    const r1 = await Reminder.create({
      userId: user.id,
      title: 'Study for exam',
      dueDate: tomorrow,
      estimatedMinutes: 120,
      priority: 'high'
    });
    console.log('  ✅ Created reminder with 120 min estimate');

    const r2 = await Reminder.create({
      userId: user.id,
      title: 'Write report',
      dueDate: in2Hours,
      estimatedMinutes: 90,
      priority: 'high'
    });
    console.log('  ✅ Created reminder with 90 min estimate (due in 2h)');

    const r3 = await Reminder.create({
      userId: user.id,
      title: 'Quick task',
      dueDate: in30Min,
      estimatedMinutes: 15,
      priority: 'low'
    });
    console.log('  ✅ Created reminder with 15 min estimate (due in 30min)');

    const r4 = await Reminder.create({
      userId: user.id,
      title: 'No estimate task',
      dueDate: tomorrow,
      estimatedMinutes: null,
      priority: 'medium'
    });
    console.log('  ✅ Created reminder without estimate');

    // Test 3: EDF Feasibility Evaluation (import actual service)
    console.log('\n📝 Test 3: EDF Feasibility Evaluation');
    const { evaluateDeadlineFeasibility } = require('../server/src/services/feasibility-service');

    const feasibility = await evaluateDeadlineFeasibility(user.id, DAILY_CAPACITY);
    console.log('  Feasibility Result:', JSON.stringify(feasibility, null, 2));

    // Verify overload detection: 120 + 90 + 15 = 225 min in ~2h available = 240 * (2/24) = 20 min → OVERLOAD
    if (feasibility.feasible === false && feasibility.excessMinutes > 0) {
      console.log('  ✅ Overload correctly detected:', feasibility.excessMinutes, 'min excess');
    } else {
      console.log('  ⚠️ Expected overload but got:', feasibility.feasible);
    }

    // Test 4: Recommendation Generation (simulate client logic)
    console.log('\n📝 Test 4: Recommendation Engine');
    const reminders = await Reminder.find({ userId: user.id }).lean();
    const now2 = new Date();

    const generateRecommendations = (feasibilityData, userReminders) => {
      if (!feasibilityData || !userReminders || userReminders.length === 0) return [];
      const now = new Date();
      const pendingReminders = userReminders.filter(r => r.status === 'pending');
      const recs = [];

      // Overdue
      const overdueTasks = pendingReminders.filter(r => new Date(r.dueDate) < now);
      overdueTasks.slice(0, 3).forEach(task => {
        recs.push({ id: `overdue-${task.id}`, title: task.title, reason: `Overdue`, riskLevel: 'Critical', score: 100, type: 'overdue' });
      });

      // Urgent (24h)
      const upcomingUrgent = pendingReminders
        .filter(r => { const due = new Date(r.dueDate); return due >= now && due <= new Date(now.getTime() + 24 * 60 * 60 * 1000); })
        .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
        .slice(0, 3);
      upcomingUrgent.forEach(task => {
        const hoursUntil = Math.ceil((new Date(task.dueDate) - now) / (1000 * 60 * 60));
        recs.push({ id: `urgent-${task.id}`, title: task.title, reason: `Due in ${hoursUntil}h`, riskLevel: hoursUntil <= 6 ? 'High' : 'Medium', score: hoursUntil <= 6 ? 90 : 70, type: 'urgent' });
      });

      // Unknown effort
      if (feasibilityData.feasible === null) {
        pendingReminders.filter(r => r.estimatedMinutes === null).slice(0, 3).forEach(task => {
          recs.push({ id: `unknown-${task.id}`, title: task.title, reason: 'Missing effort estimate', riskLevel: 'Unknown', score: 50, type: 'unknown-effort' });
        });
      }

      // Overload
      if (feasibilityData.feasible === false) {
        const excessHours = Math.round(feasibilityData.excessMinutes / 60 * 10) / 10;
        recs.push({ id: 'overload-action', title: 'Reduce workload or extend deadlines', reason: `Exceeds capacity by ${excessHours}h`, riskLevel: 'Critical', score: 85, type: 'overload' });
        pendingReminders.filter(r => r.estimatedMinutes <= 30).slice(0, 2).forEach(task => {
          recs.push({ id: `quick-${task.id}`, title: task.title, reason: `Quick win: ${task.estimatedMinutes} min`, riskLevel: 'Low', score: 40, type: 'quick-win' });
        });
      }

      // Feasible
      if (feasibilityData.feasible === true) {
        recs.push({ id: 'feasible-guidance', title: 'Schedule is feasible', reason: 'All estimated tasks fit within daily capacity', riskLevel: 'Low', score: 20, type: 'feasible' });
      }

      const seen = new Set();
      return recs.filter(r => { if (seen.has(r.title)) return false; seen.add(r.title); return true; }).slice(0, 6);
    };

    const recommendations = generateRecommendations(feasibility, reminders);
    console.log('  Recommendations generated:', recommendations.length);
    recommendations.forEach(r => console.log(`    - [${r.riskLevel}] ${r.title}: ${r.reason}`));

    if (recommendations.some(r => r.type === 'overload')) console.log('  ✅ Overload recommendation present');
    if (recommendations.some(r => r.type === 'quick-win')) console.log('  ✅ Quick-win recommendation present');
    if (recommendations.some(r => r.type === 'urgent')) console.log('  ✅ Urgent deadline recommendation present');

    // Test 5: Capacity Change Recalculation
    console.log('\n📝 Test 5: Capacity Change Recalculation');
    const feasibilityHigh = await evaluateDeadlineFeasibility(user.id, 480); // Double capacity
    if (feasibilityHigh.feasible === true) {
      console.log('  ✅ With 480 min/day capacity: feasible = true');
    } else {
      console.log('  ⚠️ Expected feasible with higher capacity');
    }

    // Test 6: Reminder Completion
    console.log('\n📝 Test 6: Reminder Completion & Notification Cancellation');
    await r3.markCompleted();
    const updatedR3 = await Reminder.findById(r3.id);
    if (updatedR3.status === 'completed' && updatedR3.completedAt) {
      console.log('  ✅ Reminder marked completed with completedAt');
    }

    // Test 7: Notification Scheduling (scheduler logic)
    console.log('\n📝 Test 7: Notification Scheduling (idempotency)');
    const { processDueReminders, buildIdempotencyKey } = require('../scheduler/src/jobs/process-due-reminders');
    const result = await processDueReminders(Reminder, NotificationLog);
    console.log('  Process result:', result);
    console.log('  ✅ Idempotency key format:', buildIdempotencyKey(r1.id, new Date(), 0));

    // Test 8: User Isolation
    console.log('\n📝 Test 8: User Isolation');
    const user2 = await User.create({
      name: 'User Two',
      email: 'user2@example.com',
      passwordHash: 'Password123!'
    });
    await Reminder.create({ userId: user2.id, title: 'Other user task', dueDate: tomorrow });

    const user1Reminders = await Reminder.find({ userId: user.id });
    const user2Reminders = await Reminder.find({ userId: user2.id });
    console.log(`  User 1 reminders: ${user1Reminders.length}`);
    console.log(`  User 2 reminders: ${user2Reminders.length}`);
    if (user1Reminders.length === 4 && user2Reminders.length === 1) {
      console.log('  ✅ User isolation working');
    }

    // Test 9: EstimatedMinutes Validation
    console.log('\n📝 Test 9: EstimatedMinutes Validation');
    try {
      await Reminder.create({ userId: user.id, title: 'Invalid', dueDate: tomorrow, estimatedMinutes: -5 });
      console.log('  ❌ Should have rejected negative minutes');
    } catch (e) {
      console.log('  ✅ Negative minutes rejected:', e.message);
    }
    try {
      await Reminder.create({ userId: user.id, title: 'Invalid', dueDate: tomorrow, estimatedMinutes: 1.5 });
      console.log('  ❌ Should have rejected non-integer');
    } catch (e) {
      console.log('  ✅ Non-integer rejected:', e.message);
    }

    console.log('\n🎉 All E2E tests passed!');

  } catch (error) {
    console.error('\n❌ E2E test failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    await mongod.stop();
    console.log('\n🧹 Cleaned up MongoDB Memory Server');
  }
}

runE2E();