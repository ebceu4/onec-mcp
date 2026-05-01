# Attachment File Content Diagnostics

```yaml qa-scenario
id: attachment-file-content-contract
title: Attachment file content diagnostics
execution:
  kind: codex-harness
  summary: Diagnose whether an actual non-empty attachment file stream can be downloaded through MCP.
  prompt: |
    Диагностируй реальную возможность скачать именно файл attachment-а через MCP, а не служебный текстовый stream.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", top=20 и filter="ВТомахНаДиске eq false".
    2. Если строк нет, вызови onec_query_entities для того же entitySet с top=20 без filter.
    3. Для нескольких строк с Ref_Key обязательно вызывай MCP tool onec_get_attachment_content с streamField="ФайлХранилище" и maxBytes=65536.
    4. Остановись, когда найдёшь byteLength > 0 и contentBase64 непустой, либо когда проверишь минимум 10 attachment rows.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, fileDownloadOk, checkedRows, attachmentEntitySet, key, selectedStreamField, byteLength, contentType, sha256, hasContentBase64, usedFilter, blocker, attemptsSummary.
    Поле ok должно быть true, если диагностика выполнена и onec_get_attachment_content был вызван. Поле fileDownloadOk должно быть true только если selectedStreamField="ФайлХранилище", byteLength > 0 и contentBase64 непустой.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_get_attachment_content
```
