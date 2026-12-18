# T-10: Idempotent GTM business task creation, issue links, and status sync (F4)

**Type:** feature
**Parent:** e3-readiness-tasks
**Tracker:** #17
**Requirements:** R2.2
**Blocked by:** T-9
**Status:** ready
**New infrastructure:** none
**Files:** src/readiness/tasks.js, src/index.js, src/ui/global-page.jsx, test/tasks.test.js
**Proof:** `npm test && forge lint` passes covering idempotent task creation, issue linking, and Jira status sync
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement idempotent GTM task creation and status sync (`F4`): create Jira tasks in `Settings.gtmProjectKey` for `ReadinessItem`s without `gtmIssueKey`, link them to customer-facing source issues, never duplicate on re-run, sync `ReadinessItem.status` from Jira task status (`todo`/`in-progress`/`done`), and expose `createGtmTasks` + `syncGtmTasks` resolvers & UI buttons in `global-page.jsx`.

- [ ] `createMissingGtmTasks` creates Jira tasks only for `ReadinessItem`s lacking `gtmIssueKey` and links source issues
- [ ] Re-running `createMissingGtmTasks` is idempotent (0 duplicate tasks created)
- [ ] `syncGtmTaskStatuses` fetches Jira task statuses and updates `ReadinessItem.status` (`todo`, `in-progress`, `done`)
- [ ] `createGtmTasks` and `syncGtmTasks` resolvers wired in `src/index.js` and `global-page.jsx`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
