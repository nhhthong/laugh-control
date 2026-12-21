# T-19: Affected JSM customer requests by organization and draft fixed replies (F8)

**Type:** feature
**Parent:** e7-jsm
**Tracker:** #36
**Requirements:** R5.1
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** src/storage/entities.js, src/jsm/affected-customers.js, src/index.js, src/ui/global-page.jsx, test/jsm-customers.test.js
**Proof:** `npm test && forge lint` passes covering org grouping, draft reply generation, graceful JSM-absent fallback, and resolver wiring
**Step:** deliver
**Base:** 0cdc5a91c3b28438ebf6b36001afc4a708d5c772
**Baseline:**

**What to build:** Implement `F8` (`R5.1`): add `AffectedRequest` repository to `src/storage/entities.js`, build `src/jsm/affected-customers.js` to list JSM requests linked to a Launch's issues grouped by `organization` and generate draft `"fixed"` replies (draft only, never auto-sent; graceful `unavailable` fallback when JSM is absent per `R0.7`), wire resolvers in `src/index.js`, and render the `Affected Customers (JSM)` section in `src/ui/global-page.jsx` under `Launch Detail`.

- [x] `AffectedRequest` repository supports idempotent upsert, `listAffectedRequests(launchId)`, and cleanup in `deleteLaunch`
- [x] `scanAffectedCustomers` groups linked JSM requests by `organization`, generates draft `"fixed"` replies citing release & source issue keys, and degrades gracefully when JSM is absent
- [x] `scanAffectedCustomers`, `listAffectedCustomers`, and `approveCustomerReply` resolvers wired in `src/index.js` and rendered in `global-page.jsx`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

- `test/jsm-customers.test.js`:
  - `AffectedRequest` repository idempotent upsert, `listAffectedRequests`, enum/type validation, and `deleteLaunch` cleanup.
  - `groupRequestsByOrganization` grouping, `Unassigned` fallback for null/blank orgs, and deterministic sorting (count desc, name asc).
  - `buildFixedReplyDraft` deterministic draft citing `launchName`, `releaseDate`, `requestKey`, `organization`, and `sourceIssueKeys` (draft only).
  - `scanAffectedCustomers` deduplication by `requestKey`, `sourceIssueKeys` merging, preserving `approved` reply drafts on re-scan, and `approveCustomerReply` toggle/validation.
  - `scanAffectedCustomers` graceful `unavailable` fallback when JSM is absent (R0.7).
  - `resolverHandler` input validation for `scanAffectedCustomers`, `listAffectedCustomers`, and `approveCustomerReply`.
- `npm test && forge lint` in worktree.

## Result

Implemented `F8` (`R5.1`) across `src/storage/entities.js`, `src/jsm/affected-customers.js`, `src/index.js`, `src/ui/global-page.jsx`, and `test/jsm-customers.test.js`. Verified with `npm test && forge lint` (92/92 tests pass, 0 lint issues).
