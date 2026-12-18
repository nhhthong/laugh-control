# T-4: Add E0 JSM request lookup spike check

**Type:** spike
**Parent:** e0-spike
**Tracker:** #5
**Requirements:** none
**Blocked by:** T-1
**Status:** done
**New infrastructure:** Jira Service Management (JSM)
**Files:** manifest.yml, src/spike/jsm-spike.js, test/jsm-spike.test.js
**Proof:** `npm test` passes covering linked JSM request parsing and graceful fallback when JSM is absent
**Step:** review
**Base:**
**Baseline:**

**What to build:** Add a JSM spike check that reads JSM requests linked to an issue in a version and degrades gracefully when JSM is not installed on the site, providing evidence to settle `O-3` after deploy.

- [x] Spike runner queries linked JSM requests for a given issue key and normalizes customer/org fields
- [x] Returns a clean `unavailable` status when JSM is absent or lacks permissions (satisfies `R0.7`)
- [x] `npm test` passes tests for linked request parsing and JSM-absent fallback

## Test plan (added by /dev:implement-ticket)

- Verify `manifest.yml` declares `read:servicedesk-request` alongside existing scopes.
- Unit test `lookupLinkedJsmRequests({ issueKey, requestJira })` for linked JSM request parsing, organization normalization (`requestFieldValues` and `organizations`), and reporter extraction.
- Unit test empty `issuelinks` returning `{ status: 'ok', requests: [] }`.
- Unit test graceful `{ status: 'unavailable', requests: [], message }` fallback when JSM returns 403, 404, or throws.

## Result

- Added `read:servicedesk-request` scope to `manifest.yml`.
- Implemented `lookupLinkedJsmRequests({ issueKey, requestJira })` in `src/spike/jsm-spike.js`.
- Added unit tests in `test/jsm-spike.test.js`.
- `npm test` passed: 22 tests, 0 failures.
