# T-14: Launch Assets UI and Markdown export bundle (F5, D-4)

**Type:** feature
**Parent:** e5-assets
**Tracker:** #25
**Requirements:** R3.2
**Blocked by:** T-13
**Status:** ready
**New infrastructure:** none
**Files:** src/assets/export.js, src/index.js, src/ui/global-page.jsx, test/assets-export.test.js
**Proof:** `npm test && forge lint` passes covering Markdown export bundle formatting and `exportLaunchAssets` resolver
**Step:**
**Base:**
**Baseline:**

**What to build:** Implement `exportLaunchAssetsMarkdown` (`D-4` Markdown export replacing Confluence `F7`), wire `exportLaunchAssets` resolver in `src/index.js`, and add a `Launch Assets` section in `src/ui/global-page.jsx` (under `Launch Detail`) with `Generate Assets`, per-asset `Approve` toggle, inline content edit/save, and `Export Markdown` copyable output.

- [ ] `exportLaunchAssetsMarkdown` compiles launch assets into a structured Markdown document with status and `sourceIssueKeys`
- [ ] `exportLaunchAssets` resolver wired and validated in `src/index.js`
- [ ] `global-page.jsx` renders Launch Assets list, `Generate Assets`, `Approve`, edit/save, and `Export Markdown` under `Launch Detail`
- [ ] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)

## Result
