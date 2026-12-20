# Decisions (ADR)

> One entry per significant decision. Newest on top.

## ADR-0001 — Use the 4-agent crew (orchestrator / planner+video / image / executor)

- **Date:** YYYY-MM-DD
- **Status:** accepted
- **Context:** Multiple agent CLIs available (Hermes, Claude Code, Codex, pi); without role separation they step on each other.
- **Decision:** Hermes orchestrates only; Claude Code plans + renders video; Codex generates images; pi executes code.
- **Consequences:** One writer per area; approvals gate paid/destructive actions; tasks run in worktrees.
