# MCP Expansion Plan

This file tracks the incremental plan for expanding the 1C MCP from generic OData read primitives into flexible read/navigation tooling.

## Working Cycle

Every implementation step follows this loop:

1. Pick one small read-only capability.
2. Implement the minimal code change.
3. Add or update unit tests and QA Harness scenarios.
4. Run local tests/typecheck/build.
5. Run a real production 1C QA Harness check when the capability touches OData behavior.
6. Update this plan with status and findings.
7. Move to the next small capability.

## Current Findings

- 1C standard REST interface uses OData v3.
- Production service document currently exposes 2258 entity sets.
- Observed production entity set groups: `Catalog`, `Document`, `InformationRegister`, `AccumulationRegister`, `BusinessProcess`, `ChartOfCharacteristicTypes`, `ChartOfAccounts`.
- Documents can be read by key with `EntitySet(guid'...')`.
- Document table parts are available inline in document payloads and also as separate entity sets such as `Document_ПриобретениеТоваровУслуг_Товары`.
- Table part rows use composite keys such as `Ref_Key + LineNumber`.
- Navigation links like `.../Партнер`, `.../Контрагент`, and row-level links like `.../Номенклатура` work in production.
- `$expand` returned `501` in production, so recursive traversal should follow navigation URLs or `_Key` fields instead of relying on `$expand`.
- Attachment metadata is exposed through file-like catalogs, including `Catalog_Файлы`, `Catalog_ВерсииФайлов`, and several `*ПрисоединенныеФайлы` catalogs.
- OData stream reads for checked `ФайлХранилище` files stored as `ВТомахНаДиске` return `200` with `0` bytes.
- Attachment rows expose real file metadata: `ТипХраненияФайла`, `Том_Key`, `ПутьКФайлу`, `Размер`, `Расширение`; volume navigation exposes `ПолныйПутьLinux` such as `/mnt/vdb/docs/`.
- Current MCP runtime cannot read real volume files because `/mnt/vdb/docs/...` is not mounted in this environment (`ENOENT`).
- Non-file stream `ТекстХранилище` can return non-zero XDTO bytes, but that is not the actual attachment file.
- `onec_download_attachment` defaults to `ФайлХранилище` to avoid accidentally downloading service streams such as `ТекстХранилище`.
- External volume roots can be remapped for the MCP runtime with `ONEC_ATTACHMENT_VOLUME_MAPPINGS`, for example `/mnt/vdb/docs=/local/mounted/docs`.
- Entity set counts work through `/EntitySet/$count` when requested with `Accept: text/plain`; advertising `application/json` for `$count` returns `406` in production.
- Web-client file opening/saving for a payment request uses `e1cib/modules/call` procedures such as `ДанныеФайлаДляСохранения`, which return `e1cib/tempstorage/...` links and filenames rather than direct OData stream URLs.
- The web-client attached-file link `Справочник.ЗаявкаНаРасходованиеДенежныхСредствПрисоединенныеФайлы` was not exposed as an OData entity set in `$metadata`; generic OData attachment scans can therefore return no matches for those files.
- `Catalog_Файлы` exposes a polymorphic `ВладелецФайла` field, but production 1C rejects filtering on it in OData `WHERE` clauses.
- A direct `e1cib/additionalAuthSettings` web-client probe with a browser-shaped first `cred` currently returns settings and `authTypes=["standard"]`, but no follow-up `cred` challenge and no `vrs-session`; replaying `modules/call` still needs a live browser session or the remaining login bootstrap behavior.
- `geck` currently shows consumers of already-published 1C HTTP services rather than 1C configuration/publication source; the reusable pattern is `ONEC_HOST` + Basic auth from Lockbox secret `onec_odata` calling `/hs/atsync/...`.
- MCP can now be pointed at a future read-only attachment HTTP service with `ONEC_ATTACHMENT_HTTP_BASE_URL`; it calls `GET <base>?entitySet=...&key=...&streamField=...&maxBytes=...` after empty OData stream attempts and before local volume fallback.
- Production attachment-download QA on 2026-05-03 could not reach `http://web-1c.dmz.carely.group/web-1c/odata/standard.odata/` from the harness/current environment (`fetch failed`), so production behavior for the new HTTP fallback is still unverified.

