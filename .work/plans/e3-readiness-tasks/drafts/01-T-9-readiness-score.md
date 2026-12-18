# T-9: Readiness checklist initialization, score calculation, and color coding (F3)

**Type:** feature
**Parent:** e3-readiness-tasks
**Tracker:** #16
**Requirements:** R2.1
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** src/readiness/score.js, src/index.js, src/ui/global-page.jsx, test/readiness.test.js
**Proof:** `npm test && forge lint` passes covering score calculation, color thresholds, and `getLaunchReadiness` resolver
**Step:** review
**Base:** 3700dc4
**Baseline:**

**What to build:** Implement readiness scoring (`F3`): initialize/sync required `ReadinessItem` entries per affected department using `ImpactItem`s and `Settings.checklistByDepartment`, compute per-department and overall readiness scores (`done / required`), assign color coding (`green`, `yellow`, `red`) from `tMinusDays` and `Settings.thresholds`, and expose `getLaunchReadiness` resolver + Readiness summary in `global-page.jsx`.

- [x] `syncReadinessChecklist` creates required `ReadinessItem`s for affected departments without duplicating existing items
- [x] `computeReadinessSummary` returns per-department scores, overall score (0–100%), and `green`/`yellow`/`red` color status
- [x] `getLaunchReadiness` resolver wired in `src/index.js` and displayed in `global-page.jsx`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)
- Unit tests in `test/readiness.test.js` covering:
  - `computeColorStatus` for `totalRequired === 0`, `scorePercent === 100`, `tMinusDays === null`, and `green`/`yellow`/`red` threshold boundaries
  - `syncReadinessChecklist` initialization from `customerFacing` `ImpactItem`s, `Settings.checklistByDepartment`, `'Launch prep'` fallback, and idempotency preserving existing `done` items
  - `getLaunchReadiness` per-department and overall `done / required` score math, optional item exclusion, and threshold color assignment
  - Missing launch rejection and `resolverHandler` export

## Result
- Added `src/readiness/score.js` (`computeColorStatus`, `syncReadinessChecklist`, `computeReadinessSummary`, `getLaunchReadiness`)
- Wired `getLaunchReadiness` resolver with `launchId` validation in `src/index.js`
- Added `View Readiness` action and Readiness summary section in `src/ui/global-page.jsx`
- Added `test/readiness.test.js` and verified `npm test && forge lint` (49/49 tests pass, 0 lint issues)
