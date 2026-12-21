# T-17: Idempotent demo data seeder and reset service (F10)

**Type:** feature
**Parent:** e8-demo-data
**Tracker:** #32
**Requirements:** R6.1
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** src/demo/seeder.js, src/index.js, test/demo-seeder.test.js
**Proof:** `npm test && forge lint` passes covering idempotent seed (no duplicates on repeat), idempotent reset, and resolver wiring
**Step:** review
**Base:** cf3f39e
**Baseline:** 81 pass, 0 fail

**What to build:** Implement `seedDemoData` and `resetDemoData` in `src/demo/seeder.js` (`F10`, `R6.1`): idempotently create 2 demo Jira versions (`v2.4.0` at T+5d, `v2.5.0` at T+12d) and `lc-demo`-labeled engineering issues covering `customer-facing`, `pricing`, `breaking-change`, and `privacy` labels, populate Launch Control KVS state (`Launch`, `ImpactItem`, `ReadinessItem`, `Asset`), and cleanly remove all `lc-demo` issues and demo records on reset without error on repeat runs. Wire `seedDemoData` and `resetDemoData` resolvers in `src/index.js`.

- [x] `seedDemoData` creates 2 demo versions and `lc-demo` issues idempotently (re-running creates 0 duplicates) and populates Launches, Impact, Readiness, and Assets
- [x] `resetDemoData` deletes `lc-demo` Jira issues and demo KVS state cleanly (re-running when empty succeeds without error)
- [x] `seedDemoData` and `resetDemoData` resolvers wired in `src/index.js`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

1. `resolveTargetProject` falls back from explicit `projectKey` -> `Settings.watchedProjects` -> `/rest/api/3/project/search?maxResults=5`, falls back `gtmProjectKey` to resolved project key on single-project sites, and throws a clear error when no accessible project exists.
2. `seedDemoData` first run creates `v2.4.0` (T+5d) and `v2.5.0` (T+12d), 5 `lc-demo` issues covering `customer-facing`, `pricing`, `breaking-change`, `privacy`, updates Settings, populates Launches, ImpactItems (all 5 departments), ReadinessItems, and Assets (including `legal-note`), and persists `demo:seed-meta`.
3. `seedDemoData` second run is idempotent: 0 duplicate versions, 0 duplicate issues, stable KVS counts.
4. `resetDemoData` deletes `lc-demo` issues, demo versions, and demo KVS launch/entity records while preserving non-demo launches; second `resetDemoData` succeeds with empty result lists and 0 errors.
5. `resolverHandler` wires `seedDemoData` and `resetDemoData` and does not forward `kvsImpl` or `requestJira` from `payload`.

## Result

Implemented `src/demo/seeder.js`, wired `seedDemoData` and `resetDemoData` resolvers in `src/index.js`, and added unit tests in `test/demo-seeder.test.js`. Verified with `npm test && forge lint` (85/85 passing, 0 lint issues).
