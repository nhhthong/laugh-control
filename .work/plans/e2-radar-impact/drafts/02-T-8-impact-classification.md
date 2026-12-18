# T-8: Deterministic impact classification rules and manual override (F2, D-1)

**Type:** feature
**Parent:** e2-radar-impact
**Tracker:** #13
**Requirements:** R1.2, R1.3
**Blocked by:** T-7
**Status:** done
**New infrastructure:** none
**Files:** src/radar/impact.js, src/index.js, src/ui/global-page.jsx, test/impact.test.js
**Proof:** `npm test && forge lint` passes covering rule matching, `manual` override preservation on re-scan, and resolver round-trip
**Step:** deliver
**Base:**
**Baseline:**

**What to build:** Implement deterministic impact classification (`F2`, `D-1` no-LLM): fetch issues in a Launch's fix version, classify `customerFacing` and affected `departments` via issue type, labels (`customer-facing`, `pricing`, `breaking-change`, `privacy`), components, and keywords, persist `ImpactItem`s (`source: 'rule'`), preserve `source: 'manual'` overrides on re-scan, and expose `scanLaunchImpact` / `listLaunchImpact` / `setImpactOverride` resolvers + Impact toggle UI in `global-page.jsx`.

- [x] Rule classifier maps issue type, labels (`customer-facing`, `pricing`, `breaking-change`, `privacy`), components, and keywords to `customerFacing` + `departments[]`
- [x] Re-scanning preserves existing `ImpactItem` entries with `source: 'manual'`
- [x] `scanLaunchImpact`, `listLaunchImpact`, and `setImpactOverride` resolvers wired in `src/index.js` and accessible in `global-page.jsx`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/impact.test.js`: unit tests for label rules (`customer-facing`, `pricing`, `breaking-change`, `privacy`), issue type rules (`Story`, `Feature`, `New Feature`, `Improvement`, `Bug`), component/summary/ADF description keywords, `allowedDepartments` filtering, `scanLaunchImpact` JQL query and `manual` override preservation on re-scan, `setImpactOverride` manual upsert, and missing-launch / Jira HTTP error handling.
- `npm test && forge lint` in worktree.

## Result

Implemented deterministic impact classification in `src/radar/impact.js`, wired `scanLaunchImpact`, `listLaunchImpact`, and `setImpactOverride` in `src/index.js`, added Impact Classification scan/view/toggle UI in `src/ui/global-page.jsx`, and added `test/impact.test.js`. `npm test && forge lint` passed (44/44 tests, 0 lint issues).
