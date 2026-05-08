#!/bin/zsh

set -euo pipefail

REPO_DIR="/Users/ebceu4/projects/carely/loop-mcp"
ENV_FILE="$REPO_DIR/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  print -u2 "Missing env file: $ENV_FILE"
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

exec pnpm --dir "$REPO_DIR/apps/mcp-server" exec tsx src/index.ts
