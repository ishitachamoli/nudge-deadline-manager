/**
 * Integration Tests: Authentication, User Data Isolation, Feasibility & Analytics
 */

const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const { createApp } = require('../src/app');
const { User, Reminder, NotificationLog } = require('../src/models');
const { evaluateDeadlineFeasibility } = require('../src/services/feasibility-service');
const { migrate } = require('../scripts/migrate');
const { jwtSecret, cookieName } = require('../src/config/env');

let app;

beforeAll(async () => {
  await Promise.all([
    User.syncIndexes(),
    Reminder.syncIndexes(),
    NotificationLog.syncIndexes()
  ]);
  app = createApp();
});

async function registerAgent(userData) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send(userData)
    .expect(201);
  return { agent, user: res.body.data.user };
}

describe('Authentication & Session Security', () => {
  test('registers user with normalized email, hashes password, and sets HttpOnly cookie', async () => {
    const agent = request.agent(app);
    const res = await agent
      .post('/api/auth/register')
      .send({
        name: 'Harleen Kaur',
        email: '  Harleen@Example.COM ',
        password: 'Password123!'
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('harleen@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);

    const dbUser = await User.findOne({ email: 'harleen@example.com' }).select('+passwordHash');
    expect(dbUser.passwordHash).not.toBe('Password123!');
    expect(dbUser.passwordHash.startsWith('$2')).toBe(true);

    const meRes = await agent.get('/api/auth/me').expect(200);
    expect(meRes.body.data.user.email).toBe('harleen@example.com');
  });

  test('rejects duplicate email registration and invalid login credentials', async () => {
    await registerAgent({
      name: 'User One',
      email: 'one@example.com',
      password: 'Password123!'
    });

    await request(app)
      .post('/api/auth/register')
      .send({
        name: 'User Duplicate',
        email: 'ONE@example.com',
        password: 'Password123!'
      })
      .expect(409);

    await request(app)
      .post('/api/auth/login')
      .send({
        email: 'one@example.com',
        password: 'WrongPassword!'
      })
      .expect(401);
  });

  test('logout clears cookie and blocks subsequent protected requests', async () => {
    const { agent } = await registerAgent({
      name: 'Session User',
      email: 'session@example.com',
      password: 'Password123!'
    });

    await agent.get('/api/auth/me').expect(200);
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/auth/me').expect(401);
  });

  test('rejects unauthenticated and expired-token requests with 401', async () => {
    await request(app).get('/api/reminders').expect(401);

    const expiredToken = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), email: 'exp@example.com' },
      jwtSecret,
      { expiresIn: -10 }
    );

    await request(app)
      .get('/api/reminders')
      .set('Cookie', [`${cookieName}=${expiredToken}`])
      .expect(401);
  });
});

describe('User Data Isolation (Cross-Account Access Prevention)', () => {
  test('isolates reminders, stats, and notifications between two accounts', async () => {
    const alice = await registerAgent({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!'
    });
    const bob = await registerAgent({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'Password123!'
    });

    const createRes = await alice.agent
      .post('/api/reminders')
      .send({
        userId: bob.user.id,
        title: 'Alice Confidential Task',
        dueDate: new Date(Date.now() + 3600 * 1000).toISOString(),
        priority: 'high',
        estimatedMinutes: 60
      })
      .expect(201);

    const aliceReminderId = createRes.body.data.id;
    expect(createRes.body.data.userId).toBe(alice.user.id);

    const bobList = await bob.agent.get('/api/reminders').expect(200);
    expect(bobList.body.data).toHaveLength(0);

    await bob.agent.get(`/api/reminders/${aliceReminderId}`).expect(404);
    await bob.agent
      .patch(`/api/reminders/${aliceReminderId}`)
      .send({ title: 'Hacked' })
      .expect(404);
    await bob.agent.patch(`/api/reminders/${aliceReminderId}/complete`).expect(404);
    await bob.agent.delete(`/api/reminders/${aliceReminderId}`).expect(404);

    const notif = await NotificationLog.create({
      userId: alice.user.id,
      reminderId: aliceReminderId,
      scheduledAt: new Date(),
      idempotencyKey: `test:${aliceReminderId}:0`
    });

    const bobNotifs = await bob.agent.get('/api/notifications').expect(200);
    expect(bobNotifs.body.data).toHaveLength(0);
    await bob.agent.get(`/api/notifications/${notif.id}`).expect(404);
  });
});

