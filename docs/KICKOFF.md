# How to run this with Claude Code

1. Create the GitHub repo (TASKS H3), copy this folder in, commit, open Claude Code in it.
2. Paste this as the first prompt:

```
Read CLAUDE.md, docs/SPEC.md and docs/TASKS.md. We're doing Phase 1 only.
First do A0 yourself. Then run these in parallel with subagents:
- ui-builder: A1, then A2, then A3, then E1
- recipe-curator: B1 then B2
- image-sourcer: D1 (start once B1 has written at least 5 recipes; re-run for the rest)
When those finish, run qa-ipad for F1 and fix the blockers it finds.
Do not touch H tasks. Stop and ask me if a spec decision is ambiguous.
```

3. While the agents work: do H1 (iPad checks) and H5 (cookbook photos).
4. When `docs/ebag-list-checklist.md` exists: do H2 (create the lists, fill `data/ebag_lists.csv`),
   then tell Claude Code: `Run C1, validate, commit and push.`
5. H4: install on her iPad.

Phase 2 (January): `Read docs/TASKS.md and do Phase 2, starting with G1. I'll do the Cloudflare/GitHub token steps when you tell me.`
