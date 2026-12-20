# Agent protocol

Full working agreement for the crew. `AGENTS.md` is the short version; this is the detail.

## Roles

1. **Orchestrator — Hermes.** Owns the loop and the user relationship. Reads the brief, commissions a plan, dispatches tasks, tracks state, gates approvals, reports. Writes only `docs/state/**`.
2. **Planner — Claude Code.** Owns design. Produces `PLAN`, `TASKS.json`, task specs, ADRs. Also renders **video** artifacts. Writes `docs/plan/**`, `docs/tasks/**`, `docs/DECISIONS.md`, `assets/**` (video).
3. **Image generator — Codex.** Owns images. `$imagegen` (gpt-image-2). Writes `assets/**` (images).
4. **Executor — pi.** Owns implementation. Code, tests, builds, local commits. Writes source/tests/`docs/reports/**`.

## Lifecycle

```
intake → plan → confirm → dispatch → execute → verify → report → done
                                  ↘ blocked/needs_replan → plan (re-enter)
```

Task status: `todo → assigned → in_progress → verifying → done` | `blocked` | `needs_replan`.

## Crossing boundaries

- Need a different area changed? **Report it**, don't edit it.
- Plan is wrong or incomplete? **Escalate to the Planner** (`needs_replan`), don't improvise.
- Anything paid or destructive? **Stop and ask** via the Orchestrator.

## Concurrency

- One task = one git worktree/branch (`task/<ID>`), so tasks run in parallel without clobbering each other.
- Merge/review is a human-gated step, never automatic.

## Evidence

Every task ends with `docs/reports/<ID>.md` containing real evidence (commands + output). Claims without evidence are rejected.