## Roadmap

### 1. Metadata Discovery

Status: completed

- Parsed `$metadata` with `fast-xml-parser`.
- Exposed entity set summaries through `onec_describe_metadata`: name, kind, keys, property counts, navigation counts, stream fields, collection/table-part fields.
- Added unit tests for parser behavior.
- Added QA Harness scenario against production metadata.
- Verification passed: `pnpm test`, `pnpm typecheck`, `pnpm harness:scenario -- metadata-discovery`, `pnpm harness:suite`.

### 2. Generic Raw Query And Get

Status: completed

- Added `onec_query_entities` with safe bounded `$top`, `$skip`, `$filter`, `$orderby`, `$select`.
- Added `onec_get_entity_raw` for simple single-key reads with metadata-driven key typing plus `guid'...'` and plain-key fallback.
- Added metadata-driven composite key predicates through `keyFields`.
- Returns raw 1C payloads without masking under `raw`.
- Preserves read-only annotations.
- Added unit tests for OData query parameter construction and metadata-driven key predicates.
- Added QA Harness scenario against production raw query.
- Added QA Harness scenario for query-then-raw-get against production.
- Added QA Harness scenario for table-part composite-key raw get against production.
- Verification passed: `pnpm test`, `pnpm typecheck`, `pnpm harness:scenario -- raw-query-contract`, `pnpm harness:scenario -- raw-get-contract`, `pnpm harness:scenario -- composite-key-raw-get-contract`, `pnpm harness:suite`.

### 3. Metadata-Driven Key Builder

Status: completed

- Support single `Guid` keys.
- Support plain guid fallback for 1C compatibility.
- Support composite keys, especially table parts: `Ref_Key`, `LineNumber`.
- Support register keys discovered from metadata through the same generic `keyFields` path.

### 4. Navigation And Graph Traversal

Status: completed

- Added `onec_follow_navigation` by entity set, key or `keyFields`, and navigation name.
- Added `onec_follow_navigation_url` for direct `@navigationLinkUrl` / `__deferred.uri` traversal, constrained to the configured 1C OData endpoint.
- Added bounded graph traversal with `depth`, `maxNodes`, include/exclude navigation filters, and cycle detection.
- Added QA Harness scenario for production navigation without `$expand`.
- Added QA Harness scenario for production navigation URL traversal.
- Added QA Harness scenario for production graph traversal.
- Verification passed: `pnpm test`, `pnpm typecheck`, `pnpm harness:scenario -- navigation-contract`, `pnpm harness:scenario -- navigation-url-contract`, `pnpm harness:scenario -- graph-traversal-contract`, `pnpm harness:suite`.

### 5. Table Parts

Status: completed

- Added `onec_list_table_parts` to detect collection-valued properties from metadata and report candidate separate entity sets.
- Added `onec_get_table_part` using separate table-part entity sets when available, with inline array fallback.
- Added QA Harness scenario for production table-part discovery.
- Added QA Harness scenario for production bounded table-part reads.
- Verification passed: `pnpm test`, `pnpm typecheck`, `pnpm harness:scenario -- table-parts-discovery-contract`, `pnpm harness:scenario -- table-part-read-contract`, `pnpm harness:suite`.

### 6. Attachments

Status: in progress

