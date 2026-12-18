# T-2: Add E0 spike runner for version triggers and GTM business task creation

**Type:** spike
**Parent:** e0-spike
**Tracker:** #3
**Requirements:** none
**Blocked by:** T-1
**Status:** ready
**New infrastructure:** none
**Files:** src/spike/jira-spike.js, src/ui/global-page.jsx, test/jira-spike.test.js, SPIKE-LC.md
**Proof:** `npm test` passes with mocked Jira API and trigger payload tests; `SPIKE-LC.md` checklist created
**Step:**
**Base:**
**Baseline:**

**What to build:** Add an invocable Jira spike runner that creates a test issue in the business project (`GTM`) using app permissions and records incoming version trigger payloads (`selfGenerated`, latency), plus `SPIKE-LC.md` to log live deploy verification results.

- [ ] Spike runner creates a test issue in `GTM` via Jira REST API `asApp()` and returns the created issue key
- [ ] Version trigger records `eventType`, `versionId`, `selfGenerated`, and timestamp for spike verification
- [ ] `SPIKE-LC.md` documents the 6-point E0 spike checklist
- [ ] `npm test` passes unit tests for GTM issue creation and trigger logging

## Test plan (added by /dev:implement-ticket)

## Result
