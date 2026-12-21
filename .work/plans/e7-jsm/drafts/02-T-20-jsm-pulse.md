# T-20: Post-launch 7-day JSM ticket pulse vs 14-day baseline and alert (F9)

**Type:** feature
**Parent:** e7-jsm
**Tracker:** #37
**Requirements:** R5.2
**Blocked by:** T-19
**Status:** ready
**New infrastructure:** none
**Files:** src/storage/entities.js, src/jsm/pulse.js, src/index.js, src/ui/global-page.jsx, test/jsm-pulse.test.js
**Proof:** `npm test && forge lint` passes covering 7-day vs 14-day baseline pulse calculation, alert threshold, and graceful JSM-absent fallback
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement `F9` (`R5.2`): add `PulseSnapshot` repository to `src/storage/entities.js`, build `src/jsm/pulse.js` to compare 7-day post-release JSM ticket volume against the 14-day pre-release baseline and flag spike alerts (graceful `unavailable` fallback when JSM is absent per `R0.7`), wire `getLaunchPulse` / `refreshLaunchPulse` resolvers and `dailyScan` hook in `src/index.js`, and render the `Post-Launch Pulse` panel in `src/ui/global-page.jsx`.

- [ ] `PulseSnapshot` repository supports idempotent upsert, `listPulseSnapshots(launchId)`, and cleanup in `deleteLaunch`
- [ ] `computePostLaunchPulse` compares 7-day post-release JSM ticket counts against 14-day baseline, sets spike `alert`, and degrades gracefully when JSM is absent
- [ ] `getLaunchPulse` and `refreshLaunchPulse` resolvers wired in `src/index.js`, hooked into `dailyScan`, and rendered in `global-page.jsx`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
