# T-6: Domain repositories for Launch, ImpactItem, ReadinessItem, and Asset

**Type:** task
**Parent:** e1-foundation
**Tracker:** #9
**Requirements:** none
**Blocked by:** T-5
**Status:** ready
**New infrastructure:** none
**Files:** src/storage/entities.js, test/entities.test.js
**Proof:** `npm test` passes covering CRUD, idempotent upserts, and per-launch queries
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement `@forge/kvs` repositories for `Launch`, `ImpactItem`, `ReadinessItem`, and `Asset` (matching Spec §2.5 fields), supporting idempotent upserts and listing by `launchId` so `e2-radar-impact`, `e3-readiness-tasks`, and `e5-assets` have a clean persistence boundary.

- [ ] `Launch` repository supports `upsertLaunch`, `getLaunch`, and `listLaunches` with `versionId`, `projectKey`, `name`, `releaseDate`, `status`, and `lastScannedAt`
- [ ] `ImpactItem`, `ReadinessItem`, and `Asset` repositories support idempotent upsert and `listByLaunch(launchId)`
- [ ] `npm test` passes unit tests for all 4 repositories using an in-memory KVS mock

## Test plan (added by /dev:implement-ticket)

## Result
