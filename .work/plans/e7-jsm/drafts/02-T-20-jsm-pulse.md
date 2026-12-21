# T-20: Post-launch 7-day JSM ticket pulse vs 14-day baseline and alert (F9)

**Type:** feature
**Parent:** e7-jsm
**Tracker:** #37
**Requirements:** R5.2
**Blocked by:** T-19
**Status:** done
**New infrastructure:** none
**Files:** src/storage/entities.js, src/jsm/pulse.js, src/index.js, src/ui/global-page.jsx, test/jsm-pulse.test.js
**Proof:** `npm test && forge lint` passes covering 7-day vs 14-day baseline pulse calculation, alert threshold, and graceful JSM-absent fallback
**Step:** review
**Base:** 5cbf96f0e212ab336e7a24c7d4e8f262709d45bc
**Baseline:**

**What to build:** Implement `F9` (`R5.2`): add `PulseSnapshot` repository to `src/storage/entities.js`, build `src/jsm/pulse.js` to compare 7-day post-release JSM ticket volume against the 14-day pre-release baseline and flag spike alerts (graceful `unavailable` fallback when JSM is absent per `R0.7`), wire `getLaunchPulse` / `refreshLaunchPulse` resolvers and `dailyScan` hook in `src/index.js`, and render the `Post-Launch Pulse` panel in `src/ui/global-page.jsx`.

- [x] `PulseSnapshot` repository supports idempotent upsert, `listPulseSnapshots(launchId)`, and cleanup in `deleteLaunch`
- [x] `computePostLaunchPulse` compares 7-day post-release JSM ticket counts against 14-day baseline, sets spike `alert`, and degrades gracefully when JSM is absent
- [x] `getLaunchPulse` and `refreshLaunchPulse` resolvers wired in `src/index.js`, hooked into `dailyScan`, and rendered in `global-page.jsx`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/jsm-pulse.test.js`:
  - `PulseSnapshot` repository: idempotent upsert by `date` (`YYYY-MM-DD`), listing, field validation, and `deleteLaunch` cleanup of `pulse-snapshot` keys/index.
  - `evaluatePulseSpike`: verifies `POST_WINDOW_DAYS = 7`, `BASELINE_WINDOW_DAYS = 14`, `SPIKE_RATIO_THRESHOLD = 1.5`, `MIN_ALERT_TICKETS = 3`, spike alert, normal volume, below-minimum ticket count, and zero-baseline edge cases.
  - `computePostLaunchPulse`: missing launch rejection, mocked `/rest/servicedeskapi/servicedesk` + `/rest/api/3/search/jql` 7d vs 14d counts and snapshot persistence, and graceful `unavailable` fallback on 403/404/network error (`R0.7`).
  - `runDailyPulseScan`: scans only `status === 'released'` launches and handles errors/unavailability gracefully.
  - `resolverHandler`: input validation for `getLaunchPulse` and `refreshLaunchPulse`.

## Result

- `npm test && forge lint`: 98/98 tests passed (0 failed), `forge lint` reported `No issues found.`
