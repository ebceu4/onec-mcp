# Raw Get Contract

```yaml qa-scenario
id: raw-get-contract
title: Raw get contract
execution:
  kind: codex-harness
  summary: Verify that the agent can query a key and then read the raw entity through MCP.
  prompt: |
    Проверь raw get MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_Организации", top=1 и select=["Ref_Key", "Description"].
    2. Возьми Ref_Key из результата и обязательно вызови MCP tool onec_get_entity_raw с entitySet="Catalog_Организации" и этим key.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, key, hasRaw, hasDescription.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_entity_raw
```
