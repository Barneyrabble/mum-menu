# Paste this into Claude Code (in the repo)

```
You are the orchestrator for this repo. Read CLAUDE.md, docs/DESIGN.md, docs/SPEC.md, docs/TASKS.md.
Phase 1 only. Ship the core loop beautifully; build nothing else.

1. Do A0 yourself. Commit.
2. In parallel:
   - builder: A1 → A2 → A3 → A4 → A5, commit after each task
   - curator: B1 → B2
   - photos: start P1 once curator has 6 recipes; run it again when B1 finishes
3. When A5, B2 and P1 are done: qa runs Q1.
4. Send each Blocker/Should-fix from docs/qa-report.md to builder (UI) or curator (content).
   Then qa runs Q2. Repeat until there are zero blockers. Max 3 rounds; after that, stop and tell me what's left.
5. Push to main. Tell me in ≤ 6 lines: the Pages URL, which recipes still need eBag lists,
   and anything I must test on the iPad.

Rules: subagents report in ≤ 8 lines. If a spec point is ambiguous, pick the option with less UI and
note it in the commit message. Don't ask me unless you're blocked. Never touch H tasks.
```
