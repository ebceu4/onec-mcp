# Metadata Discovery

```yaml qa-scenario
id: metadata-discovery
title: Metadata discovery
execution:
  kind: codex-harness
  summary: Verify that the agent can inspect production 1C OData metadata through MCP.
  prompt: |
    Проверь metadata реального MCP подключения к 1С.
    Обязательно вызови MCP tool onec_describe_metadata с filter="Document_ПриобретениеТоваровУслуг" и limit=5.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, totalEntitySets, returnedEntitySets, hasDocument, hasTablePart, hasKeys.
evaluation:
  expectTools:
    - onec_describe_metadata
```
