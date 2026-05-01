# Attachment Metadata Contract

```yaml qa-scenario
id: attachment-metadata-contract
title: Attachment metadata contract
execution:
  kind: codex-harness
  summary: Verify attachment owner lookup and raw attachment metadata reads through MCP.
  prompt: |
    Проверь attachment metadata MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы" и top=1 без select.
    2. Из первой строки возьми Ref_Key attachment-а.
    3. Из этой же строки найди owner field: первое непустое поле, которое заканчивается на "_Key" и содержит "Владелец" или "Объект".
    4. Обязательно вызови MCP tool onec_find_attachments с attachmentEntitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", ownerKey=<значение owner field>, ownerField=<имя owner field> и top=3.
    5. Обязательно вызови MCP tool onec_get_attachment_metadata с attachmentEntitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы" и key=<Ref_Key attachment-а>.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент. Не читай binary content.
    Верни JSON с полями ok, attachmentEntitySet, ownerField, foundCount, hasMetadataRaw, streamFieldCount.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_find_attachments
    - onec_get_attachment_metadata
```
