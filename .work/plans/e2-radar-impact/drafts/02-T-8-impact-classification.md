# T-8: Deterministic impact classification rules and manual override (F2, D-1)

**Type:** feature
**Parent:** e2-radar-impact
**Tracker:** #13
**Requirements:** R1.2, R1.3
**Blocked by:** T-7
**Status:** ready
**New infrastructure:** none
**Files:** src/radar/impact.js, src/index.js, src/ui/global-page.jsx, test/impact.test.js
**Proof:** `npm test && forge lint` passes covering rule matching, `manual` override preservation on re-scan, and resolver round-trip
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement deterministic impact classification (`F2`, `D-1` no-LLM): fetch issues in a Launch's fix version, classify `customerFacing` and affected `departments` via issue type, labels (`customer-facing`, `pricing`, `breaking-change`, `privacy`), components, and keywords, persist `ImpactItem`s (`source: 'rule'`), preserve `source: 'manual'` overrides on re-scan, and expose `scanLaunchImpact` / `listLaunchImpact` / `setImpactOverride` resolvers + Impact toggle UI in `global-page.jsx`.

- [ ] Rule classifier maps issue type, labels (`customer-facing`, `pricing`, `breaking-change`, `privacy`), components, and keywords to `customerFacing` + `departments[]`
- [ ] Re-scanning preserves existing `ImpactItem` entries with `source: 'manual'`
- [ ] `scanLaunchImpact`, `listLaunchImpact`, and `setImpactOverride` resolvers wired in `src/index.js` and accessible in `global-page.jsx`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
