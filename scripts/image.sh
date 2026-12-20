#!/usr/bin/env bash
# Dispatch image generation (Codex $imagegen). Usage: image.sh "<prompt>" [outfile]
set -euo pipefail
PROMPT="${1:?usage: image.sh \"<prompt>\" [outfile]}"
OUT="${2:-assets/image-$(date +%s).png}"
mkdir -p "$(dirname "$OUT")"
codex exec "Use \$imagegen to create: ${PROMPT}. Save the result to ${OUT}."
