# Graph Traversal Contract

```yaml qa-scenario
id: graph-traversal-contract
title: Graph traversal contract
execution:
  kind: codex-harness
  summary: Verify bounded graph traversal through MCP using raw 1C OData navigation URLs.
  prompt: |
    Проверь bounded graph traversal MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ПриобретениеТоваровУслуг", top=5 и select=["Ref_Key", "Партнер_Key"].
    2. Выбери первую строку, где Партнер_Key заполнен.
    3. Обязательно вызови MCP tool onec_traverse_graph с entitySet="Document_ПриобретениеТоваровУслуг", key=<Ref_Key>, depth=1, maxNodes=3 и includeNavigations=["Партнер"].
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не используй $expand.
    Верни JSON с полями ok, nodeCount, edgeCount, truncated, hasPartnerEdge.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_traverse_graph
```
