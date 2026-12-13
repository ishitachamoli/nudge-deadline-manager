# Smart Action Centre integration patch

This patch connects the existing Smart Action Centre UI to working backend endpoints.

## Included
- `GET /api/reminders/feasibility?dailyCapacityMinutes=240`
- `GET /api/reminders/recommendations?dailyCapacityMinutes=240`
- Route registration before the dynamic `/:id` route.
- Reminder schema fields: `estimatedMinutes`, `remindBeforeMinutes`, `completedAt`.
- Zod validation for the new reminder fields and capacity query.
- Feasibility summary: `feasible`, `firstConflictAt`, `excessMinutes`, `unknownEffortCount`, `overdueCount`.
- Server-ranked recommendations with score, risk level, reason, and effortUnknown.
- Frontend fetches feasibility and recommendations together and passes recommendations to SmartActionCenter.
- Completion timestamp set on complete; cleared when a completed reminder is rescheduled.

## Validation status
- Edited backend JavaScript files passed `node --check`.
- Frontend production build could not be run in this review container because the uploaded archive did not include installed Vite packages. Run `npm install` from the project root, then `npm run build --workspace client`.

## Note
The uploaded backend has no authentication/user ownership middleware. These endpoints therefore operate on the same reminder collection as the existing list endpoint; they do not introduce user isolation. The recommendation score is a local heuristic based on deadline urgency, priority, and estimated effort, not a teammate's separate scoring service.
