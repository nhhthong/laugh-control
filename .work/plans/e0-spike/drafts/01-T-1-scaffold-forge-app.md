# T-1: Scaffold Forge app with minimal Rovo agent, global page, and version trigger

**Type:** feature
**Parent:** e0-spike
**Tracker:** #2
**Requirements:** R0.1, R0.2, R0.4, R0.5, R0.6, R0.7
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** Jira Cloud, Rovo
**Files:** package.json, manifest.yml, src/index.js, src/triggers/version.js, src/rovo/actions.js, src/ui/global-page.jsx, test/smoke.test.js
**Proof:** `npm test` passes (manifest structure, `selfGenerated` event filter, Rovo action smoke check)
**Step:** build
**Base:** c8d8b69973b198ebc9e9a8482e79cff017b83a3e
**Baseline:**

**What to build:** Initialize the Launch Control Forge app with `app.rovo` metadata, `jira:globalPage`, version triggers (`created:version`, `updated:version`, `released:version`) that ignore `selfGenerated = true` and filter by configured `projectKey`, a minimal `rovo:agent` + `rovo:action`, and no licensing block.

- [ ] `manifest.yml` declares `jira:globalPage`, version triggers, `rovo:agent`, `rovo:action`, `app.rovo`, and required Jira/storage scopes without `licensing`
- [ ] Version trigger handler ignores `selfGenerated === true` and projects outside Settings
- [ ] Minimal Rovo action returns structured status without calling Rovo from backend
- [ ] `npm test` runs and passes smoke checks for manifest, trigger filter, and Rovo action

## Test plan (added by /dev:implement-ticket)
- `npm test` (`node --test`):
  - `manifest.yml` declares `app.id`, `app.rovo`, `jira:globalPage`, `trigger` (`avi:jira:created:version`, `avi:jira:updated:version`, `avi:jira:released:version`), `rovo:agent` ("Launch Copilot"), `rovo:action`, scopes (`read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`), and no `licensing` block.
  - `handleVersionEvent` ignores `selfGenerated: true` and unwatched projects, and processes watched projects when `selfGenerated` is false.
  - `handleGetLaunchStatus` returns structured launch status without calling Rovo from backend.
- Forge manifest schema check against `@forge/manifest` 16.2.0 `manifest-schema.json` (validates all modules/permissions; `forge lint` requires a registered `app.id`).

## Result
- Scaffolded the Launch Control Forge app in `.gitignore`, `package.json`, `package-lock.json`, `manifest.yml`, `src/index.js`, `src/triggers/version.js`, `src/rovo/actions.js`, `src/ui/global-page.jsx`, and `test/smoke.test.js`.
- `npm test` passed: 5/5 tests passed.
- `forge lint` failed with `[APP_NOT_FOUND]` on placeholder `app.id: ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000` (requires `forge register`); local schema check against `@forge/manifest` `manifest-schema.json` passed for all modules/permissions (note: `AppSchema` in CLI 16.2.0 does not yet include `app.rovo`).
