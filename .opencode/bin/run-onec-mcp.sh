#!/bin/zsh

set -euo pipefail

REPO_DIR="/Users/ebceu4/projects/carely/1c-mcp"

for env_file in "$REPO_DIR/.env.local" "$REPO_DIR/.env"; do
  if [[ -f "$env_file" ]]; then
    set -a
    source "$env_file"
    set +a
  fi
done

exec pnpm --dir "$REPO_DIR/apps/mcp-server" exec tsx src/index.ts
