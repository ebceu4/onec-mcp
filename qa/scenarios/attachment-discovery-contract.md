# Attachment Discovery Contract

```yaml qa-scenario
id: attachment-discovery-contract
title: Attachment discovery contract
execution:
  kind: codex-harness
  summary: Verify metadata-driven attachment collection discovery through MCP.
  prompt: |
    Проверь discovery attachment collections MCP к реальной 1С.
    1. Обязательно вызови MCP tool onec_discover_attachment_collections с filter="ПрисоединенныеФайлы" и limit=20.
    2. Убедись, что среди результатов есть хотя бы одна коллекция присоединённых файлов.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, totalAttachmentCollections, returnedAttachmentCollections, hasAttachedFileCatalog, firstEntitySet.
evaluation:
  expectTools:
    - onec_discover_attachment_collections
```
