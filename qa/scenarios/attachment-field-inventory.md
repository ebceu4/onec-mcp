# Attachment Field Inventory

```yaml qa-scenario
id: attachment-field-inventory
title: Attachment field inventory
execution:
  kind: codex-harness
  summary: Inspect real attachment row fields through MCP to identify where binary content is referenced.
  prompt: |
    Инвентаризируй поля attachment row через MCP.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", top=1 без select.
    2. Обязательно вызови MCP tool onec_get_attachment_metadata с attachmentEntitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы" и key=<Ref_Key первой строки>.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не читай binary content.
    Верни JSON с полями ok, key, fieldNames, keyFields, likelyFileFields, streamFields, nonNullFields.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_attachment_metadata
```
