# T-15: Rovo actions for launch status, missing items, task creation, and asset draft saving (F6)

**Type:** feature
**Parent:** e6-rovo-agent
**Tracker:** #28
**Requirements:** R4.2
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** manifest.yml, src/rovo/actions.js, src/index.js, test/rovo-actions.test.js
**Proof:** `npm test && forge lint` passes covering all 4 Rovo actions, launch resolution, and `manifest.yml` bindings
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement all 4 Rovo actions (`F6`, `R4.2`) in `src/rovo/actions.js`, `src/index.js`, and `manifest.yml`: `get-launch-status` (real readiness scores from `getLaunchReadiness`/`getReadinessBoard`), `list-missing-readiness` (incomplete `ReadinessItem`s filterable by `department`), `create-missing-gtm-tasks` (`createMissingGtmTasks`), and `save-asset-draft` (`updateAssetContent`).

- [ ] `get-launch-status` resolves launch by `launchId` or `projectKey`/`versionName` (or returns board summary) with real readiness scores
- [ ] `list-missing-readiness` returns incomplete `ReadinessItem`s (optionally filtered by `department`)
- [ ] `create-missing-gtm-tasks` and `save-asset-draft` execute idempotent task creation and draft saving
- [ ] All 4 `action` modules declared in `manifest.yml` and exported from `src/index.js`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
