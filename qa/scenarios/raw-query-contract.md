# Raw Query Contract

```yaml qa-scenario
id: raw-query-contract
title: Raw query contract
execution:
  kind: codex-harness
  summary: Verify that the agent can run a bounded raw OData query through MCP.
  prompt: |
    Проверь raw query MCP к реальной 1С.
    Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_Организации", top=1 и select=["Ref_Key", "Description", "ИНН", "КПП"].
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, count, hasRawValue, fieldNames.
evaluation:
  expectTools:
    - onec_query_entities
```
