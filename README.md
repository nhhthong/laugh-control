<p align="center">
  <img src="assets/launch-control-icon.png" alt="Launch Control Icon" width="112" />
</p>

# Launch Control

Launch Control is a Jira Forge app and Rovo agent for release readiness across business teams. It is built for Atlassian Codegeist 2026 under **Apps for Business Teams** and the **Best Agents** bonus category.

## The problem

Engineering plans releases around Jira Fix Versions, but Support, Sales, Marketing, Docs, and Legal still hear about customer-facing changes late. In Appcues and Navattic's State of Product Launches survey, 56% of customer-facing teams learn about releases right before or after launch, and 59% say sales and customer success enablement is where they fall furthest behind.

Most release apps on Jira focus on engineering release notes or CI/CD gates. Launch Control starts from the other side: a readiness board grouped by business department, showing how many days remain until release, which teams still have open tasks, what enablement drafts are approved, and whether support tickets spike after launch.

## What it does

- **Release radar (`F1`)** watches configured Jira projects through version lifecycle triggers (`created`, `updated`, `released`), a daily scheduled scan, and a manual **Check now** button.
- **Impact classification (`F2`)** runs deterministic rules over labels, components, issue types, and keywords to mark each issue as customer-facing or internal and tag affected departments. Manual overrides stay intact across re-scans.
- **Readiness board (`F3`)** scores each department and the overall launch, color-coding releases as green, yellow, or red from configurable T-minus day thresholds.
- **GTM tasks and issue panel (`F4`)** creates missing business tasks in your target Jira project without duplicates, links them to engineering source issues, syncs Jira completion statuses back into readiness scores, and shows launch context inside a `jira:issuePanel`.
- **Launch assets and Markdown export (`F5`)** builds draft enablement docs (`faq`, `kb`, `talk-track`, `email`, `brief`, and a conditional `legal-note`) that cite the exact engineering `sourceIssueKeys`. Teams can edit inline, move drafts from `draft` to `approved`, and export a single compiled Markdown bundle.
- **Launch Copilot (`F6`)** is a Rovo agent wired to four Forge actions (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`). It answers readiness questions with real issue keys and saves asset drafts for human review without auto-sending external messages.
- **Post-launch JSM tracking (`F8`, `F9`)** groups linked Jira Service Management customer requests by organization with draft "fixed" replies for agents to review, and compares 7-day post-release ticket volume against a 14-day pre-release baseline to flag spikes (`>= 1.5x`).
- **Demo data controls (`F10`)** let you seed and reset sample releases (`v2.4.0` at T-5d, `v2.5.0` at T-12d) and five engineering issues labeled `lc-demo` idempotently.

## Test it in 5 steps

1. **Install the app**
   Open the Production Sharing link on a Jira Cloud site where you have site admin access and accept the requested Jira and JSM scopes.
2. **Seed demo data**
   Go to **Apps → Launch Control**, open the **Settings** tab, and click **Seed Demo Data**. This creates `v2.4.0` (T-5d), `v2.5.0` (T-12d), and five sample issues (`lc-demo`), then populates the Readiness Board.
3. **Check readiness and create GTM tasks**
   Return to **Readiness Board** to view the KPI summary and department matrix. Click **Open** on `v2.4.0`, inspect **Impact Items** (toggle an override if you like), and click **Create GTM Tasks**. Re-clicking skips existing tasks. Open any created task or source engineering issue in Jira to see the **Launch Control** issue panel.
4. **Approve and export launch assets**
   Scroll to **Launch Assets** in `v2.4.0`. Each draft cites its engineering source issue keys. Click **Approve** on a draft, then click **Export Markdown** to copy the full launch pack.
5. **Test Launch Copilot and post-launch JSM checks**
   Open **Ask Rovo**, switch the agent to **Launch Copilot**, and try:
   - `"What launches are coming up and who is affected?"`
   - `"Is sales ready for the next release?"`
   - `"List missing readiness items and create GTM tasks"`
   - `"Draft a customer launch email and save it"`

   Back in **Launch Detail**, click **Scan Affected Customers** (`F8`) and **Refresh Pulse** (`F9`).

To remove all sample versions, issues, and KVS data afterward, open **Settings** and click **Reset Demo Data**.

## Graceful degradation

- Sites without Jira Service Management show a single-line `JSM unavailable` notice for `F8` and `F9` while keeping all core Jira workflows (`F1`–`F5`) working.
- Sites without Rovo still have full access to the Readiness Board, GTM task orchestration, asset review, and Markdown export inside Jira.
- Confluence is not required; assets export directly as Markdown instead of forcing a second product install.
- Version triggers ignore `selfGenerated: true` events and filter strictly to `watchedProjects` in Settings.

## Architecture

Launch Control runs on Atlassian Forge (`nodejs22.x`, UI Kit via `@forge/react` and `@forge/bridge`, storage via `@forge/kvs`).

- `jira:globalPage` (`src/ui/global-page.jsx`): Readiness Board, Launch Detail, and Settings.
- `jira:issuePanel` (`src/ui/issue-panel.jsx`): Launch context on both GTM tasks and engineering issues.
- `trigger` (`src/triggers/version.js`): Listens to `avi:jira:created:version`, `avi:jira:updated:version`, and `avi:jira:released:version`.
- `scheduledTrigger` (`daily-radar-scan`): Daily release radar and post-launch JSM pulse scan.
- `rovo:agent` (`Launch Copilot`) and 4 `action` modules (`get-launch-status`, `list-missing-readiness`, `create-missing-gtm-tasks`, `save-asset-draft`).
- Scopes: `read:jira-work`, `write:jira-work`, `manage:jira-project`, `read:jira-user`, `storage:app`, `read:servicedesk-request`.

## Local development

```bash
npm install
npm test
forge lint
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
```

`npm test` runs the Node test suite (`node --test`, 99 tests covering storage, radar, impact rules, readiness scoring, GTM tasks, assets, Rovo actions, JSM customers and pulse, demo data, and manifest checks).
