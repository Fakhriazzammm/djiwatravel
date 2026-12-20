#!/usr/bin/env bash
# Dispatch video generation (Claude Code). Usage: video.sh "<prompt>" [outfile]
set -euo pipefail
PROMPT="${1:?usage: video.sh \"<prompt>\" [outfile]}"
OUT="${2:-assets/video-$(date +%s).mp4}"
mkdir -p "$(dirname "$OUT")"
claude -p "You are the video generator (.claude/agents/video-maker.md).
Produce a video artifact for: ${PROMPT}
Render with code (ffmpeg/manim), save to ${OUT}, and keep the generating script next to it."
