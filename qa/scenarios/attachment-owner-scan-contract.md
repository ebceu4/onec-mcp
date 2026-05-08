# Attachment Owner Scan Contract

```yaml qa-scenario
id: attachment-owner-scan-contract
title: Attachment owner scan contract
execution:
  kind: codex-harness
  summary: Verify bounded owner-key attachment scanning across OData-exposed attachment collections.
  prompt: |
    Проверь поиск attachment-ов по ключу владельца через MCP без заранее известной коллекции файлов.
    1. Обязательно вызови MCP tool onec_find_owner_attachments с ownerKey="59057198-446f-11f1-8090-d00d12134b5c", filter="Файлы", limit=20 и top=5.
    2. Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, ownerKey, checkedCollections, checkedOwnerFields, matchCount, errorCount, matchedEntitySets, notes.
    Поле ok должно быть true, если tool вызван и вернул bounded diagnostics; matchCount может быть 0, если нужная web-client attachment collection не экспонируется через OData $metadata.
evaluation:
  expectTools:
    - onec_find_owner_attachments
```
