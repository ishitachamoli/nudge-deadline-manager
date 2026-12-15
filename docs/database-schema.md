# Nudge Database Schema & Persistence Architecture

## Overview

Nudge uses MongoDB with Mongoose ODM across both the Express API server (`server/`) and the background notification engine (`scheduler/`). Both processes share the exact same `MONGODB_URI` configured in the root `.env` file so reminders, user accounts, and notification logs persist across restarts.

- **Production / Demo Persistence:** Local MongoDB (`mongodb://127.0.0.1:27017/nudge`) or MongoDB Atlas URI in `.env`
- **Automated Tests:** Ephemeral `mongodb-memory-server` instances isolated per test suite

---

## Collections

### 1. `users` (`server/src/models/User.js`)

| Field | Type | Constraints & Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key (serialized as `id`) |
| `name` | `String` | Required, trimmed, 2–100 chars |
| `email` | `String` | Required, unique, normalized lowercase, indexed |
| `passwordHash` | `String` | Required, `bcryptjs` hash (12 salt rounds), `select: false`, stripped from JSON output |
| `createdAt` / `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |

---

### 2. `reminders` (`server/src/models/Reminder.js`)

| Field | Type | Constraints & Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key (serialized as `id`) |
| `userId` | `ObjectId` (ref `User`) | Required, indexed; server-assigned from authenticated JWT session |
| `title` | `String` | Required, 1–200 chars |
| `description` | `String` | Optional, max 2000 chars, default `""` |
| `category` | `String` | Enum: `personal`, `work`, `study`, `health`, `other` |
| `dueDate` | `Date` | Required, stored in UTC |
| `timezone` | `String` | Validated IANA timezone identifier, default `'UTC'` |
| `priority` | `String` | Enum: `low`, `medium`, `high` |
| `status` | `String` | Enum: `pending`, `completed`, `cancelled` |
| `estimatedMinutes` | `Number \| null` | Positive integer remaining effort in minutes (`null` = unknown) |
| `completedAt` | `Date \| null` | Server timestamp set on completion; reset to `null` if reopened/rescheduled |
| `remindBeforeMinutes` | `Number[]` | Unique non-negative integer offsets in minutes; default `[1440, 120, 0]` |

**Indexes:**
- `{ userId: 1, status: 1, dueDate: 1 }` — Owner-scoped dashboard & feasibility queries
- `{ userId: 1, status: 1, priority: 1, dueDate: 1 }` — Owner-scoped priority filtering
- `{ userId: 1, status: 1, category: 1, dueDate: 1 }` — Owner-scoped category filtering
- `{ userId: 1, createdAt: -1 }` — Owner-scoped recent sorting
- `{ status: 1, dueDate: 1 }` — Global background scheduler polling

---

### 3. `notificationlogs` (`server/src/models/NotificationLog.js`)

| Field | Type | Constraints & Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary key |
| `userId` | `ObjectId` (ref `User`) | Indexed owner reference |
| `reminderId` | `ObjectId` (ref `Reminder`) | Required, indexed |
| `scheduledAt` | `Date` | Required scheduled delivery timestamp |
| `attemptedAt` | `Date \| null` | Last delivery attempt timestamp |
| `status` | `String` | Enum: `pending`, `sent`, `failed`, `cancelled` |
| `attemptCount` | `Number` | Bounded `0..MAX_RETRY_ATTEMPTS` (3) |
| `idempotencyKey` | `String` | Required, unique index preventing duplicate event creation |
| `nextRetryAt` | `Date \| null` | Exponential backoff retry timestamp |

**Indexes:**
- `{ idempotencyKey: 1 }` (`unique: true`) — Logical deduplication lock
- `{ userId: 1, createdAt: -1 }` — Owner-scoped notification history
- `{ status: 1, nextRetryAt: 1 }` — Retry worker polling
- `{ reminderId: 1, status: 1 }` — Cancellation on completion/reschedule

---

## Deadline Feasibility Algorithm (`server/src/services/feasibility-service.js`)

- **Strategy:** Earliest Deadline First (EDF) ordering followed by a single cumulative workload scan.
- **Complexity:** $O(n \log n)$ time to sort $n$ future pending tasks by `dueDate` + $O(n)$ linear scan; $O(n)$ auxiliary space.
- **Model Assumptions:** Single user, all pending tasks available immediately, divisible effort, independent tasks, and daily working capacity (`dailyCapacityMinutes`, default `240`) distributed uniformly over elapsed time until each deadline.
- **Edge Cases:** Already-overdue tasks are counted separately (`overdueCount`); proven overload returns `feasible: false` even if other tasks have unknown duration, whereas unknown effort without proven overload returns `feasible: null` (indeterminate).