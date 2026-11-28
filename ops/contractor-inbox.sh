#!/bin/bash
# contractor-inbox.sh — answers questions the commissioner asked from his
# phone (Admin → Ask). Scheduled by ops/com.iffl.contractor-inbox.plist,
# every 5 minutes. A knock with nothing waiting does one small read and
# writes NOTHING to the log.
#
#   bash ops/contractor-inbox.sh          one look at the inbox
#
# To pause it:  launchctl unload ~/Library/LaunchAgents/com.iffl.contractor-inbox.plist
set -uo pipefail

PROJECT_DIR="$HOME/claude-agents/iffl-web-app"
LOG="$PROJECT_DIR/out/contractor-inbox.log"
mkdir -p "$(dirname "$LOG")"

# launchd runs with a minimal PATH: node is under nvm, claude under
# ~/.local/bin, gcloud under Homebrew or its own SDK folder.
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$HOME/.local/bin:$HOME/google-cloud-sdk/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

cd "$PROJECT_DIR" || { echo "$(date '+%Y-%m-%d %H:%M:%S') cannot cd to $PROJECT_DIR" >> "$LOG"; exit 1; }

out="$(node ops/graph/contractor.mjs inbox 2>&1)"
code=$?
if [ -n "$out" ]; then
  { echo "=== $(date '+%Y-%m-%d %H:%M:%S') ==="; echo "$out"; } >> "$LOG"
  tail -n 3000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
fi
exit "$code"
