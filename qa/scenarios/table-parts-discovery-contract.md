# Table Parts Discovery Contract

```yaml qa-scenario
id: table-parts-discovery-contract
title: Table parts discovery contract
execution:
  kind: codex-harness
  summary: Verify metadata-driven table part discovery through MCP.
  prompt: |
    Проверь metadata-driven discovery табличных частей MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_list_table_parts с entitySet="Document_ПриобретениеТоваровУслуг".
    2. Найди в результате табличную часть "Товары".
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, tablePartCount, hasGoodsTablePart, goodsCandidateEntitySet, goodsExistsAsEntitySet.
evaluation:
  expectTools:
    - onec_list_table_parts
```
