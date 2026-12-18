# T-16: Launch Copilot Rovo agent prompt and conversation grounding (F6)

**Type:** feature
**Parent:** e6-rovo-agent
**Tracker:** #29
**Requirements:** R4.1
**Blocked by:** T-15
**Status:** ready
**New infrastructure:** none
**Files:** manifest.yml, test/rovo-agent.test.js
**Proof:** `npm test && forge lint` passes verifying `rovo:agent` prompt, all 4 action bindings, and `conversationStarters`
**Step:**
**Base:**
**Baseline:**

**What to build:** Update `launch-copilot-agent` in `manifest.yml` with a structured `prompt` covering support/sales/marketing/docs/legal readiness queries, missing item checks, GTM task creation, and role-based launch drafting (citing source issue keys, never auto-sending), plus `conversationStarters` and all 4 `actions`.

- [ ] `launch-copilot-agent` references all 4 actions (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`)
- [ ] `prompt` and `conversationStarters` cover readiness queries, missing items, task creation, and asset drafting
- [ ] `npm test` and `forge lint` pass with 0 errors and 0 warnings

## Test plan (added by /dev:implement-ticket)

## Result
