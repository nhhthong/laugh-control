# Launch Control — Demo Video Script (< 5 Minutes)

**Target length**: ~4 minutes 15 seconds (strictly under the 5-minute Codegeist limit).
**Pre-recording prep**:
1. Open Jira on your demo site (`one-atlas-hlkp` or your clean second test site).
2. Open **Apps → Launch Control → Settings** and click **Seed Demo Data** so `v2.4.0` (T-5d) and `v2.5.0` (T-12d) are freshly seeded.
3. Have a second browser tab ready with **Rovo Chat** open (or open Rovo Chat from the top bar during Scene 5).
4. Set screen resolution to 1080p (1920x1080), zoom browser to 100–110% so badges and text are crisp.

---

## Scene 1 — The Problem (0:00 – 0:30)
- **Visual**: Start on the Launch Control **Readiness Board** (showing `v2.4.0` at T-5d with red/yellow department badges).
- **Voiceover**:
  > "Engineering ships on Jira Fix Versions, but business teams—Support, Sales, Marketing, Docs, and Legal—still find out about customer-facing changes too late. Research shows 56% of teams struggle with cross-functional launch misalignment, and 59% say customer-facing teams aren't ready on launch day. Meet **Launch Control**: a Forge app and Rovo agent that turns Jira releases into a live Go-To-Market readiness workspace."

---

## Scene 2 — Readiness Board & Release Radar (0:30 – 1:10)
- **Actions**:
  1. Point to the **Readiness Board** matrix (`v2.4.0` T-5d, `v2.5.0` T-12d) and the per-department readiness lozenges (`support`, `sales`, `marketing`, `docs`, `legal`).
  2. Click **Check now** to show live Jira version scanning (mentioning automatic version triggers + daily scheduled scan).
- **Voiceover**:
  > "Launch Control watches your Jira projects automatically through version lifecycle triggers and a daily scan—or on demand with **Check now**. Instead of a wall of engineering tickets, business leaders get one matrix: every upcoming release, its T-minus countdown, and color-coded readiness by department based on configurable day thresholds."

---

## Scene 3 — Launch Detail, Impact Classification & GTM Tasks (1:10 – 2:05)
- **Actions**:
  1. Click **View** on `v2.4.0` to open **Launch Detail**.
  2. Scroll to **Impact Classification**: show how issues are tagged `Customer-facing` vs. `Internal` with impacted departments. Toggle one override button to show manual control.
  3. Scroll to **Readiness & GTM Tasks**: click **Create Missing GTM Tasks**. Show the created Jira issue keys linked to each department.
  4. Click **Sync Task Status** (optional: open one created GTM issue in a new tab for 5 seconds to show the **Launch Control** `jira:issuePanel`).
- **Voiceover**:
  > "Opening version 2.4.0 shows which engineering issues are customer-facing and which departments are affected. Teams can override any classification manually—and overrides are preserved on re-scan. With one click on **Create Missing GTM Tasks**, Launch Control idempotently creates linked business tasks in Jira and syncs their status back to the readiness score. Opening any task or engineering issue also shows live launch context right in the Jira Issue Panel."

---

## Scene 4 — Role-Based Launch Assets & Markdown Export (2:05 – 2:50)
- **Actions**:
  1. Scroll to **Launch Assets** in `v2.4.0`.
  2. Click **Generate Assets** (or inspect existing drafts: `FAQ`, `KB`, `Sales Talk Track`, `Customer Email`, `Launch Brief`, `Legal Note`).
  3. Point out the exact engineering `sourceIssueKeys` cited in each draft.
  4. Click **Approve** on one asset (e.g., `Support FAQ`), showing the status lozenge switch from `draft` to `approved`.
  5. Click **Export Markdown** to display the compiled launch bundle.
- **Voiceover**:
  > "Next, Launch Control generates role-based enablement drafts—Support FAQs, Sales talk tracks, customer emails, launch briefs, and legal notes. Every asset cites the exact engineering issue keys behind the change, stays in draft until a human approves it, and exports as a single Markdown launch pack."

---

## Scene 5 — Rovo Agent: Launch Copilot (2:50 – 3:40) *(Best Agents Bonus)*
- **Actions**:
  1. Open **Rovo Chat** and select **Launch Copilot**.
  2. Click or type starter 1: `What launches are coming up and who is affected?` — wait for response citing `v2.4.0`, `v2.5.0`, and department scores.
  3. Type starter 2: `Is sales ready for v2.4.0?` — show grounded response listing missing sales items and source issue keys.
  4. Type starter 3: `Draft a customer launch email for v2.4.0 and save it` — show Launch Copilot calling `save-asset-draft` and confirming the draft is saved (never auto-sent).
- **Voiceover**:
  > "For stakeholders who prefer chat over boards, **Launch Copilot** brings Launch Control into Rovo. It calls four live Forge actions—checking launch status, listing missing department tasks, creating missing GTM tasks, and saving tailored asset drafts. Every answer is grounded in real Jira issue keys, and drafts are always saved for human review rather than auto-sent."

---

## Scene 6 — Post-Launch JSM Loop & Graceful Fallback (3:40 – 4:05)
- **Actions**:
  1. Return to **Launch Detail** for `v2.4.0` and scroll to **Affected Customers (JSM)** and **Post-Launch Pulse (7d vs 14d)**.
  2. Click **Scan Affected Customers** (explain org-grouped JSM requests + draft "fixed" replies) and **Refresh Pulse** (show `Normal` / `Spike Alert` badge, `7d Tickets`, `14d Baseline Avg`, `Ratio`).
- **Voiceover**:
  > "After release, Launch Control closes the loop with Jira Service Management. It surfaces affected customer organizations with draft 'fixed' replies for support agents, and compares 7-day post-release ticket volume against the 14-day pre-release baseline to alert teams early if a release triggers a support spike—while degrading gracefully on sites without JSM."

---

## Scene 7 — Wrap-Up (4:05 – 4:20)
- **Visual**: Briefly show **Settings** tab (`Seed Demo Data` / `Reset Demo Data` buttons) and return to **Readiness Board**.
- **Voiceover**:
  > "With one-click demo seeding built right into Settings, you can test the full Pre-Launch, Launch Day, and Post-Launch workflow in under a minute. That's **Launch Control**—keeping business teams ready for every Jira release. Thank you!"
