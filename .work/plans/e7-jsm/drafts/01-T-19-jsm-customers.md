# T-19: Affected JSM customer requests by organization and draft fixed replies (F8)

**Type:** feature
**Parent:** e7-jsm
**Tracker:** #36
**Requirements:** R5.1
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** src/storage/entities.js, src/jsm/affected-customers.js, src/index.js, src/ui/global-page.jsx, test/jsm-customers.test.js
**Proof:** `npm test && forge lint` passes covering org grouping, draft reply generation, graceful JSM-absent fallback, and resolver wiring
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement `F8` (`R5.1`): add `AffectedRequest` repository to `src/storage/entities.js`, build `src/jsm/affected-customers.js` to list JSM requests linked to a Launch's issues grouped by `organization` and generate draft `"fixed"` replies (draft only, never auto-sent; graceful `unavailable` fallback when JSM is absent per `R0.7`), wire resolvers in `src/index.js`, and render the `Affected Customers (JSM)` section in `src/ui/global-page.jsx` under `Launch Detail`.

- [ ] `AffectedRequest` repository supports idempotent upsert, `listAffectedRequests(launchId)`, and cleanup in `deleteLaunch`
- [ ] `scanAffectedCustomers` groups linked JSM requests by `organization`, generates draft `"fixed"` replies citing release & source issue keys, and degrades gracefully when JSM is absent
- [ ] `scanAffectedCustomers`, `listAffectedCustomers`, and `approveCustomerReply` resolvers wired in `src/index.js` and rendered in `global-page.jsx`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
