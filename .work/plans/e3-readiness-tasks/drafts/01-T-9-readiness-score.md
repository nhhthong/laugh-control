# T-9: Readiness checklist initialization, score calculation, and color coding (F3)

**Type:** feature
**Parent:** e3-readiness-tasks
**Tracker:** #16
**Requirements:** R2.1
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** src/readiness/score.js, src/index.js, src/ui/global-page.jsx, test/readiness.test.js
**Proof:** `npm test && forge lint` passes covering score calculation, color thresholds, and `getLaunchReadiness` resolver
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement readiness scoring (`F3`): initialize/sync required `ReadinessItem` entries per affected department using `ImpactItem`s and `Settings.checklistByDepartment`, compute per-department and overall readiness scores (`done / required`), assign color coding (`green`, `yellow`, `red`) from `tMinusDays` and `Settings.thresholds`, and expose `getLaunchReadiness` resolver + Readiness summary in `global-page.jsx`.

- [ ] `syncReadinessChecklist` creates required `ReadinessItem`s for affected departments without duplicating existing items
- [ ] `computeReadinessSummary` returns per-department scores, overall score (0–100%), and `green`/`yellow`/`red` color status
- [ ] `getLaunchReadiness` resolver wired in `src/index.js` and displayed in `global-page.jsx`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
