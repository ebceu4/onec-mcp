# QA Harness

The harness runs Codex against the local MCP server, following the same pattern as `loop-mcp` and `mpstats-mcp`.

Default harness mode loads `.env.local` and `.env` before starting Codex and the MCP server. If `ONEC_INTERFACE_MODE` is not defined there, it falls back to `mock`; set `ONEC_INTERFACE_MODE=odata` with real OData credentials to test against 1C.

```bash
pnpm build
pnpm harness:smoke
pnpm harness:scenario -- tool-inventory-contract
pnpm harness:suite
```
