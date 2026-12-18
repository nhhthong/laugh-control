# T-2: Add E0 spike runner for version triggers and GTM business task creation

**Type:** spike
**Parent:** e0-spike
**Tracker:** #3
**Requirements:** none
**Blocked by:** T-1
**Status:** done
**New infrastructure:** none
**Files:** src/spike/jira-spike.js, src/triggers/version.js, src/index.js, src/ui/global-page.jsx, test/jira-spike.test.js, SPIKE-LC.md
**Proof:** `npm test` passes with mocked Jira API and trigger payload tests; `SPIKE-LC.md` checklist created
**Step:** deliver
**Base:** 55d2b24f5e9b36b6a369de8662cba8fd85106503
**Baseline:**

**What to build:** Add an invocable Jira spike runner that creates a test issue in the business project (`GTM`) using app permissions and records incoming version trigger payloads (`selfGenerated`, latency), plus `SPIKE-LC.md` to log live deploy verification results.

- [x] Spike runner creates a test issue in `GTM` via Jira REST API `asApp()` and returns the created issue key
- [x] Version trigger records `eventType`, `versionId`, `selfGenerated`, and timestamp for spike verification
- [x] `SPIKE-LC.md` documents the 6-point E0 spike checklist
- [x] `npm test` passes unit tests for GTM issue creation and trigger logging

## Test plan (added by /dev:implement-ticket)
- `test/jira-spike.test.js`: mocked `requestJira` tests for `createGtmSpikeTask` (201 success returning `issueKey`, 403 non-ok response, thrown network error) and in-memory storage tests for `recordVersionSpikeEvent`, `getVersionSpikeLog`, and `handleVersionEvent` with `spikeStorage` (including `selfGenerated: true`).
- `test/smoke.test.js`: existing manifest, version trigger, and Rovo action smoke tests.

## Result
- Implemented `src/spike/jira-spike.js` (`createGtmSpikeTask`, `recordVersionSpikeEvent`, `getVersionSpikeLog`), wired spike logging into `src/triggers/version.js` and `src/index.js` (`runGtmSpike`, `getVersionSpikeLog` resolvers), updated `src/ui/global-page.jsx`, and added `SPIKE-LC.md` with the 6-point E0 spike checklist (item 5 marked `SKIPPED (D-1)`).
- `npm test` passed 10/10 tests.
