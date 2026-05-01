# Attachment Volume Inventory

```yaml qa-scenario
id: attachment-volume-inventory
title: Attachment volume inventory
execution:
  kind: codex-harness
  summary: Inspect attachment storage volume metadata through MCP.
  prompt: |
    Проверь metadata тома хранения attachment-а через MCP.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", top=1 без select.
    2. Возьми Ref_Key и Том_Key первой строки.
    3. Обязательно вызови MCP tool onec_follow_navigation с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", key=<Ref_Key>, navigation="Том".
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не читай binary content.
    Верни JSON с полями ok, attachmentKey, volumeKey, filePath, volumeFieldNames, volumeNonNullFields, likelyPathFields.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_follow_navigation
```
