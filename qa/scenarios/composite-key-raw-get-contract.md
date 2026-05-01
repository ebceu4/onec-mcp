# Composite Key Raw Get Contract

```yaml qa-scenario
id: composite-key-raw-get-contract
title: Composite key raw get contract
execution:
  kind: codex-harness
  summary: Verify that the agent can read a 1C table-part row through MCP using metadata-driven composite keys.
  prompt: |
    Проверь composite key raw get MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ПриобретениеТоваровУслуг_Товары", top=1 и select=["Ref_Key", "LineNumber", "Номенклатура_Key"].
    2. Возьми Ref_Key и LineNumber из первой строки результата.
    3. Обязательно вызови MCP tool onec_get_entity_raw с entitySet="Document_ПриобретениеТоваровУслуг_Товары" и keyFields={"Ref_Key": <Ref_Key>, "LineNumber": <LineNumber>}.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, refKey, lineNumber, hasRaw, hasNomenclatureKey.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_entity_raw
```
