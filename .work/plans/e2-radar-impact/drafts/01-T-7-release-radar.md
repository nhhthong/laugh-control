# T-7: Release radar scanner, version triggers, and scheduled trigger (F1)

**Type:** feature
**Parent:** e2-radar-impact
**Tracker:** #12
**Requirements:** R1.1
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** scheduledTrigger
**Files:** manifest.yml, src/radar/scanner.js, src/triggers/version.js, src/index.js, src/ui/global-page.jsx, test/radar.test.js
**Proof:** `npm test && forge lint` passes covering lookahead window filtering, T-minus calculation, trigger-to-scan wiring, and `checkNow` resolver
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement the Release Radar (`F1`): scan Jira versions in `Settings.watchedProjects` within `lookaheadDays`, compute `T-minus` days and `Launch` status (`upcoming`/`released`/`archived`), persist via `upsertLaunch`, wire `versionTrigger` + `scheduledTrigger` (daily) in `manifest.yml`, and expose `checkNow` + `listLaunches` resolvers with a Launch Radar list & "Check now" button in `global-page.jsx`.

- [ ] `scanWatchedProjects` fetches versions for `Settings.watchedProjects` and upserts `Launch` records within `lookaheadDays` (plus released versions)
- [ ] `versionTrigger` calls scan for non-`selfGenerated` watched-project events; `scheduledTrigger` declared in `manifest.yml` (`interval: day`)
- [ ] `checkNow` and `listLaunches` resolvers wired in `src/index.js` and rendered with a "Check now" button in `global-page.jsx`
- [ ] `npm test` and `forge lint` pass with 0 errors and 0 warnings

## Test plan (added by /dev:implement-ticket)

## Result
