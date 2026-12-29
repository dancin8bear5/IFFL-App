#!/bin/bash
# contractor-agent.sh — one scheduled run of ONE lasting agent (ops/agents/<id>).
# Its launchd file is written by `contractor.mjs agent install <id> --yes`,
# never by hand and never by a hire, and it can only start this script.
#
#   bash ops/contractor-agent.sh <id>     one run, as the schedule does it
#
# To look at one now:  node ops/graph/contractor.mjs agent run <id>
# To stop one:         node ops/graph/contractor.mjs agent remove <id> --yes
set -uo pipefail

ID="${1:-}"
PROJECT_DIR="$HOME/claude-agents/iffl-web-app"
LOG="$PROJECT_DIR/out/contractor-agents.log"
mkdir -p "$(dirname "$LOG")"

# An id is lowercase letters, digits and hyphens. Anything else is not an agent.
if [[ ! "$ID" =~ ^[a-z][a-z0-9-]{1,30}$ ]]; then
  echo "$(date '+%Y-%m-%d %H:%M:%S') refused: '$ID' is not an agent id" >> "$LOG"
  exit 2
fi

# launchd runs with a minimal PATH: node is under nvm, gcloud under Homebrew.
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

cd "$PROJECT_DIR" || { echo "$(date '+%Y-%m-%d %H:%M:%S') cannot cd to $PROJECT_DIR" >> "$LOG"; exit 1; }

out="$(node ops/graph/contractor.mjs agent run "$ID" --scheduled 2>&1)"
code=$?
{ echo "=== $(date '+%Y-%m-%d %H:%M:%S') $ID ==="; echo "$out"; } >> "$LOG"
tail -n 3000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
exit "$code"
