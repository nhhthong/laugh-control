# T-15: Rovo actions for launch status, missing items, task creation, and asset draft saving (F6)

**Type:** feature
**Parent:** e6-rovo-agent
**Tracker:** #28
**Requirements:** R4.2
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** manifest.yml, src/rovo/actions.js, src/index.js, test/rovo-actions.test.js
**Proof:** `npm test && forge lint` passes covering all 4 Rovo actions, launch resolution, and `manifest.yml` bindings
**Step:** review
**Base:** b01827f84547022aae01bc93b8fd0c9173d573ea
**Baseline:** 73/73 tests pass, `forge lint` 0 issues

**What to build:** Implement all 4 Rovo actions (`F6`, `R4.2`) in `src/rovo/actions.js`, `src/index.js`, and `manifest.yml`: `get-launch-status` (real readiness scores from `getLaunchReadiness`/`getReadinessBoard`), `list-missing-readiness` (incomplete `ReadinessItem`s filterable by `department`), `create-missing-gtm-tasks` (`createMissingGtmTasks`), and `save-asset-draft` (`updateAssetContent`).

- [x] `get-launch-status` resolves launch by `launchId` or `projectKey`/`versionName` (or returns board summary) with real readiness scores
- [x] `list-missing-readiness` returns incomplete `ReadinessItem`s (optionally filtered by `department`)
- [x] `create-missing-gtm-tasks` and `save-asset-draft` execute idempotent task creation and draft saving
- [x] All 4 `action` modules declared in `manifest.yml` and exported from `src/index.js`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/rovo-actions.test.js`:
  - `resolveLaunch` by `launchId`, `projectKey` + case-insensitive `versionName`, `versionName` alone, and `null` for missing/unspecified.
  - `handleGetLaunchStatus` returning `getLaunchReadiness` summary, `getReadinessBoard` summary when no launch specified, and `{ ok: false, message: 'Launch not found.' }` when specified launch is missing.
  - `handleListMissingReadiness` returning incomplete items (`status !== 'done'`), optional `department` filter, and missing launch handling.
  - `handleCreateMissingGtmTasks` idempotent Jira task creation via `createMissingGtmTasks` and missing launch handling.
  - `handleSaveAssetDraft` input validation (`type`, `content`), draft persistence via `updateAssetContent`, and missing launch handling.
  - `manifest.yml` bindings for all 4 `action` modules (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`), `rovo:agent` `launch-copilot-agent` actions list, `function` handlers, and `src/index.js` exports.
- `test/smoke.test.js`: updated `handleGetLaunchStatus` smoke test to pass mock `kvsImpl`.
- `npm test && forge lint` in worktree.

## Result

- Implemented `resolveLaunch`, `handleGetLaunchStatus`, `handleListMissingReadiness`, `handleCreateMissingGtmTasks`, and `handleSaveAssetDraft` in `src/rovo/actions.js`.
- Exported `getLaunchStatus`, `listMissingReadiness`, `createMissingGtmTasksAction`, and `saveAssetDraft` from `src/index.js`.
- Declared all 4 `action` modules and `function`s in `manifest.yml` and attached them to `launch-copilot-agent`.
- `npm test && forge lint`: 79/79 tests pass, 0 `forge lint` issues.
