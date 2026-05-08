# OpenCode MCP Config

This directory configures OpenCode MCP servers for this workspace.

- `onec`: local 1C MCP from this repository, loading `.env.local` / `.env` from this repo.
- `confluence`: local Atlassian MCP via `/Users/ebceu4/.codex/bin/run-confluence-mcp.sh`, loading secrets from the Atlassian MCP repo.
- `loop`: local Loop MCP, loading `/Users/ebceu4/projects/carely/loop-mcp/.env`.
- `mpstats`: local MPSTATS MCP, loading `/Users/ebceu4/projects/carely/mpstats-mcp/.env.local`.
- `airtable`: present but disabled because OpenCode remote headers would otherwise require committing a bearer token.

No secrets should be committed in this directory.
