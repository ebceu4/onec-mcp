# Attachment Content Probe Contract

```yaml qa-scenario
id: attachment-content-probe-contract
title: Attachment content probe contract
execution:
  kind: codex-harness
  summary: Verify whether a real non-empty attachment stream can be downloaded through MCP.
  prompt: |
    Проверь реальную возможность скачать non-zero attachment content через MCP.
    1. Обязательно вызови MCP tool onec_discover_attachment_collections с filter="ПрисоединенныеФайлы" и limit=20.
    2. Для нескольких найденных attachment collections вызови MCP tool onec_query_entities с top=5 без select.
    3. Для нескольких строк с Ref_Key обязательно вызови MCP tool onec_get_attachment_content с maxBytes=65536.
    4. Остановись, когда найдёшь byteLength > 0 и contentBase64 непустой, либо когда проверишь минимум 5 attachment rows.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, checkedRows, attachmentEntitySet, key, selectedStreamField, byteLength, contentType, sha256, hasContentBase64, attemptsSummary.
    Поле ok должно быть true только если byteLength > 0 и contentBase64 непустой.
evaluation:
  expectTools:
    - onec_discover_attachment_collections
    - onec_query_entities
    - onec_get_attachment_content
```
