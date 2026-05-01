# Navigation Contract

```yaml qa-scenario
id: navigation-contract
title: Navigation contract
execution:
  kind: codex-harness
  summary: Verify that the agent can follow a 1C OData navigation property through MCP without using $expand.
  prompt: |
    Проверь navigation MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ПриобретениеТоваровУслуг", top=5 и select=["Ref_Key", "Партнер_Key"].
    2. Выбери первую строку, где Партнер_Key заполнен.
    3. Обязательно вызови MCP tool onec_follow_navigation с entitySet="Document_ПриобретениеТоваровУслуг", key=<Ref_Key> и navigation="Партнер".
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не используй $expand.
    Верни JSON с полями ok, entitySet, navigation, key, hasRaw, hasRefKeyOrDescription.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_follow_navigation
```
