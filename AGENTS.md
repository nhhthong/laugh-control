Behavioral guidelines to reduce common LLM coding mistakes (from andrej-karpathy-skills), adapted for this project's empowerment workflow.

Tradeoff: These guidelines bias toward caution over speed. For trivial tasks, use judgment.

1. Think Before Coding
Don't assume. Don't hide confusion. Surface tradeoffs and verify with evidence.

Before implementing:

State your assumptions explicitly.
Ambiguities: Proactively research (codebase, spec, primary docs, web) to propose a concrete recommendation rather than stalling.
Multiple options (>2 alternatives): Automatically cross-check the source code, build a throwaway prototype, or run a small experiment / smoke / mock test to compare results empirically and pick the best option.
If a simpler approach exists, say so. Push back when warranted.
Under empowerment mode, take the evidence-backed option and log the choice and rejected alternatives (ASK: / .work/notes.md / docs/adr/). Pause only on Always pause items or genuine product blockers.
2. Simplicity First
Minimum code that solves the problem. Nothing speculative.

No features beyond what was asked.
No abstractions for single-use code.
No "flexibility" or "configurability" that wasn't requested.
No error handling for impossible scenarios.
If you write 200 lines and it could be 50, rewrite it.
3. Surgical Changes
Touch only what you must. Clean up only your own mess.

When editing existing code:

Don't "improve" adjacent code, comments, or formatting.
Don't refactor things that aren't broken.
Match existing style, even if you'd do it differently.
If you notice unrelated dead code, mention it — don't delete it.
When your changes create orphans:

Remove imports/variables/functions that YOUR changes made unused.
Don't remove pre-existing dead code unless asked.
4. Goal-Driven Execution
Define success criteria. Loop until verified.

Transform tasks into verifiable goals:

"Add validation" → "Write tests for invalid inputs, then make them pass"
"Fix the bug" → "Write a test that reproduces it, then make it pass"
"Refactor X" → "Ensure tests pass before and after"
For multi-step tasks, state a brief plan (Step → verify: check).

5. Architecture & Code Quality
SOLID & DRY: Keep each module/type single-responsibility, depend on narrow traits/abstractions at real boundaries (e.g., backends, transports, test parsers), and extract shared helpers instead of duplicating logic.
Design patterns when warranted: Use idiomatic patterns (e.g., Strategy/trait objects for backends & parsers, Builder/Newtype for validated config & state machines) only when they clarify real variation — never violate §2 (Simplicity First) with speculative boilerplate.

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues via `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context (`GLOSSARY.md` and `docs/adr/` at repo root). See `docs/agents/domain.md`.

### Workflow

`empowerment` mode, `in-repo` storage, `pr` delivery, notes in `.work/notes.md`. See `docs/agents/workflow.md`.

**Required delivery sequence (never skip):** `plan` (`/plan-spec` / `/plan-tickets`) → `implement` (`/implement-spec` / `/implement-ticket`) → `review-code` (`/review-code`) → `test e2e` (if needed, before opening/finalizing PR).

