# T-10: Idempotent GTM business task creation, issue links, and status sync (F4)

**Type:** feature
**Parent:** e3-readiness-tasks
**Tracker:** #17
**Requirements:** R2.2
**Blocked by:** T-9
**Status:** done
**New infrastructure:** none
**Files:** src/readiness/tasks.js, src/index.js, src/ui/global-page.jsx, test/tasks.test.js
**Proof:** `npm test && forge lint` passes covering idempotent task creation, issue linking, and Jira status sync
**Step:** deliver
**Base:** 0b0491c
**Baseline:**

**What to build:** Implement idempotent GTM task creation and status sync (`F4`): create Jira tasks in `Settings.gtmProjectKey` for `ReadinessItem`s without `gtmIssueKey`, link them to customer-facing source issues, never duplicate on re-run, sync `ReadinessItem.status` from Jira task status (`todo`/`in-progress`/`done`), and expose `createGtmTasks` + `syncGtmTasks` resolvers & UI buttons in `global-page.jsx`.

- [x] `createMissingGtmTasks` creates Jira tasks only for `ReadinessItem`s lacking `gtmIssueKey` and links source issues
- [x] Re-running `createMissingGtmTasks` is idempotent (0 duplicate tasks created)
- [x] `syncGtmTaskStatuses` fetches Jira task statuses and updates `ReadinessItem.status` (`todo`, `in-progress`, `done`)
- [x] `createGtmTasks` and `syncGtmTasks` resolvers wired in `src/index.js` and `global-page.jsx`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)
- `test/tasks.test.js`:
  - `mapJiraStatusToReadiness` maps `done`, `indeterminate`, and fallback statuses (`todo`/`in-progress`/`done`).
  - `createMissingGtmTasks` creates Jira tasks in `Settings.gtmProjectKey` with `[launch.name] department: taskType` summary, `['launch-control', department]` labels, and ADF description listing customer-facing source issues, persists `gtmIssueKey`, links `Relates` to customer-facing source issues, and skips existing items on re-run (0 duplicates).
  - `createMissingGtmTasks` ignores `issueLink` errors gracefully and records issue creation HTTP failures without aborting remaining items.
  - `syncGtmTaskStatuses` fetches `/rest/api/3/issue/${gtmIssueKey}?fields=status`, updates `ReadinessItem.status` when changed, ignores items without `gtmIssueKey`, and records per-issue HTTP errors.
  - Missing launch rejection and resolver wiring check.

## Result
- Implemented `src/readiness/tasks.js` (`createMissingGtmTasks`, `mapJiraStatusToReadiness`, `syncGtmTaskStatuses`).
- Wired `createGtmTasks` and `syncGtmTasks` resolvers in `src/index.js` and added `Create GTM Tasks` / `Sync GTM Statuses` buttons in `src/ui/global-page.jsx`.
- `npm test && forge lint` passed (54/54 tests pass, 0 lint issues).
