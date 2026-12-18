# T-11: Readiness Board global page with multi-launch matrix and states (F3, E4)

**Type:** feature
**Parent:** e4-ui
**Tracker:** #20
**Requirements:** R2.3
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** src/readiness/board.js, src/index.js, src/ui/global-page.jsx, test/board.test.js
**Proof:** `npm test && forge lint` passes covering multi-launch board aggregation and empty/error/loading states
**Step:** review
**Base:** dce3a76
**Baseline:**

**What to build:** Add `getReadinessBoard` resolver aggregating all tracked `Launch`es with per-department readiness scores, `T-minus` countdowns, and `green`/`yellow`/`red` color statuses, and upgrade `src/ui/global-page.jsx` into a Launch Control workspace with a Readiness Board overview, Launch Detail view, Settings, and explicit loading/empty/error states (`Spinner`, `SectionMessage`, `Lozenge`).

- [x] `getReadinessBoard` returns `{ launches, departments }` with per-department scores and `green`/`yellow`/`red` statuses for every tracked launch
- [x] `global-page.jsx` renders the Readiness Board with `T-minus`, per-department color lozenges, loading spinner, empty state, and error banner
- [x] Launch Detail view supports selecting any launch from the board to inspect/toggle Impact and create/sync GTM tasks
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/board.test.js`:
  - `getReadinessBoard` returns default departments and empty `launches` array when no launches exist.
  - `getReadinessBoard` sorts launches (upcoming soonest first, undated upcoming next, then released) and computes per-department & overall scores, `tMinusDays`, and `green`/`yellow`/`red` color statuses.
  - `resolverHandler` invokes `getReadinessBoard` with mocked KVS.
- `npm test && forge lint` in worktree verifies all 57 unit tests and Forge UI Kit / manifest lint pass with 0 errors.

## Result

- Added `src/readiness/board.js` exporting `getReadinessBoard(kvsImpl, now)`.
- Wired `getReadinessBoard` into `resolverHandler` in `src/index.js`.
- Upgraded `src/ui/global-page.jsx` to a 4-tab Launch Control workspace (`Readiness Board`, `Launch Detail`, `Settings`, `E0 Spike`) using `@forge/react` `Tabs`, `DynamicTable`, `Lozenge`, `Spinner`, and `SectionMessage`.
- Added `test/board.test.js` (3 tests); `npm test && forge lint` passed (57/57 tests pass, 0 lint issues).
