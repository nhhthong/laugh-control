# T-3: Add E0 Confluence 401 spike check

**Type:** spike
**Parent:** e0-spike
**Tracker:** #4
**Requirements:** none
**Blocked by:** T-1
**Status:** done
**New infrastructure:** Confluence Cloud (optional app compatibility)
**Files:** manifest.yml, src/spike/confluence-spike.js, test/confluence-spike.test.js
**Proof:** `npm test` passes covering 200 success and 401 fallback handling
**Step:** review
**Base:**
**Baseline:**

**What to build:** Add a Confluence spike check (with Confluence declared as an optional app in `app.compatibility` if supported) to test whether calling Confluence from the Jira app hits 401 `scope does not match`, returning structured diagnostics so `O-2` can be decided after deploy.

- [ ] Spike runner attempts a Confluence space/page check `asApp()` and captures HTTP status (`200` vs `401`)
- [ ] Handles `401` or missing Confluence gracefully without crashing the app
- [ ] `npm test` passes tests for both success and 401/unavailable responses

## Test plan (added by /dev:implement-ticket)

- Verify `manifest.yml` declares `app.compatibility.jira.required: true`, `app.compatibility.confluence.required: false`, and `read:confluence-space.summary` in `permissions.scopes` (validated against `@forge/manifest` JSON schema).
- Verify `checkConfluenceAccess({ requestConfluence })` calls `/wiki/api/v2/spaces?limit=1` and returns `{ status: 'ok', httpStatus: 200, message }` on 200.
- Verify `checkConfluenceAccess` returns `{ status: 'scope_mismatch_401', httpStatus: 401, message }` on 401 responses or thrown 401 errors without throwing.
- Verify `checkConfluenceAccess` returns `{ status: 'unavailable', httpStatus, message }` on non-200/non-401 responses or missing Confluence errors without throwing.
- Run `npm test` in worktree and confirm all 11 tests (including `test/smoke.test.js`) pass.

## Result

- Added `app.compatibility` (`jira: { required: true }`, `confluence: { required: false }`) and `read:confluence-space.summary` scope to `manifest.yml`.
- Implemented `checkConfluenceAccess({ requestConfluence })` in `src/spike/confluence-spike.js` using `api.asApp().requestConfluence(route\`/wiki/api/v2/spaces?limit=1\`)`.
- Added 6 unit tests in `test/confluence-spike.test.js`; `npm test` passed 11/11 tests (0 failed, 0 skipped).
