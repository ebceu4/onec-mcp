# Attachment Storage Inventory

```yaml qa-scenario
id: attachment-storage-inventory
title: Attachment storage inventory
execution:
  kind: codex-harness
  summary: Inspect attachment storage mode fields through MCP to find database-stored file candidates.
  prompt: |
    Найди кандидатов attachment-ов с реальным содержимым в OData через MCP.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", top=50 без select.
    2. Проанализируй строки: ТипХраненияФайла, Том_Key, ПутьКФайлу, Размер, Расширение, ФайлХранилище_Base64Data, ФайлХранилище_Type.
    3. Если видишь строки с непустым ФайлХранилище_Base64Data, обязательно вызови MCP tool onec_get_attachment_content для одной такой строки с streamField="ФайлХранилище" и maxBytes=65536.
    4. Если таких строк нет, не вызывай binary content зря и верни summary по типам хранения.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, totalRows, storageTypes, rowsWithFileBase64Data, rowsWithVolumeKey, sampleRows, contentProbe.
evaluation:
  expectTools:
    - onec_query_entities
```
