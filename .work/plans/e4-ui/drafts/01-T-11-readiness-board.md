# T-11: Readiness Board global page with multi-launch matrix and states (F3, E4)

**Type:** feature
**Parent:** e4-ui
**Tracker:** #20
**Requirements:** R2.3
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** src/readiness/board.js, src/index.js, src/ui/global-page.jsx, test/board.test.js
**Proof:** `npm test && forge lint` passes covering multi-launch board aggregation and empty/error/loading states
**Step:**
**Base:**
**Baseline:**

**What to build:** Add `getReadinessBoard` resolver aggregating all tracked `Launch`es with per-department readiness scores, `T-minus` countdowns, and `green`/`yellow`/`red` color statuses, and upgrade `src/ui/global-page.jsx` into a Launch Control workspace with a Readiness Board overview, Launch Detail view, Settings, and explicit loading/empty/error states (`Spinner`, `SectionMessage`, `Lozenge`).

- [ ] `getReadinessBoard` returns `{ launches, departments }` with per-department scores and `green`/`yellow`/`red` statuses for every tracked launch
- [ ] `global-page.jsx` renders the Readiness Board with `T-minus`, per-department color lozenges, loading spinner, empty state, and error banner
- [ ] Launch Detail view supports selecting any launch from the board to inspect/toggle Impact and create/sync GTM tasks
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
