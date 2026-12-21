# T-17: Idempotent demo data seeder and reset service (F10)

**Type:** feature
**Parent:** e8-demo-data
**Tracker:** #32
**Requirements:** R6.1
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** src/demo/seeder.js, src/index.js, test/demo-seeder.test.js
**Proof:** `npm test && forge lint` passes covering idempotent seed (no duplicates on repeat), idempotent reset, and resolver wiring
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement `seedDemoData` and `resetDemoData` in `src/demo/seeder.js` (`F10`, `R6.1`): idempotently create 2 demo Jira versions (`v2.4.0` at T+5d, `v2.5.0` at T+12d) and `lc-demo`-labeled engineering issues covering `customer-facing`, `pricing`, `breaking-change`, and `privacy` labels, populate Launch Control KVS state (`Launch`, `ImpactItem`, `ReadinessItem`, `Asset`), and cleanly remove all `lc-demo` issues and demo records on reset without error on repeat runs. Wire `seedDemoData` and `resetDemoData` resolvers in `src/index.js`.

- [ ] `seedDemoData` creates 2 demo versions and `lc-demo` issues idempotently (re-running creates 0 duplicates) and populates Launches, Impact, Readiness, and Assets
- [ ] `resetDemoData` deletes `lc-demo` Jira issues and demo KVS state cleanly (re-running when empty succeeds without error)
- [ ] `seedDemoData` and `resetDemoData` resolvers wired in `src/index.js`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
