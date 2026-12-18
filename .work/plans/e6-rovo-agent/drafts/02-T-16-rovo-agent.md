# T-16: Launch Copilot Rovo agent prompt and conversation grounding (F6)

**Type:** feature
**Parent:** e6-rovo-agent
**Tracker:** #29
**Requirements:** R4.1
**Blocked by:** T-15
**Status:** done
**New infrastructure:** none
**Files:** manifest.yml, test/rovo-agent.test.js
**Proof:** `npm test && forge lint` passes verifying `rovo:agent` prompt, all 4 action bindings, and `conversationStarters`
**Step:** deliver
**Base:** b013c4c
**Baseline:** 79 tests pass, forge lint 0 issues

**What to build:** Update `launch-copilot-agent` in `manifest.yml` with a structured `prompt` covering support/sales/marketing/docs/legal readiness queries, missing item checks, GTM task creation, and role-based launch drafting (citing source issue keys, never auto-sending), plus `conversationStarters` and all 4 `actions`.

- [x] `launch-copilot-agent` references all 4 actions (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`)
- [x] `prompt` and `conversationStarters` cover readiness queries, missing items, task creation, and asset drafting
- [x] `npm test` and `forge lint` pass with 0 errors and 0 warnings

## Test plan (added by /dev:implement-ticket)
- `test/rovo-agent.test.js` parses `manifest.yml` and asserts `app.rovo` metadata (`lcontrol` tag, description, keywords), `rovo:agent` (`launch-copilot-agent`) prompt coverage for `support`, `sales`, `marketing`, `docs`, `legal`, instructions for all 4 actions, source issue key citation and no auto-send rules, `conversationStarters`, and `modules.action` bindings.
- `npm test && forge lint` validates all unit tests and Forge manifest schema/rules.

## Result
- `npm test && forge lint`: 81/81 tests passed, `No issues found.` from `forge lint`.
- Updated `manifest.yml` (`launch-copilot-agent`) and added `test/rovo-agent.test.js`.
