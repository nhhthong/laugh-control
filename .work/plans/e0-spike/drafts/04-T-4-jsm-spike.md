# T-4: Add E0 JSM request lookup spike check

**Type:** spike
**Parent:** e0-spike
**Tracker:** #5
**Requirements:** none
**Blocked by:** T-1
**Status:** ready
**New infrastructure:** Jira Service Management (JSM)
**Files:** manifest.yml, src/spike/jsm-spike.js, test/jsm-spike.test.js
**Proof:** `npm test` passes covering linked JSM request parsing and graceful fallback when JSM is absent
**Step:**
**Base:**
**Baseline:**

**What to build:** Add a JSM spike check that reads JSM requests linked to an issue in a version and degrades gracefully when JSM is not installed on the site, providing evidence to settle `O-3` after deploy.

- [ ] Spike runner queries linked JSM requests for a given issue key and normalizes customer/org fields
- [ ] Returns a clean `unavailable` status when JSM is absent or lacks permissions (satisfies `R0.7`)
- [ ] `npm test` passes tests for linked request parsing and JSM-absent fallback

## Test plan (added by /dev:implement-ticket)

## Result
