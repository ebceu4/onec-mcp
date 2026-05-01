# Tool Inventory Contract

```yaml qa-scenario
id: tool-inventory-contract
title: Tool inventory contract
execution:
  kind: codex-harness
  summary: Verify that the agent can inspect the 1C MCP tool inventory.
  prompt: |
    Проверь, какие read-only инструменты доступны в MCP для 1С.
    Обязательно вызови MCP tool onec_tool_inventory; не угадывай и не отвечай по описанию инструментов.
    Верни JSON с полями ok, readToolsCount, writeToolsCount и hasOdataSearch.
evaluation:
  expectTools:
    - onec_tool_inventory
```
