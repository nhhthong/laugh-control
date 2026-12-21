<p align="center">
  <img src="assets/launch-control-icon.png" alt="Launch Control Icon" width="112" />
</p>

# Launch Control

**Release readiness and Go-To-Market (GTM) launch orchestration for Jira business teams, powered by Forge and Rovo.**

Built for **Atlassian Codegeist 2026** (*Apps for Business Teams* + *Best Agents* bonus).

---

## Why Launch Control

Engineering ships on Jira versions, while business teams—**Support, Sales, Marketing, Docs, and Legal**—still learn about customer-facing changes late. According to Appcues & Navattic's State of Product Launches, **56%** of customer-facing teams learn about releases right before or after launch, and **59%** say sales/CS enablement is where they fall furthest behind.

**Launch Control** turns Jira Fix Versions into a live business-team readiness board:
- **Release Radar (`F1`)**: Watches Jira projects via version lifecycle triggers (`created`, `updated`, `released`), a daily scheduled scan, and an on-demand **Check now** button.
- **Impact Classification (`F2`)**: Classifies issues in each release into customer-facing vs. internal and affected departments using deterministic rules (labels, components, issue types, keywords) with per-issue manual overrides preserved across re-scans.
- **Department Readiness Board (`F3`)**: Computes per-department and overall readiness percentages with T-minus countdown color coding (`red` / `yellow` / `green` based on configurable day thresholds).
- **Idempotent GTM Tasks & Issue Panel (`F4`)**: Creates missing business tasks in a target Jira project, links them back to engineering source issues, syncs Jira status back to readiness scores, and surfaces launch context in a `jira:issuePanel`.
- **Role-Based Launch Assets & Markdown Export (`F5`)**: Generates draft enablement kits (`faq`, `kb`, `talk-track`, `email`, `brief`, and conditional `legal-note`) grounded with exact `sourceIssueKeys`, supports inline editing and `draft → approved` review, and exports a single compiled Markdown bundle.
- **Rovo Agent — Launch Copilot (`F6`)**: Answers readiness questions, lists missing department tasks, creates missing GTM tasks on request, and saves tailored asset drafts directly from Rovo Chat—never auto-sending external messages.
- **JSM Post-Launch Loop (`F8` & `F9`)**: Identifies affected Jira Service Management customer requests grouped by organization with draft "fixed" replies (human-reviewed, never auto-sent), and tracks 7-day post-release ticket volume against a 14-day pre-release baseline with automatic spike alerts (`>= 1.5x`).
- **One-Click Demo Data (`F10`)**: Idempotent **Seed Demo Data** and **Reset Demo Data** controls using the `lc-demo` label so judges can evaluate the entire workflow on any Jira site in under 30 seconds.

---

## Judge Quick-Start (5 Steps)

1. **Install via Sharing Link**
   - Open the Production Sharing link on a Jira Cloud site where you are a site admin and accept the requested Jira/JSM scopes.
2. **Seed Demo Data (30 seconds)**
   - Open **Apps → Launch Control** in Jira.
   - Go to the **Settings** tab and click **Seed Demo Data**.
   - This idempotently creates two upcoming releases (`v2.4.0` at T-5d and `v2.5.0` at T-12d) plus 5 realistic engineering issues (`lc-demo`), and populates the Readiness Board.
3. **Inspect Readiness & Create GTM Tasks**
   - Return to **Readiness Board** to see the multi-launch matrix color-coded by T-minus days and department readiness.
   - Click **Open** on `v2.4.0` to open **Launch Detail**.
   - Review customer-facing impacts, toggle a manual override if desired, and click **Create GTM Tasks** (idempotent—re-running skips already-created tasks).
   - Open any created GTM task or source engineering issue in Jira to see the **Launch Control** issue panel.
4. **Generate, Approve & Export Launch Assets**
   - In **Launch Detail → Launch Assets**, click **Generate Assets** to create role-based drafts citing exact engineering issue keys.
   - Edit a draft, click **Approve**, and click **Export Markdown** to copy the full launch pack.
5. **Try Launch Copilot (Rovo) & JSM Post-Launch**
   - Open **Rovo Chat**, select **Launch Copilot**, and try the conversation starters:
     - *"What launches are coming up and who is affected?"*
     - *"Is sales ready for the next release?"*
     - *"List missing readiness items and create GTM tasks"*
     - *"Draft a customer launch email and save it"*
   - Back in **Launch Detail**, test **Scan Affected Customers** (`F8`) and **Refresh Pulse** (`F9`).

To clean up all demo issues, versions, and KVS records at any time, go to **Settings → Reset Demo Data**.

---

## Graceful Degradation

- **No JSM on the Jira site**: `Affected Customers (JSM)` and `Post-Launch Pulse (7d vs 14d)` catch 403/404/network responses and display a clean informational banner without breaking any core Jira workflow (`F1`–`F5`).
- **No Rovo on the site**: All core readiness, GTM task orchestration, asset generation, and Markdown export features run natively in the Jira Global Page and Issue Panel.
- **No Confluence required**: Launch assets export cleanly as Markdown rather than requiring a second Confluence installation.
- **Loop prevention**: Version triggers ignore `selfGenerated: true` events and filter strictly to `watchedProjects` configured in Settings.

---

## Architecture

- **Platform**: Atlassian Forge (`nodejs22.x`, UI Kit via `@forge/react` + `@forge/bridge`, `@forge/kvs` storage).
- **Modules (`manifest.yml`)**:
  - `jira:globalPage` (`src/ui/global-page.jsx`): Readiness Board, Launch Detail, Settings + Demo Data controls.
  - `jira:issuePanel` (`src/ui/issue-panel.jsx`): Contextual launch summary on both GTM tasks and engineering issues.
  - `trigger` (`src/triggers/version.js`): Listens to `avi:jira:created:version`, `avi:jira:updated:version`, and `avi:jira:released:version`.
  - `scheduledTrigger` (`daily-radar-scan`): Daily release radar and post-launch JSM pulse refresh.
  - `rovo:agent` (`Launch Copilot`) + 4 `action` modules (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`).
- **Scopes**: `read:jira-work`, `write:jira-work`, `manage:jira-project`, `read:jira-user`, `storage:app`, `read:servicedesk-request`.

---

## Local Development

```bash
npm install
npm test
forge lint
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
```

- **Tests**: `npm test` runs the full Node test suite (`node --test`, 98 tests covering storage, radar, impact rules, readiness scoring, idempotent GTM tasks, assets, Rovo actions, JSM customers & pulse, demo data, and manifest checks).
