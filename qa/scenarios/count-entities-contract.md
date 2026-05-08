# Count Entities Contract

```yaml qa-scenario
id: count-entities-contract
title: Count entities contract
execution:
  kind: codex-harness
  summary: Verify that the agent can count a real 1C OData entity set through MCP.
  prompt: |
    Проверь count MCP к реальной 1С.
    Обязательно вызови MCP tool onec_count_entities с entitySet="Catalog_Организации" и filter="DeletionMark eq false".
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, count, filter.
evaluation:
  expectTools:
    - onec_count_entities
```
