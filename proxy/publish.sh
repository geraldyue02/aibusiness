#!/usr/bin/env bash
# LoopThink Proxy publish script
# Rebuilds and (re)starts the proxy server on port 3000.
set -euo pipefail
cd "$(dirname "$0")"

umask 002
mkdir -p .run

# Kill any existing process on port 3000
lsof -t -iTCP:3000 -sTCP:LISTEN 2>/dev/null | xargs -r kill || true

# Install deps if needed
npm install 2>/dev/null

# Start the proxy server
PORT=3000 nohup npx tsx src/index.ts > .run/server.log 2>&1 &

# Wait for server to respond
for _ in $(seq 1 50); do
  if curl -sf -o /dev/null http://localhost:3000/; then
    echo "LoopThink Proxy published; serving on port 3000"
    exit 0
  fi
  sleep 0.2
done
echo "warning: published, but server isn't responding — check .run/server.log" >&2
exit 1
