# Attachment Download Contract

```yaml qa-scenario
id: attachment-download-contract
title: Attachment download contract
execution:
  kind: codex-harness
  summary: Verify local attachment download behavior through MCP and report blockers when content is unavailable.
  prompt: |
    Проверь download attachment на диск через MCP.
    1. Обязательно вызови MCP tool onec_query_entities с entitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", top=5 без select.
    2. Возьми Ref_Key первой строки.
    3. Обязательно вызови MCP tool onec_download_attachment с attachmentEntitySet="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы", key=<Ref_Key>, streamField="ФайлХранилище" и maxBytes=65536.
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, downloaded, filePath, fileName, byteLength, truncated, storagePath, blocker, attemptSources.
    Поле attemptSources может содержать odata-stream, http-service и volume-file; http-service появляется только если MCP настроен на custom 1C HTTP endpoint.
    Поле ok должно быть true, если tool вызван и вернул корректную диагностику; downloaded может быть false, если файл недоступен в текущей инфраструктуре.
evaluation:
  expectTools:
    - onec_query_entities
    - onec_download_attachment
```
