# 1c-mcp

TypeScript MCP server for read-only 1C ERP access through OData.

## Scope

- OData-first integration with 1C.
- Read-only MCP tools only.
- No business-specific chains ported from the Python prototype yet.
- QAHarness layout follows `loop-mcp` and `mpstats-mcp`.

## Quick Start

```bash
pnpm install
cp .env.example .env
pnpm build
pnpm --filter @carely/1c-mcp start
```

For local smoke checks without real 1C credentials:

```bash
ONEC_INTERFACE_MODE=mock pnpm test
ONEC_INTERFACE_MODE=mock pnpm harness:smoke
```

## MCP Tools

- `onec_tool_inventory`
- `onec_healthcheck`
- `onec_list_available_sources`
- `onec_describe_capabilities`
- `onec_search_entities`
- `onec_get_entity`
- `onec_find_related_entities`
