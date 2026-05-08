# Latest Processed Payment Requests

```yaml qa-scenario
id: latest-processed-payment-requests
title: Latest processed payment requests
execution:
  kind: codex-harness
  summary: Verify that the agent can read the 5 latest processed payment requests through MCP.
  prompt: |
    Проверь чтение 5 последних обработанных заявок на расход к реальной 1С.
    Считай обработанными заявки с Posted=true.
    1. Обязательно вызови MCP tool onec_count_entities с entitySet="Document_ЗаявкаНаРасходованиеДенежныхСредств" и filter="Posted eq true".
    2. Вычисли skip=max(count-5,0).
    3. Обязательно вызови MCP tool onec_query_entities с entitySet="Document_ЗаявкаНаРасходованиеДенежныхСредств", top=5, skip=<вычисленный skip>, filter="Posted eq true", orderBy="Date" и select=["Ref_Key", "Number", "Date", "Posted", "Статус"].
    Не используй shell-команды, Node-скрипты или собственный MCP-клиент.
    Верни JSON с полями ok, entitySet, totalPosted, skip, count, allPosted, datesAscending, dates, numbers, statuses, refs.
evaluation:
  expectTools:
    - onec_count_entities
    - onec_query_entities
```
