#!/usr/bin/env bash
# Dispatch the Executor (pi). Usage: execute.sh <TASK_ID> [workdir]
set -euo pipefail
ID="${1:?usage: execute.sh <TASK_ID> [workdir]}"
WD="${2:-$PWD}"
cd "$WD"
pi -p "You are the Executor (see .pi/APPEND_SYSTEM.md).
Do ONLY task ${ID} per docs/tasks/${ID}.md. Run the project tests. Write docs/reports/${ID}.md.
Do not redesign, do not touch other tasks, do not push to main/prod."
