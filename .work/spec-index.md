# Launch Control: spec index

Source: `docs/specs/launch-control-spec.md` & `docs/specs/launch-control-milestone.md`, kept unchanged. Indexed on 2026-12-18.
Markers: ✅ decided · ⚠️ open · ❌ blocked by an outside party.

## Requirements
| ID | Where in the source | Status |
|---|---|---|
| R0.1 | Spec §1, Codegeist category "Apps for Business Teams" & bonus "Best Agents" | ✅ |
| R0.2 | Spec §1, Unique & substantially different from Decision Hook | ✅ |
| R0.3 | Spec §1 & §2.6, Production-only Sharing link, 1-time creation, no redeploy after submit | ✅ |
| R0.4 | Spec §2.6, No licensing/Marketplace, `app.rovo` metadata, scopes locked before link | ✅ |
| R0.5 | Spec §2.6, No backend Rovo calls; Rovo content stays in chat | ✅ |
| R0.6 | Spec §2.5 & §2.10, Event filtering (`projectKey` in Settings, ignore `selfGenerated = true`) | ✅ |
| R0.7 | Spec §2.10, Graceful degradation if JSM or Rovo is missing on judge site | ✅ |
| R0.8 | Spec §2.5 & §3, User-run `forge deploy`/`install` via `FORGE_EMAIL`/`FORGE_API_TOKEN` | ✅ (GitHub + local Forge CLI) |
| R1.1 | Spec §2.3 F1, Release radar (N-day window, version triggers, "Check now", daily schedule) | ✅ |
| R1.2 | Spec §2.3 F2, Impact classification by rules + manual override | ✅ |
| R1.3 | Spec §2.3 F2, Optional LLM-assisted impact classification | ✅ D-1 (disabled; rules + Rovo F6) |
| R1.4 | Spec §2.3 F11, Settings (projects, `GTM` target, departments, checklist, day thresholds) | ✅ D-3 (5 default depts) |
| R2.1 | Spec §2.3 F3, Readiness score calculation & color coding by days remaining | ✅ |
| R2.2 | Spec §2.3 F4, Idempotent `GTM` business task creation, issue links & status sync | ✅ |
| R2.3 | Spec §2.3 F3 & §2.5 E4, `jira:globalPage` & `jira:issuePanel` UI + empty/error/loading states | ✅ |
| R3.1 | Spec §2.3 F5, Role-based launch asset drafts with source issue keys & draft/approved state | ✅ D-1 (template-based) |
| R3.2 | Spec §2.3 F7, Publish "Launch brief" & draft KB to Confluence space | ✅ D-4 (dropped; Markdown export) |
| R4.1 | Spec §2.3 F6, Rovo agent "Launch Copilot" answering readiness/impact/drafting queries | ✅ |
| R4.2 | Spec §2.3 F6, Rovo actions (get status, list missing, create missing tasks, save draft) | ✅ |
| R5.1 | Spec §2.3 F8, Affected JSM requests by org & draft "fixed" replies on release | ✅ D-5 (keep F8 + graceful fallback) |
| R5.2 | Spec §2.3 F9, 7-day post-release JSM ticket pulse vs 14-day baseline & alert | ✅ D-5 (keep F9 + graceful fallback) |
| R6.1 | Spec §2.3 F10, Idempotent demo data seed/reset (`lc-demo` label) | ✅ |
| R6.2 | Spec §2.3 F12, MCP tool `get_launch_brief` (Could; cut first if late) | ✅ |
| R6.3 | Spec §1 & Milestone M4–M5, Second-site link test, English README, video, Devpost submit | ✅ (Submitted on Devpost) |

