# Context

This repository is the TypeScript replacement for the Python `carely-1c-mcp` prototype.

The first migration keeps only the generic OData interaction layer:

- endpoint discovery from environment variables;
- Basic Auth support;
- healthcheck and source/capability reporting;
- generic entity search, get by id, and related `_Key` references.

Business tools from the Python prototype are intentionally not migrated yet.
