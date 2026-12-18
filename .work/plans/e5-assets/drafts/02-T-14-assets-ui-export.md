# T-14: Launch Assets UI and Markdown export bundle (F5, D-4)

**Type:** feature
**Parent:** e5-assets
**Tracker:** #25
**Requirements:** R3.2
**Blocked by:** T-13
**Status:** done
**New infrastructure:** none
**Files:** src/assets/export.js, src/index.js, src/ui/global-page.jsx, test/assets-export.test.js
**Proof:** `npm test && forge lint` passes covering Markdown export bundle formatting and `exportLaunchAssets` resolver
**Step:** done
**Base:** 7c54cc246be7b107afb660201c4332de92e3c2b7
**Baseline:** 69 tests pass, 0 lint issues

**What to build:** Implement `exportLaunchAssetsMarkdown` (`D-4` Markdown export replacing Confluence `F7`), wire `exportLaunchAssets` resolver in `src/index.js`, and add a `Launch Assets` section in `src/ui/global-page.jsx` (under `Launch Detail`) with `Generate Assets`, per-asset `Approve` toggle, inline content edit/save, and `Export Markdown` copyable output.

- [x] `exportLaunchAssetsMarkdown` compiles launch assets into a structured Markdown document with status and `sourceIssueKeys`
- [x] `exportLaunchAssets` resolver wired and validated in `src/index.js`
- [x] `global-page.jsx` renders Launch Assets list, `Generate Assets`, `Approve`, edit/save, and `Export Markdown` under `Launch Detail`
- [x] `npm test` and `forge lint` pass

## Test plan (added by /dev:implement-ticket)
1. Unit tests in `test/assets-export.test.js` covering:
   - `exportLaunchAssetsMarkdown` with empty assets (Launch header formatting and empty notice)
   - `exportLaunchAssetsMarkdown` with multiple assets (role titles, `draft`/`approved` status, `sourceIssueKeys`, and Markdown content)
   - `exportLaunchAssetsMarkdown` rejecting missing Launch and empty `launchId`
   - `exportLaunchAssets` resolver input validation in `resolverHandler`
2. Full test suite and Forge UI/manifest lint via `npm test && forge lint`.

## Result
- Implemented `exportLaunchAssetsMarkdown` in `src/assets/export.js`.
- Wired `exportLaunchAssets` resolver in `src/index.js` with `launchId` validation.
- Added `Launch Assets` section under `Launch Detail` in `src/ui/global-page.jsx` with `Generate Assets`, `Export Markdown` copyable `CodeBlock`, and per-asset `Approve`/`Unapprove` toggle and inline `TextArea` edit/save.
- Added `test/assets-export.test.js`; `npm test && forge lint` passed (73/73 tests pass, 0 lint issues).