## Epics
- e0-spike: R0.1, R0.2, R0.4, R0.5, R0.6, R0.7. done (#1). #2 scaffold, #3 Jira/GTM spike, #4 Confluence 401 spike, #5 JSM spike.
- e1-foundation: R1.4. done (#7). #8 Settings + @forge/kvs, #9 domain repositories.
- e2-radar-impact: R1.1, R1.2, R1.3. done (#11). #12 Release Radar F1, #13 Impact Classification F2/D-1.
- e3-readiness-tasks: R2.1, R2.2. done (#15). #16 Readiness Score F3, #17 Idempotent GTM Tasks F4.
- e4-ui: R2.3. done (#19). #20 Readiness Board UI, #21 jira:issuePanel.
- e5-assets: R3.1, R3.2. done (#23). #24 Asset generator & approval, #25 Assets UI & Markdown export.
- e6-rovo-agent: R4.1, R4.2. done (#27). #28 4 Rovo actions, #29 Launch Copilot prompt & starters.
- e7-jsm: R5.1, R5.2. done (#35). #36 F8 Affected JSM customers & draft replies, #37 F9 Post-Launch Pulse (7d vs 14d).
- e8-demo-data: R6.1. done (#31). #32 Idempotent demo seeder/reset, #33 Demo UI controls.
- e9-release: R0.3, R0.4, R6.3. done (#39). #40 production scope lock & 3-tab UI, #41 README, Devpost pack & <5m video script, #46 ADS UI/UX upgrade; production v2.3.0 verified on vnj-ss.atlassian.net, 1080p demo MP4 rendered.

## Metrics
| ID | Metric | Target | Status |
|---|---|---|---|
| M1 | Demo video duration | `< 5 minutes` | ✅ |
| M2 | Internal code & submission freeze | `2026-12-22 20:00 (UTC+7)` | ✅ |
| M3 | Hard Codegeist Devpost deadline | `2026-12-23 03:00 (UTC+7)` | ✅ |

## Open points
- ✅ D-1 (was O-1): Forge LLM disabled for F2/F5; use rules/templates + Rovo chat (F6).
- ✅ D-4 (was O-2): Drop Confluence publishing (F7) after live 401 `scope does not match` spike; export Markdown.
- ✅ D-5 (was O-3): Keep JSM features (F8 affected customers + draft replies, F9 7d vs 14d pulse alert) with graceful fallback when JSM is absent.
- ✅ D-2 (was O-4): Share dev site `one-atlas-hlkp` with isolated demo `projectKey` + `selfGenerated` filter.
- ✅ O-5: Code transfer handled via GitHub (`nhhthong/laugh-control`) and local Forge CLI.
- ✅ O-6: Submitted on Devpost (`https://devpost.com/software/launch-control-k6xsuf`) with public YouTube demo (`https://youtu.be/gZz_-syNlNg`), Production Sharing link (`v2.3.0`), and second-site E2E verified on `vnj-ss.atlassian.net`. Production locked until judging completes.
- ✅ D-3 (was O-7): Keep 5 default departments (`support`, `sales`, `marketing`, `docs`, `legal`); `customer success` optional via Settings.

## Decisions
- D-1: Disable Forge LLM (`O-1`); use rules + templates + Rovo Chat (`F6`).
- D-2: Share dev site `one-atlas-hlkp` (`O-4`) with isolated project & `selfGenerated` filter.
- D-3: Keep 5 default departments (`O-7`); `customer success` configurable in Settings.
- D-4: Drop Confluence F7 (`O-2`) after live 401 spike; export Markdown instead.
- D-5: Keep JSM F8 & F9 (`O-3`) with graceful fallback when JSM is absent (`R0.7`).

## Infrastructure
| Component | First needed by | Status |
|---|---|---|
| Atlassian Forge CLI & dev site | E0 | ✅ D-2 (`one-atlas-hlkp`) |
| Jira Cloud (`read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`) | E0 | ✅ |
| Forge Custom Entities | E1 | ✅ |
| Rovo (`rovo:agent`, `rovo:action`, `app.rovo`) | E0 / E6 | ✅ |
| Forge LLM (`llm` module, `main-llm`, `claude`) | E0 / E5 | ✅ D-1 (disabled) |
| Confluence Cloud (optional app compatibility) | E0 / E5 | ✅ D-4 (dropped) |
| Jira Service Management (JSM) | E0 / E7 | ✅ D-5 (graceful fallback) |

## Out of scope
- Recording team decisions or detecting decision conflicts (Decision Hook scope)
- Auto-sending external emails or JSM customer replies (drafts only; human sends)
- Atlassian Marketplace submission or licensing declaration
- Calling Rovo from backend
- Teamwork Graph dependency