- Added `onec_discover_attachment_collections` by naming and metadata shape.
- Added `onec_find_attachments` by owner object key and owner field.
- Added `onec_get_attachment_metadata` for raw attachment metadata reads.
- Added `onec_get_attachment_content` with bounded base64 content, OData stream attempts, and external volume fallback diagnostics.
- Added `onec_download_attachment` to write available content to ignored local `.onec-attachments/` and return the local path.
- Added external volume root mapping via `ONEC_ATTACHMENT_VOLUME_MAPPINGS` for deployments where 1C volume paths are mounted under different local paths.
- Added optional custom 1C HTTP service fallback via `ONEC_ATTACHMENT_HTTP_BASE_URL`; requests reuse configured Basic auth and send `entitySet`, `key` or `keyFields`, `streamField`, and bounded `maxBytes` query parameters.
- Added polymorphic owner-field discovery for file catalogs such as `Catalog_Файлы.ВладелецФайла`.
- Added `onec_find_owner_attachments` to scan bounded OData-exposed attachment collections by owner key without preselecting a collection.
- Added QA Harness scenario for production attachment discovery.
- Added QA Harness scenario for production attachment owner lookup and metadata reads.
- Added QA Harness diagnostics for attachment fields, storage mode, volume metadata, stream content, and download-to-disk behavior.
- Added QA Harness scenario for production owner-key attachment scans.
- Updated the attachment download QA scenario to report `odata-stream`, `http-service`, and `volume-file` attempt sources.
- Real file download remains blocked until the 1C attachment volume is mounted/readable by the MCP runtime or a read-only server-side attachment HTTP service is deployed and configured.
- Recent verification passed: `pnpm test`, `pnpm typecheck`. `pnpm harness:scenario -- attachment-download-contract` was attempted but blocked by production 1C `fetch failed` before `onec_download_attachment` could be called.

### 7. QA Harness Growth

Status: in progress

- Keep production-read smoke scenario.
- Add metadata discovery scenario.
- Add document + table-part scenario.
- Add navigation traversal scenario.
- Added attachment metadata scenario.
- Added latest processed payment requests scenario for `Document_ЗаявкаНаРасходованиеДенежныхСредств`.

### 8. Entity Counting

Status: completed

- Added `onec_count_entities` for read-only OData entity counts with optional `$filter`.
- Uses `/EntitySet/$count` with `Accept: text/plain` because production 1C rejects JSON accept headers for count responses.
- Added unit tests for count query construction and mock-mode count behavior.
- Added QA Harness scenario for production count reads.
- Verification passed: `pnpm test`, `pnpm typecheck`, `pnpm harness:scenario -- count-entities-contract`, `pnpm harness:scenario -- tool-inventory-contract`.

## Implementation Log

