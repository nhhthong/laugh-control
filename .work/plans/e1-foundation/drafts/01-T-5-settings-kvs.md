# T-5: Settings storage with @forge/kvs and Settings UI panel

**Type:** feature
**Parent:** e1-foundation
**Tracker:** #8
**Requirements:** R1.4
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** @forge/kvs
**Files:** package.json, package-lock.json, src/storage/settings.js, src/spike/jira-spike.js, src/index.js, src/ui/global-page.jsx, test/settings.test.js
**Proof:** `npm test && forge lint` passes with 0 errors and 0 `deprecated-api-storage` warnings
**Step:** review
**Base:** 024e324
**Baseline:**

**What to build:** Implement `Settings` persistence using `@forge/kvs` (replacing deprecated `@forge/api` `storage` in `src/index.js` and `src/spike/jira-spike.js`), with validated defaults (`gtmProjectKey: 'GTM'`, 5 default departments per `D-3`, `lookaheadDays: 14`, day thresholds, and default checklist items), plus `getSettings` / `saveSettings` resolvers and a Settings form in `global-page.jsx`.

- [x] `@forge/kvs` installed and used for Settings and spike log storage (0 `deprecated-api-storage` warnings in `forge lint`)
- [x] `getSettings` returns defaults (`support`, `sales`, `marketing`, `docs`, `legal` per `D-3`) when unconfigured
- [x] `saveSettings` validates and persists `watchedProjects`, `gtmProjectKey`, `departments`, `checklistByDepartment`, `lookaheadDays`, and `thresholds`
- [x] `global-page.jsx` exposes `getSettings` / `saveSettings` UI controls wired to resolvers
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)
- `test/settings.test.js`: unit tests for `getSettings` defaults (`D-3`), partial merge, `saveSettings` validation/normalization, round-trip persistence with in-memory KVS mock, and rejection of invalid inputs.
- `test/jira-spike.test.js`: existing spike storage and trigger tests using injected memory storage.
- `npm test && forge lint`: full unit test suite and Forge manifest/code lint verification.

## Result
- `npm test`: 27 passed, 0 failed.
- `forge lint`: No issues found (0 errors, 0 `deprecated-api-storage` warnings).
