# T-7: Release radar scanner, version triggers, and scheduled trigger (F1)

**Type:** feature
**Parent:** e2-radar-impact
**Tracker:** #12
**Requirements:** R1.1
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** scheduledTrigger
**Files:** manifest.yml, src/radar/scanner.js, src/triggers/version.js, src/index.js, src/ui/global-page.jsx, test/radar.test.js
**Proof:** `npm test && forge lint` passes covering lookahead window filtering, T-minus calculation, trigger-to-scan wiring, and `checkNow` resolver
**Step:** review
**Base:** f59d6d6
**Baseline:** 32 tests passing, `forge lint` 0 issues

**What to build:** Implement the Release Radar (`F1`): scan Jira versions in `Settings.watchedProjects` within `lookaheadDays`, compute `T-minus` days and `Launch` status (`upcoming`/`released`/`archived`), persist via `upsertLaunch`, wire `versionTrigger` + `scheduledTrigger` (daily) in `manifest.yml`, and expose `checkNow` + `listLaunches` resolvers with a Launch Radar list & "Check now" button in `global-page.jsx`.

- [x] `scanWatchedProjects` fetches versions for `Settings.watchedProjects` and upserts `Launch` records within `lookaheadDays` (plus released versions)
- [x] `versionTrigger` calls scan for non-`selfGenerated` watched-project events; `scheduledTrigger` declared in `manifest.yml` (`interval: day`)
- [x] `checkNow` and `listLaunches` resolvers wired in `src/index.js` and rendered with a "Check now" button in `global-page.jsx`
- [x] `npm test` and `forge lint` pass with 0 errors and 0 warnings

## Test plan (added by /dev:implement-ticket)
- Unit tests in `test/radar.test.js` for `computeTMinusDays`, `classifyVersionStatus`, `scanWatchedProjects` (window filtering, released/archived versions, per-project HTTP/network error handling), `handleVersionEvent` (`scanOnMatch` integration), and `manifest.yml` `scheduledTrigger` declaration.
- Run `npm test && forge lint` in worktree.

## Result
- Added `src/radar/scanner.js` (`computeTMinusDays`, `classifyVersionStatus`, `scanWatchedProjects`).
- Updated `src/triggers/version.js` to invoke `options.scanOnMatch` on matched watched-project events.
- Updated `manifest.yml` with `scheduledTrigger` (`daily-radar-scan`, `daily-scan-fn`, `interval: day`).
- Updated `src/index.js` with `dailyScan`, `versionTrigger` scan wiring, and `checkNow` + `listLaunches` resolvers.
- Updated `src/ui/global-page.jsx` with the Release Radar section, "Check now" button, and discovered launches list.
- `npm test && forge lint`: 38 tests passing (0 failed), `forge lint` No issues found.
