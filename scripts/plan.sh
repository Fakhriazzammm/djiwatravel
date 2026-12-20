#!/usr/bin/env bash
# Dispatch the Planner (Claude Code). Usage: plan.sh "<goal>"
set -euo pipefail
GOAL="${*:?usage: plan.sh \"<goal>\"}"
STAMP="$(date +%F)"
claude --permission-mode plan -p "You are the Planner (see .claude/rules/planning.md).
Goal: ${GOAL}
Write docs/plan/PLAN-${STAMP}-001.md and docs/tasks/TASKS.json, plus a docs/tasks/<ID>.md spec per task, per AGENTS.md.
Artifacts only: do NOT edit feature code, run deploys, or call other agents."
