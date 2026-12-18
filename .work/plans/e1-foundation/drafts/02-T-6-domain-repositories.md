# T-6: Domain repositories for Launch, ImpactItem, ReadinessItem, and Asset

**Type:** task
**Parent:** e1-foundation
**Tracker:** #9
**Requirements:** none
**Blocked by:** T-5
**Status:** done
**New infrastructure:** none
**Files:** src/storage/entities.js, test/entities.test.js
**Proof:** `npm test` passes covering CRUD, idempotent upserts, and per-launch queries
**Step:** review
**Base:** feature/e1-foundation_7_kvs-settings
**Baseline:** 409b147584a660472b4c75caf8ceeb4a9c4c9d94

**What to build:** Implement `@forge/kvs` repositories for `Launch`, `ImpactItem`, `ReadinessItem`, and `Asset` (matching Spec §2.5 fields), supporting idempotent upserts and listing by `launchId` so `e2-radar-impact`, `e3-readiness-tasks`, and `e5-assets` have a clean persistence boundary.

- [x] `Launch` repository supports `upsertLaunch`, `getLaunch`, and `listLaunches` with `versionId`, `projectKey`, `name`, `releaseDate`, `status`, and `lastScannedAt`
- [x] `ImpactItem`, `ReadinessItem`, and `Asset` repositories support idempotent upsert and `listByLaunch(launchId)`
- [x] `npm test` passes unit tests for all 4 repositories using an in-memory KVS mock

## Test plan (added by /dev:implement-ticket)
- Unit tests in `test/entities.test.js` using an in-memory `@forge/kvs` mock:
  - `Launch`: `upsertLaunch`, `getLaunch`, `listLaunches`, idempotent updates without duplicate index entries.
  - `ImpactItem`, `ReadinessItem`, `Asset`: idempotent upserts by composite identity keys (`issueKey`, `department:taskType`, `type`) and per-launch isolation via `listImpactItems`, `listReadinessItems`, `listAssets`.
  - Input validation for missing required keys and invalid enum values.
- Run `npm test && forge lint` in worktree.

## Result
- Added `src/storage/entities.js` with `Launch` repository and a shared `createScopedLaunchRepository` helper backing `ImpactItem`, `ReadinessItem`, and `Asset` repositories.
- Added `test/entities.test.js` (5 new tests; 32/32 tests passing) and verified `forge lint` reports 0 issues.