- 2026-05-01: Production OData configured with local credentials in ignored `.env.local`; production read smoke and tool inventory scenarios pass.
- 2026-05-01: Investigation confirmed service document, `$metadata`, document reads, table parts, navigation links, and attachment metadata patterns.
- 2026-05-01: Added `onec_describe_metadata` and production QA scenario. Real metadata discovery succeeded through MCP with bounded filter/limit.
- 2026-05-01: Added `onec_query_entities` for bounded raw OData reads. Production QA read `Catalog_Организации` with `$select` through MCP successfully.
- 2026-05-01: Added `onec_get_entity_raw` for simple key reads. Production QA queried a `Catalog_Организации` key then read the raw entity by key through MCP.
- 2026-05-01: Tightened metadata parser to map EntitySet to EntityType through the metadata `EntityType` attribute.
- 2026-05-01: Added metadata-driven key model parsing and `onec_get_entity_raw.keyFields` for composite keys. Production QA read `Document_ПриобретениеТоваровУслуг_Товары` by `Ref_Key + LineNumber` through MCP.
- 2026-05-01: Added `onec_follow_navigation` using direct OData navigation paths instead of `$expand`. Production QA followed `Document_ПриобретениеТоваровУслуг(...)/Партнер` through MCP.
- 2026-05-01: Added safe `onec_follow_navigation_url` for navigation URLs embedded in raw 1C payloads. Production QA followed a raw `Партнер` navigation URL through MCP.
- 2026-05-01: Added `onec_traverse_graph` with bounded depth/node count, include/exclude navigation filters, raw-node preservation, failed-edge reporting, and cycle detection. Production QA traversed from a `Document_ПриобретениеТоваровУслуг` root to `Партнер` through MCP.
- 2026-05-01: Added `onec_list_table_parts` backed by `$metadata` collection fields. Production QA discovered `Document_ПриобретениеТоваровУслуг.Товары` and its separate entity set candidate through MCP.
- 2026-05-01: Added `onec_get_table_part` for bounded table-part row reads, preferring separate table-part entity sets and falling back to inline document arrays. Production QA read `Document_ПриобретениеТоваровУслуг.Товары` through MCP.
- 2026-05-01: Added attachment collection discovery, owner-key lookup, and raw metadata reads. Production QA discovered `*ПрисоединенныеФайлы`, found attachments by owner field, and read raw metadata through MCP without binary content access.
- 2026-05-01: Added bounded attachment content probing and local download tool. Production QA confirmed non-zero `ТекстХранилище` XDTO bytes, but actual `ФайлХранилище` streams return 0 bytes for external-volume files; volume paths resolve to `/mnt/vdb/docs/...` but are unavailable from the current MCP runtime (`ENOENT`).
- 2026-05-01: Fixed QA Harness MCP approval config by moving `default_tools_approval_mode = "approve"` under `[mcp_servers.onec_under_test]`; non-read-only MCP tools now execute in harness instead of being cancelled.
- 2026-05-01: Tightened attachment download semantics so `onec_download_attachment` targets `ФайлХранилище` by default, and added `ONEC_ATTACHMENT_VOLUME_MAPPINGS` for remapping 1C external volume roots to local MCP runtime mounts.
- 2026-05-01: Added `onec_count_entities` backed by `/EntitySet/$count` with `Accept: text/plain`. Production QA counted non-deleted `Catalog_Организации` records through MCP.
- 2026-05-02: HAR analysis showed the 1C web client opens/saves the invoice through `e1cib/modules/call` tempstorage links, not OData `$value`; the dynamic `ЗаявкаНаРасходованиеДенежныхСредствПрисоединенныеФайлы` catalog is absent from OData `$metadata`.
- 2026-05-02: Added polymorphic attachment owner-field discovery and `onec_find_owner_attachments`. Production QA scanned 7 OData-exposed attachment collections for payment request `59057198-446f-11f1-8090-d00d12134b5c`; no matches were found, and 1C rejected all 5 owner-field filters, confirming the current blocker is OData exposure/filterability rather than MCP collection selection.
- 2026-05-02: Checked the temporary web-login experiment against `mod_main_loader.js`; removed Basic auth from the first `additionalAuthSettings` probe and made the script report that this endpoint returns settings only for the current probe, with no `cred` challenge or `vrs-session`.
- 2026-05-03: Surveyed `geck` for the 1C deployment path. The repo contains `/hs/atsync/...` consumers in `modules/airtable-to-onec` but no 1C HTTP-service source/publication artifacts; DMZ docs confirm `srv-1c-02.dmz.carely.group` DNS/VPN access paths only.
- 2026-05-03: Added optional `ONEC_ATTACHMENT_HTTP_BASE_URL` support so MCP can consume a future read-only 1C attachment service without changing tool contracts. Unit tests cover URL construction, env parsing, Basic-auth reuse, and fallback from empty OData stream to HTTP bytes. Production harness for attachment download was blocked by current OData endpoint `fetch failed`.
- 2026-05-08: Added `latest-processed-payment-requests` QA scenario. Production check found `Document_ЗаявкаНаРасходованиеДенежныхСредств` through metadata and read 5 latest `Posted=true` rows by counting posted requests, using ascending `Date` order, and skipping to the final 5 rows.