describe('Deadline Feasibility Algorithm & Completion Analytics', () => {
  test('detects overload using Earliest Deadline First ordering', async () => {
    const { agent, user } = await registerAgent({
      name: 'Planner',
      email: 'planner@example.com',
      password: 'Password123!'
    });

    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    await Reminder.create([
      {
        userId: user.id,
        title: 'Task A',
        dueDate: in24h,
        estimatedMinutes: 180
      },
      {
        userId: user.id,
        title: 'Task B',
        dueDate: in24h,
        estimatedMinutes: 180
      }
    ]);

    const result = await evaluateDeadlineFeasibility(user.id, 240, now);
    expect(result.feasible).toBe(false);
    expect(result.excessMinutes).toBe(120);
    expect(result.firstConflictAt).toBe(in24h.toISOString());
    expect(result.unknownEffortCount).toBe(0);
    expect(result.overdueCount).toBe(0);

    const apiRes = await agent
      .get('/api/reminders/feasibility?dailyCapacityMinutes=240')
      .expect(200);
    expect(apiRes.body.data.feasible).toBe(false);
  });

  test('returns null (indeterminate) when not overloaded but unknown effort exists, and separates overdue tasks', async () => {
    const { user } = await registerAgent({
      name: 'Partial User',
      email: 'partial@example.com',
      password: 'Password123!'
    });

    const now = new Date('2026-12-15T08:00:00.000Z');
    const pastDue = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    await Reminder.create([
      {
        userId: user.id,
        title: 'Already Overdue',
        dueDate: pastDue,
        estimatedMinutes: 60
      },
      {
        userId: user.id,
        title: 'Unknown Duration Task',
        dueDate: in24h,
        estimatedMinutes: null
      }
    ]);

    const result = await evaluateDeadlineFeasibility(user.id, 240, now);
    expect(result.feasible).toBeNull();
    expect(result.overdueCount).toBe(1);
    expect(result.unknownEffortCount).toBe(1);
    expect(result.excessMinutes).toBe(0);
  });

  test('computes completionRate and onTimeCompletionRate accurately without inventing timestamps', async () => {
    const { agent } = await registerAgent({
      name: 'Analytics User',
      email: 'analytics@example.com',
      password: 'Password123!'
    });

    const futureDue = new Date(Date.now() + 3600 * 1000).toISOString();
    const res1 = await agent
      .post('/api/reminders')
      .send({ title: 'On-time Task', dueDate: futureDue })
      .expect(201);

    await agent
      .post('/api/reminders')
      .send({ title: 'Still Pending Task', dueDate: futureDue })
      .expect(201);

    await agent.patch(`/api/reminders/${res1.body.data.id}/complete`).expect(200);

    const statsRes = await agent.get('/api/reminders/stats').expect(200);
    expect(statsRes.body.data.total).toBe(2);
    expect(statsRes.body.data.completed).toBe(1);
    expect(statsRes.body.data.pending).toBe(1);
    expect(statsRes.body.data.completionRate).toBe(50);
    expect(statsRes.body.data.onTimeCompletionRate).toBe(100);
  });

  test('idempotent migration assigns unowned legacy reminders to demo account safely', async () => {
    await Reminder.collection.insertOne({
      title: 'Legacy Unowned Reminder',
      dueDate: new Date(Date.now() + 86400000),
      status: 'pending',
      priority: 'medium',
      category: 'other',
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const firstRun = await migrate(process.env.MONGODB_URI);
    expect(firstRun.remindersUpdated.userIdAssigned).toBe(1);

    const secondRun = await migrate(process.env.MONGODB_URI);
    expect(secondRun.remindersUpdated.userIdAssigned).toBe(0);
  });
});