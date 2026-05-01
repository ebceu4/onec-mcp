# Navigation URL Contract

```yaml qa-scenario
id: navigation-url-contract
title: Navigation URL contract
execution:
  kind: codex-harness
  summary: Verify that the agent can follow a navigation URL found in raw 1C OData payloads through MCP.
  prompt: |
    Проверь direct navigation URL MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ПриобретениеТоваровУслуг", top=5 и select=["Ref_Key", "Партнер_Key"].
    2. Выбери первую строку, где Партнер_Key заполнен.
    3. Обязательно вызови MCP tool onec_get_entity_raw с entitySet="Document_ПриобретениеТоваровУслуг" и key=<Ref_Key>.
    4. Найди в raw payload URL навигации для Партнер. Он может быть в поле вроде "Партнер@navigationLinkUrl" или в "Партнер.__deferred.uri".
    5. Обязательно вызови MCP tool onec_follow_navigation_url с найденным navigationUrl.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не используй $expand.
    Верни JSON с полями ok, navigationUrl, hasRaw, hasRefKeyOrDescription.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_entity_raw
    - onec_follow_navigation_url
```
