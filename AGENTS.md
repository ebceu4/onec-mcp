# Agent Working Rules

This repository is built incrementally. Follow the cycle below for every change.

## Cycle

1. Read the current state in `MCP_EXPANSION_PLAN.md`.
2. Pick the smallest useful read-only capability from the roadmap.
3. Implement the minimal change that makes the capability real.
4. Add or update automated tests.
5. Add or update QA Harness scenarios when production 1C behavior is relevant.
6. Run `pnpm test`, `pnpm typecheck`, and the relevant `pnpm harness:*` command.
7. Update `MCP_EXPANSION_PLAN.md` with status and findings before moving on.

## Constraints

- Keep MCP tools read-only unless the user explicitly requests write behavior.
- Do not commit `.env`, `.env.local`, credentials, or production secrets.
- Return raw 1C data when a tool is meant to read data; do not mask fields unless the user explicitly asks.
- Use metadata from `$metadata` as the source of truth for keys, properties, navigation, streams, and table parts.
- Prefer small, composable generic tools over business-specific tools.
- Keep production checks bounded with explicit limits.

## Verification

- Unit tests cover parsing and URL/key construction.
- QA Harness covers real 1C access paths.
- Production scenarios must use exposed MCP tools, not shell scripts or custom MCP clients.
