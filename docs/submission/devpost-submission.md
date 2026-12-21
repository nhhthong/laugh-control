# Launch Control — Devpost Submission Pack (Codegeist 2026)

Ready-to-paste copy for the Devpost submission form.
- **Category**: Apps for Business Teams
- **Bonus Prize**: Best Agents (Rovo Agent — `Launch Copilot`)

---

## Tagline (max 100 chars)
Turn Jira releases into a live readiness board, GTM task engine, and Rovo Copilot for business teams

---

## Inspiration
Engineering teams plan releases around Jira Fix Versions, but business teams—Support, Sales, Marketing, Docs, and Legal—still find out about customer-facing changes too late. Appcues & Navattic's *State of Product Launches* reports that **56%** of customer-facing teams learn about releases right before or after launch, and **59%** say sales and customer success enablement is where they fall furthest behind.

Existing Jira release apps focus on engineering release notes or CI/CD gates. None give non-technical business teams a single readiness view showing *what is shipping, which departments are impacted, what GTM tasks are still open, what customer-facing copy is approved, and whether support tickets spiked after launch*. We built **Launch Control** to close that gap directly inside Jira.

---

## What it does
Launch Control connects engineering Fix Versions to business-team execution across the full **Pre-Launch → Launch Day → Post-Launch** loop:

1. **Release Radar & Impact Classification**: Automatically tracks upcoming and released Jira versions via real version lifecycle triggers, a daily scheduled scan, and an on-demand **Check now** button. Deterministic rules classify each issue as customer-facing vs. internal and tag impacted departments (`support`, `sales`, `marketing`, `docs`, `legal`), while preserving manual overrides across re-scans.
2. **Department Readiness Board**: Displays every tracked release on a single matrix with T-minus countdowns, per-department readiness scores, and configurable `red` / `yellow` / `green` thresholds.
3. **Idempotent GTM Task Orchestration & Issue Panel**: Generates missing business tasks in the configured GTM project, links them back to engineering source issues, syncs Jira completion statuses back into readiness scores, and renders launch context directly inside Jira via `jira:issuePanel`.
4. **Role-Based Launch Assets**: Generates Markdown drafts tailored to each role (`faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note`), cites exact engineering `sourceIssueKeys` on every item, supports human `draft → approved` review, and compiles a single exportable Markdown pack.
5. **Launch Copilot (Rovo Agent)**: Enables business stakeholders to ask *"What launches are coming up and who is affected?"* or *"Is sales ready for v2.4.0?"*, create missing GTM tasks, and save new asset drafts right from Rovo Chat—always citing real issue keys and never auto-sending external messages.
6. **JSM Post-Launch Loop**: Scans linked Jira Service Management requests grouped by customer organization, generates draft "fixed" replies for human review, and compares 7-day post-release ticket volume against a 14-day pre-release baseline to flag spikes (`>= 1.5x`).
7. **One-Click Demo Data**: Includes idempotent **Seed Demo Data** and **Reset Demo Data** controls (`lc-demo` label) so any reviewer can test the full workflow on a fresh Jira site in seconds.

---

## How we built it (Required Technology Explanation)
Launch Control is built natively on **Atlassian Forge** (`nodejs22.x`, UI Kit `@forge/react` + `@forge/bridge`, and `@forge/kvs`) and qualifies for **Runs on Atlassian**:

- **Jira UI (`jira:globalPage` & `jira:issuePanel`)**: A 3-tab Global Page (`Readiness Board`, `Launch Detail`, `Settings`) plus an Issue Panel that adapts its view depending on whether the user is inspecting an engineering source issue or a GTM readiness task.
- **Event-Driven & Scheduled Backend (`trigger` & `scheduledTrigger`)**: Subscribes to `avi:jira:created:version`, `avi:jira:updated:version`, and `avi:jira:released:version` with strict `watchedProjects` filtering and `selfGenerated` loop protection, backed by a daily `scheduledTrigger` for release radar and post-launch JSM pulse snapshots.
- **Structured Storage (`@forge/kvs`)**: Stores normalized `Launch`, `ImpactItem`, `ReadinessItem`, `Asset`, `AffectedRequest`, `PulseSnapshot`, and `Settings` records with sanitized KVS keys and idempotent upserts.
- **Rovo Agent (`rovo:agent` + `action` modules)**: Declares `app.rovo` metadata (`lcontrol`) and exposes 4 grounded actions (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`) backed by live KVS and Jira REST APIs.
- **JSM Integration with Graceful Degradation**: Uses `read:servicedesk-request` to read linked customer requests and compute post-launch ticket volume, automatically falling back to clean `unavailable` banners on Jira sites without JSM.

---

## Best Agents Bonus Writeup (Launch Copilot)
**Launch Copilot** is designed specifically for non-technical GTM stakeholders who live in Rovo Chat rather than engineering backlogs:

- **Grounded, Action-Backed Reasoning**: Rather than answering from static text, Launch Copilot calls live Forge actions (`get-launch-status`, `list-missing-readiness`) to retrieve exact T-minus dates, department scores, and engineering `sourceIssueKeys`.
- **Safe Action Execution**: When asked to unblock a launch, it invokes `create-missing-gtm-tasks` (idempotent—never duplicates tasks) or drafts tailored role communications via `save-asset-draft`.
- **Human-in-the-Loop Guardrails**: The agent prompt enforces strict citation of returned issue keys (no invented dates or keys) and prohibits auto-sending external emails or customer replies—every draft is saved in `draft` state for human approval in Launch Control.

---

## Challenges we ran into
- **Confluence optional-app 401 scope mismatch**: During our early technical spike, calling Confluence from a Jira-primary Forge app reproduced the known `401 Unauthorized; scope does not match` issue. Rather than shipping a broken integration or forcing judges to install on two products, we pivoted cleanly to a compiled **Markdown Export** bundle and locked our production manifest to Jira + JSM scopes only.
- **Forge KVS key constraints & ESM bundler quirks**: `@forge/kvs` rejects characters like `&` in keys (e.g., `"Privacy & pricing review"`), and `@forge/resolver`'s default export fails under `"type": "module"`. We added deterministic key sanitization and switched to the named `makeResolver` import, verified by 98 automated unit tests and live E2E runs.
- **Graceful multi-site compatibility**: Because judge sites may not have JSM installed or may have only one Jira project, we built automatic project fallback in the Demo Seeder and non-blocking `unavailable` states across all JSM features.

---

## Accomplishments that we're proud of
- **End-to-end business workflow**: Covers Pre-Launch (Radar + Impact + Readiness + Tasks + Assets), Launch Day (Rovo Copilot + Approvals + Export), and Post-Launch (JSM Affected Customers + 7d vs 14d Pulse) in one cohesive Forge app.
- **Zero-friction evaluation**: One-click idempotent `Seed Demo Data` and `Reset Demo Data` let any judge reproduce the full story in 30 seconds without manual Jira setup.
- **High reliability**: 98/98 unit tests passing, zero `forge lint` errors, and verified end-to-end on a live Atlassian Cloud site.

---

## What's next for Launch Control
- Optional Forge LLM toggle for teams that want AI-assisted impact classification and richer asset drafting on top of deterministic templates.
- Configurable Slack / Microsoft Teams webhook notifications when a launch enters the red readiness window or triggers a post-launch JSM ticket spike.
- Multi-release executive digest reports for VP Product and Revenue Operations leaders.
