#!/bin/bash
# contractor-review.sh — the weekly review queue. Lists every open pull
# request and what it waits on; a low-risk one that passed all three tests
# merges itself (at most three a run). Merging never deploys.
# Scheduled by ops/com.iffl.contractor-review.plist, Sundays 6pm.
#
#   bash ops/contractor-review.sh         one run, as the schedule does it
#
# To look without merging:  node ops/graph/contractor.mjs review
# To pause it:  launchctl unload ~/Library/LaunchAgents/com.iffl.contractor-review.plist
set -uo pipefail

PROJECT_DIR="$HOME/claude-agents/iffl-web-app"
LOG="$PROJECT_DIR/out/contractor-review.log"
mkdir -p "$(dirname "$LOG")"

# launchd runs with a minimal PATH: node is under nvm, gh under Homebrew.
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

cd "$PROJECT_DIR" || { echo "$(date '+%Y-%m-%d %H:%M:%S') cannot cd to $PROJECT_DIR" >> "$LOG"; exit 1; }

out="$(node ops/graph/contractor.mjs review --merge --scheduled 2>&1)"
code=$?
{ echo "=== $(date '+%Y-%m-%d %H:%M:%S') ==="; echo "$out"; } >> "$LOG"
tail -n 3000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
exit "$code"
