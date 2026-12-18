# T-3: Add E0 Confluence 401 spike check

**Type:** spike
**Parent:** e0-spike
**Tracker:** #4
**Requirements:** none
**Blocked by:** T-1
**Status:** ready
**New infrastructure:** Confluence Cloud (optional app compatibility)
**Files:** manifest.yml, src/spike/confluence-spike.js, test/confluence-spike.test.js
**Proof:** `npm test` passes covering 200 success and 401 fallback handling
**Step:**
**Base:**
**Baseline:**

**What to build:** Add a Confluence spike check (with Confluence declared as an optional app in `app.compatibility` if supported) to test whether calling Confluence from the Jira app hits 401 `scope does not match`, returning structured diagnostics so `O-2` can be decided after deploy.

- [ ] Spike runner attempts a Confluence space/page check `asApp()` and captures HTTP status (`200` vs `401`)
- [ ] Handles `401` or missing Confluence gracefully without crashing the app
- [ ] `npm test` passes tests for both success and 401/unavailable responses

## Test plan (added by /dev:implement-ticket)

## Result
