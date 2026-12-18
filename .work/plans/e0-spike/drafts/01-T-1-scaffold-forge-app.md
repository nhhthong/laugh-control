# T-1: Scaffold Forge app with minimal Rovo agent, global page, and version trigger

**Type:** feature
**Parent:** e0-spike
**Tracker:** #2
**Requirements:** R0.1, R0.2, R0.4, R0.5, R0.6, R0.7
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** Jira Cloud, Rovo
**Files:** package.json, manifest.yml, src/index.js, src/triggers/version.js, src/rovo/actions.js, src/ui/global-page.jsx, test/smoke.test.js
**Proof:** `npm test` passes (manifest structure, `selfGenerated` event filter, Rovo action smoke check)
**Step:**
**Base:**
**Baseline:**

**What to build:** Initialize the Launch Control Forge app with `app.rovo` metadata, `jira:globalPage`, version triggers (`created:version`, `updated:version`, `released:version`) that ignore `selfGenerated = true` and filter by configured `projectKey`, a minimal `rovo:agent` + `rovo:action`, and no licensing block.

- [ ] `manifest.yml` declares `jira:globalPage`, version triggers, `rovo:agent`, `rovo:action`, `app.rovo`, and required Jira/storage scopes without `licensing`
- [ ] Version trigger handler ignores `selfGenerated === true` and projects outside Settings
- [ ] Minimal Rovo action returns structured status without calling Rovo from backend
- [ ] `npm test` runs and passes smoke checks for manifest, trigger filter, and Rovo action

## Test plan (added by /dev:implement-ticket)

## Result
