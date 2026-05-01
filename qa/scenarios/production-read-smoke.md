# Production Read Smoke

```yaml qa-scenario
id: production-read-smoke
title: Production read smoke
execution:
  kind: codex-harness
  summary: Verify that the agent can read a production 1C OData record through MCP.
  prompt: |
    Проверь реальное подключение MCP к 1С.
    Используй MCP, не угадывай.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Прочитай одну запись из Catalog_Пользователи через поиск с query="а" и limit=1.
    Верни JSON с полями ok, entityType, hasEntityId, hasDisplayName, relationCount, rawFieldCount и rawFieldNames.
evaluation:
  expectTools:
    - onec_search_entities
```
