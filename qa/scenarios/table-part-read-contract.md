# Table Part Read Contract

```yaml qa-scenario
id: table-part-read-contract
title: Table part read contract
execution:
  kind: codex-harness
  summary: Verify bounded table-part reads through MCP.
  prompt: |
    Проверь чтение табличной части MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ПриобретениеТоваровУслуг", top=5 и select=["Ref_Key"].
    2. Возьми Ref_Key первой строки.
    3. Обязательно вызови MCP tool onec_get_table_part с entitySet="Document_ПриобретениеТоваровУслуг", key=<Ref_Key>, tablePart="Товары" и top=3.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, tablePart, source, count, hasRawValue.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_table_part
```
