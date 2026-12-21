# T-18: Demo Data Seed and Reset UI controls in Global Page (F10)

**Type:** feature
**Parent:** e8-demo-data
**Tracker:** #33
**Requirements:** R6.1
**Blocked by:** T-17
**Status:** done
**New infrastructure:** none
**Files:** src/ui/global-page.jsx, test/demo-seeder.test.js
**Proof:** `npm test && forge lint` passes and `DEMO_RESOLVERS` are wired in `global-page.jsx`
**Step:** review
**Base:** 79404c5
**Baseline:**

**What to build:** Add `Seed Demo Data` and `Reset Demo Data` buttons to `src/ui/global-page.jsx` (accessible both from the empty `Readiness Board` state and the `Settings` tab), wired to `seedDemoData` and `resetDemoData` resolvers, automatically refreshing the Readiness Board and Settings after completion and showing loading/success/error states.

- [x] `Seed Demo Data` and `Reset Demo Data` buttons rendered in `global-page.jsx` with loading/error/success feedback
- [x] Completing seed or reset automatically refreshes the Readiness Board and Settings state
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- Verify `DEMO_RESOLVERS` export in `src/ui/global-page.jsx` maps `seedDemoData` and `resetDemoData` to their resolver names.
- Verify `handleSeedDemo` and `handleResetDemo` invoke `DEMO_RESOLVERS.*` and refresh both `refreshBoard()` and `refreshSettings()`.
- Verify `Seed Demo Data`, `Reset Demo Data`, and `Demo Data (F10)` UI controls are rendered in `src/ui/global-page.jsx`.
- Run `npm test && forge lint` and confirm 0 failures and 0 lint issues.

## Result

- Added `DEMO_RESOLVERS`, extracted `refreshSettings`, and wired `handleSeedDemo` / `handleResetDemo` with loading/error/success feedback in `src/ui/global-page.jsx` (both empty Readiness Board state and Settings `Demo Data (F10)` section).
- Added UI wiring test in `test/demo-seeder.test.js`.
- Verified `npm test && forge lint`: 86/86 tests pass, `No issues found.`
- Commit: `a54b036735ccf97203a48e1032eac030de7654c2` (`feat(demo): add Seed and Reset Demo Data UI controls`).
