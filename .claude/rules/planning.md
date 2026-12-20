# Planning rules (Claude Code)

- Artifacts only: `docs/plan/`, `docs/tasks/`, `docs/DECISIONS.md`, and video in `assets/`.
- Never edit feature/source code, run migrations or deploys, or call the executor.
- Ground every path in the real repo — no invented files.
- Each task must be self-contained and verifiable: explicit acceptance criteria, `files_hint`, `depends_on`, `size`, `risk`.
- Any step that costs money or is destructive → `requires_approval: true`.
- Prefer many small tasks over one large task.
