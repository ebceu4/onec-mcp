import { sanitizeBaseUrl } from "../onec-shared/index.js";
import { createHash } from "node:crypto";
import { mkdir, open, stat, writeFile } from "node:fs/promises";
import path, { posix as posixPath } from "node:path";
import {
  attachmentKind,
  attachmentStreamFields,
  buildAttachmentHttpServiceUrl,
  isAttachmentEntitySet,
  likelyAttachmentOwnerFields,
} from "./attachments.js";
import { boundGraphTraversalOptions, extractNavigationLinks, filterNavigationLinks, rawNodeId } from "./graph.js";
import { parseODataMetadata, parseODataMetadataModel } from "./metadata.js";
import {
  buildMetadataEqualityFilter,
  buildMetadataKeyPredicate,
  buildODataCountQueryString,
  buildODataNavigationQueryString,
  buildODataQueryString,
  buildSimpleKeyPredicate,
  boundedTop,
} from "./query.js";

import type {
  AttachmentDiscoveryResult,
  AttachmentContentResult,
  AttachmentDownloadResult,
  AttachmentFindResult,
  AttachmentMetadataResult,
  AttachmentOwnerScanResult,
  CapabilitySummary,
  DiscoveryCandidate,
  EntityRecord,
  HealthcheckResult,
  MetadataSummary,
  MetadataModel,
  OneCClientConfig,
  RawEntityKey,
  RawCountResult,
  RawGraphTraversalOptions,
  RawGraphTraversalResult,
  RawGetResult,
  RawNavigationResult,
  RawNavigationUrlResult,
  RawQueryOptions,
  RawQueryResult,
  RelatedEntityResult,
  SourceDescriptor,
  TablePartListResult,
  TablePartReadResult,
} from "./types.js";

const SUPPORTED_OPERATIONS = [
  "onec_healthcheck",
  "onec_list_available_sources",
  "onec_describe_capabilities",
  "onec_describe_metadata",
  "onec_query_entities",
  "onec_count_entities",
  "onec_get_entity_raw",
  "onec_follow_navigation",
  "onec_follow_navigation_url",
  "onec_traverse_graph",
  "onec_list_table_parts",
  "onec_get_table_part",
  "onec_discover_attachment_collections",
  "onec_find_attachments",
  "onec_find_owner_attachments",
  "onec_get_attachment_metadata",
  "onec_get_attachment_content",
  "onec_download_attachment",
  "onec_search_entities",
  "onec_get_entity",
  "onec_find_related_entities",
];

const SEARCH_FIELD_CANDIDATES: Record<string, string[]> = {
  "Catalog_Контрагенты": ["Description", "НаименованиеПолное", "ИНН", "КПП"],
  "Catalog_Партнеры": ["Description", "НаименованиеПолное", "ИНН", "КПП"],
  "Catalog_Пользователи": ["Description"],
  "Document_СписаниеБезналичныхДенежныхСредств": [
    "Number",
    "НазначениеПлатежа",
    "НомерВходящегоДокумента",
  ],
  "Document_ПриобретениеТоваровУслуг": [
    "Number",
    "Комментарий",
    "НомерВходящегоДокумента",
  ],
};

const GENERIC_SEARCH_FIELDS = ["Description", "Presentation", "Code", "Number"];

const DEFAULT_ONEC_ODATA_URL = "http://web-1c.dmz.carely.group/web-1c/odata/standard.odata/";

const MOCK_DOCUMENT: EntityRecord = {
  sourceSystem: "1c-mock",
  entityType: "Document_ПриобретениеТоваровУслуг",
  entityId: "demo-1",
  displayName: "Поступление товаров demo-1",
  number: "PT-000001",
  date: "2026-04-23",
  status: "draft",
  counterparty: "ООО Тестовый контрагент",
  amount: 1000,
  currency: "RUB",
  attributes: { organization: "Carely Demo" },
  relations: [{ type: "Catalog_Контрагенты", id: "counterparty-1" }],
  rawReference: { Ref_Key: "demo-1", Counterparty_Key: "counterparty-1" },
};

const MOCK_COUNTERPARTY: EntityRecord = {
  sourceSystem: "1c-mock",
  entityType: "Catalog_Контрагенты",
  entityId: "counterparty-1",
  displayName: "ООО Тестовый контрагент",
  number: "7701234567",
  date: null,
  status: "Активный",
  counterparty: null,
  amount: null,
  currency: null,
  attributes: {},
  relations: [{ type: "Catalog_Партнеры", id: "partner-1" }],
  rawReference: { Ref_Key: "counterparty-1", Партнер_Key: "partner-1", ИНН: "7701234567" },
};

const MOCK_ENTITIES = [MOCK_DOCUMENT, MOCK_COUNTERPARTY];

export class OneCClient {
  private readonly config: OneCClientConfig;
  private readonly candidate: DiscoveryCandidate;
  private metadataModelPromise: Promise<MetadataModel> | null = null;

  constructor(config: OneCClientConfig) {
    this.config = config;
    this.candidate = this.resolveCandidate();

    if (!config.verifyTls) {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED ??= "0";
    }
  }

  async healthcheck(): Promise<HealthcheckResult> {
    if (this.isMock()) {
      return {
        status: "ok",
        adapterName: "mock",
        endpoint: "mock://local",
        authStatus: "not-required",
        details: "Mock adapter is active.",
      };
    }

    try {
      const response = await this.request(this.candidate.url, {
        accept: "application/json, application/xml, text/html;q=0.9, */*;q=0.1",
      });

      return {
        status: response.ok ? "ok" : "degraded",
        adapterName: "odata",
        endpoint: this.candidate.url,
        authStatus: response.status === 401 || response.status === 403 ? "rejected" : "unknown",
        details: `OData endpoint responded with status ${response.status}.`,
      };
    } catch (error) {
      return {
        status: "error",
        adapterName: "odata",
        endpoint: this.candidate.url,
        authStatus: "unknown",
        details: error instanceof Error ? error.message : String(error),
      };
    }
  }

  listAvailableSources(): SourceDescriptor[] {
    return [
      {
        name: this.candidate.name,
        url: this.candidate.url,
        kind: this.candidate.kind,
        authMode: this.candidate.authMode,
        reachable: true,
        notes: this.isMock() ? "Used for local testing." : "Selected OData candidate.",
      },
    ];
  }

  async describeCapabilities(): Promise<CapabilitySummary> {
    if (this.isMock()) {
      return {
        adapterName: "mock",
        status: "ready",
        entityTypes: [...new Set(MOCK_ENTITIES.map((entity) => entity.entityType))],
        searchableFields: {
          "Catalog_Контрагенты": ["displayName", "number"],
          "Document_ПриобретениеТоваровУслуг": ["displayName", "number", "counterparty"],
        },
        supportedOperations: SUPPORTED_OPERATIONS,
        notes: ["Mock adapter returns deterministic sample data."],
      };
    }

    const serviceDocument = await this.requestJson<{ value?: Array<{ name?: unknown }> }>(
      this.candidate.url,
    );
    const entityTypes = (serviceDocument.value ?? [])
      .map((item) => item.name)
      .filter((name): name is string => typeof name === "string");

    return {
      adapterName: "odata",
      status: "ready",
      entityTypes,
      searchableFields: {
        generic: GENERIC_SEARCH_FIELDS,
        ...SEARCH_FIELD_CANDIDATES,
      },
      supportedOperations: SUPPORTED_OPERATIONS,
      notes: [
        "Entity sets come from the OData service document.",
        "Search uses tuned fields for common 1C catalogs/documents and generic fields for everything else.",
      ],
    };
  }

  async describeMetadata(filter?: string, limit = 50): Promise<MetadataSummary> {
    if (this.isMock()) {
      const entitySets = [...new Set(MOCK_ENTITIES.map((entity) => entity.entityType))]
        .filter((name) => !filter || name.toLowerCase().includes(filter.toLowerCase()))
        .slice(0, limit)
        .map((name) => ({
          name,
          kind: name.split("_")[0] ?? name,
          keys: ["Ref_Key"],
          keyTypes: { Ref_Key: "Edm.Guid" },
          propertyCount: 5,
          navigationCount: 1,
          collectionFields: [],
          streamFields: [],
        }));
      return {
        adapterName: "mock",
        status: "ready",
        totalEntitySets: MOCK_ENTITIES.length,
        returnedEntitySets: entitySets.length,
        entitySets,
        notes: ["Mock metadata summary returns deterministic sample entity sets."],
      };
    }

    const metadataUrl = new URL("$metadata", this.candidate.url).toString();
    const response = await this.request(metadataUrl, { accept: "application/xml, text/xml, */*" });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`1C OData metadata request failed: ${response.status} ${response.statusText}\n${text}`);
    }
    return parseODataMetadata(text, { filter, limit });
  }

  async queryEntities(entitySet: string, options: RawQueryOptions = {}): Promise<RawQueryResult> {
    if (this.isMock()) {
      const skip = Math.trunc(Math.max(options.skip ?? 0, 0));
      const top = boundedTop(options.top);
      const value = MOCK_ENTITIES
        .filter((entity) => entity.entityType === entitySet)
        .slice(skip, skip + top)
        .map((entity) => entity.rawReference);
      return {
        sourceSystem: "mock",
        entitySet,
        count: value.length,
        raw: { value },
      };
    }

    const payload = await this.requestJson<{ value?: unknown[] }>(
      `${this.entityUrl(entitySet)}?${buildODataQueryString(options)}`,
    );
    return {
      sourceSystem: this.candidate.name,
      entitySet,
      count: Array.isArray(payload.value) ? payload.value.length : 0,
      raw: payload,
    };
  }

  async countEntities(entitySet: string, options: Pick<RawQueryOptions, "filter"> = {}): Promise<RawCountResult> {
    const filter = options.filter?.trim() || null;
    if (this.isMock()) {
      const count = MOCK_ENTITIES.filter((entity) => entity.entityType === entitySet).length;
      return { sourceSystem: "mock", entitySet, count, filter };
    }

    const query = buildODataCountQueryString({ filter: filter ?? undefined });
    const suffix = query ? `?${query}` : "";
    const text = await this.requestText(`${this.entityUrl(entitySet)}/$count${suffix}`, "text/plain, */*");
    const countText = text.trim();
    if (!/^\d+$/u.test(countText)) {
      throw new Error(`1C OData returned a non-numeric count for ${entitySet}: ${text}`);
    }
    const count = Number.parseInt(countText, 10);

    return { sourceSystem: this.candidate.name, entitySet, count, filter };
  }

  async getEntityRaw(entitySet: string, key: RawEntityKey): Promise<RawGetResult | null> {
    if (this.isMock()) {
      const keyValue = typeof key === "string" ? key : key.Ref_Key ?? key.Key;
      const entity = MOCK_ENTITIES.find((item) => item.entityType === entitySet && item.entityId === keyValue);
      return entity
        ? { sourceSystem: "mock", entitySet, key, raw: entity.rawReference }
        : null;
    }

    const predicates = await this.keyPredicateCandidates(entitySet, key);
    for (const predicate of predicates) {
      try {
        const payload = await this.requestJson<unknown>(
          `${this.entityUrl(entitySet)}${predicate}?$format=json`,
        );
        return { sourceSystem: this.candidate.name, entitySet, key, raw: payload };
      } catch {
        // Try the next key predicate shape before giving up.
      }
    }
    return null;
  }

  async followNavigation(
    entitySet: string,
    key: RawEntityKey,
    navigation: string,
    options: Pick<RawQueryOptions, "top"> = {},
  ): Promise<RawNavigationResult | null> {
    if (this.isMock()) {
      const keyValue = typeof key === "string" ? key : key.Ref_Key ?? key.Key;
      const entity = MOCK_ENTITIES.find((item) => item.entityType === entitySet && item.entityId === keyValue);
      const relatedKey = entity?.rawReference[`${navigation}_Key`];
      const related = MOCK_ENTITIES.find((item) => item.entityId === relatedKey);
      return related ? { sourceSystem: "mock", entitySet, key, navigation, raw: related.rawReference } : null;
    }

    const predicates = await this.keyPredicateCandidates(entitySet, key);
    for (const predicate of predicates) {
      try {
        const payload = await this.requestJson<unknown>(
          `${this.entityUrl(entitySet)}${predicate}/${encodeURIComponent(navigation)}?${buildODataNavigationQueryString(options)}`,
        );
        return { sourceSystem: this.candidate.name, entitySet, key, navigation, raw: payload };
      } catch {
        // Try the next key predicate shape before giving up.
      }
    }

    return null;
  }

  async followNavigationUrl(
    navigationUrl: string,
    options: Pick<RawQueryOptions, "top"> = {},
  ): Promise<RawNavigationUrlResult> {
    if (this.isMock()) {
      return { sourceSystem: "mock", navigationUrl, raw: MOCK_COUNTERPARTY.rawReference };
    }

    const url = this.safeODataUrl(navigationUrl);
    const query = new URLSearchParams(url.search);
    query.set("$format", "json");
    if (options.top !== undefined) {
      query.set("$top", String(boundedTop(options.top)));
    }
    url.search = query.toString();

    return {
      sourceSystem: this.candidate.name,
      navigationUrl: url.toString(),
      raw: await this.requestJson<unknown>(url.toString()),
    };
  }

  async traverseGraph(
    entitySet: string,
    key: RawEntityKey,
    options: RawGraphTraversalOptions = {},
  ): Promise<RawGraphTraversalResult> {
    const bounded = boundGraphTraversalOptions(options);
    const root = await this.getEntityRaw(entitySet, key);
    if (!root) {
      return {
        sourceSystem: this.candidate.name,
        root: { entitySet, key },
        depth: bounded.depth,
        maxNodes: bounded.maxNodes,
        nodes: [],
        edges: [],
        truncated: false,
        failedEdges: [],
      };
    }

    const nodes: RawGraphTraversalResult["nodes"] = [];
    const edges: RawGraphTraversalResult["edges"] = [];
    const failedEdges: RawGraphTraversalResult["failedEdges"] = [];
    const rootId = rawNodeId(root.raw, `${entitySet}:${JSON.stringify(key)}`);
    const seen = new Set<string>();
    const queue: Array<{ id: string; raw: unknown; depth: number }> = [{ id: rootId, raw: root.raw, depth: 0 }];
    let truncated = false;

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (seen.has(current.id)) {
        continue;
      }
      if (nodes.length >= bounded.maxNodes) {
        truncated = true;
        break;
      }

      seen.add(current.id);
      nodes.push({ id: current.id, depth: current.depth, raw: current.raw });

      if (current.depth >= bounded.depth) {
        continue;
      }

      const links = filterNavigationLinks(extractNavigationLinks(current.raw), bounded);
      for (const link of links) {
        if (nodes.length + queue.length >= bounded.maxNodes) {
          truncated = true;
          break;
        }

        try {
          const target = await this.followNavigationUrl(link.url);
          const targetId = rawNodeId(target.raw, target.navigationUrl);
          edges.push({ from: current.id, to: targetId, navigation: link.name, url: target.navigationUrl });
          if (!seen.has(targetId)) {
            queue.push({ id: targetId, raw: target.raw, depth: current.depth + 1 });
          }
        } catch (error) {
          failedEdges.push({
            from: current.id,
            navigation: link.name,
            url: link.url,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return {
      sourceSystem: this.candidate.name,
      root: { entitySet, key },
      depth: bounded.depth,
      maxNodes: bounded.maxNodes,
      nodes,
      edges,
      truncated,
      failedEdges,
    };
  }

  async listTableParts(entitySet: string): Promise<TablePartListResult> {
    if (this.isMock()) {
      return { sourceSystem: "mock", entitySet, tableParts: [] };
    }

    const model = await this.getMetadataModel();
    const entitySetModel = model.entitySets.find((item) => item.name === entitySet);
    if (!entitySetModel) {
      throw new Error(`Entity set not found in metadata: ${entitySet}.`);
    }

    const entitySetNames = new Set(model.entitySets.map((item) => item.name));
    const tableParts = entitySetModel.collectionFields.map((field) => {
      const candidateEntitySet = `${entitySet}_${field.name}`;
      return {
        name: field.name,
        type: field.type,
        candidateEntitySet,
        existsAsEntitySet: entitySetNames.has(candidateEntitySet),
      };
    });

    return { sourceSystem: this.candidate.name, entitySet, tableParts };
  }

  async getTablePart(
    entitySet: string,
    key: RawEntityKey,
    tablePart: string,
    options: Pick<RawQueryOptions, "top" | "skip"> = {},
  ): Promise<TablePartReadResult> {
    if (this.isMock()) {
      return {
        sourceSystem: "mock",
        entitySet,
        key,
        tablePart,
        tablePartEntitySet: null,
        source: "inline",
        count: 0,
        raw: { value: [] },
      };
    }

    const model = await this.getMetadataModel();
    const entitySetModel = model.entitySets.find((item) => item.name === entitySet);
    if (!entitySetModel) {
      throw new Error(`Entity set not found in metadata: ${entitySet}.`);
    }

    const collectionField = entitySetModel.collectionFields.find((field) => field.name === tablePart);
    if (!collectionField) {
      throw new Error(`Table part not found in metadata: ${entitySet}.${tablePart}.`);
    }

    const candidateEntitySet = `${entitySet}_${tablePart}`;
    const tablePartEntitySet = model.entitySets.some((item) => item.name === candidateEntitySet) ? candidateEntitySet : null;
    const ownerKey = entitySetModel.keys[0];
    const ownerValue = typeof key === "string" ? key : ownerKey ? key[ownerKey.name] : undefined;

    if (tablePartEntitySet && ownerKey && ownerValue !== undefined) {
      try {
        const result = await this.queryEntities(tablePartEntitySet, {
          top: options.top,
          skip: options.skip,
          filter: buildMetadataEqualityFilter(ownerKey.name, ownerValue, ownerKey.type),
        });
        return {
          sourceSystem: this.candidate.name,
          entitySet,
          key,
          tablePart,
          tablePartEntitySet,
          source: "separate-entity-set",
          count: result.count,
          raw: result.raw,
        };
      } catch {
        // Inline fallback below covers configurations where separate table-part sets are restricted.
      }
    }

    const entity = await this.getEntityRaw(entitySet, key);
    const rows = isRecord(entity?.raw) && Array.isArray(entity.raw[tablePart]) ? entity.raw[tablePart] : [];
    const skip = Math.trunc(Math.max(options.skip ?? 0, 0));
    const top = boundedTop(options.top);
    const value = rows.slice(skip, skip + top);
    return {
      sourceSystem: this.candidate.name,
      entitySet,
      key,
      tablePart,
      tablePartEntitySet,
      source: "inline",
      count: value.length,
      raw: { value },
    };
  }

  async discoverAttachmentCollections(filter?: string, limit = 50): Promise<AttachmentDiscoveryResult> {
    const effectiveLimit = Math.trunc(Math.min(Math.max(limit, 1), 500));
    if (this.isMock()) {
      return {
        sourceSystem: "mock",
        totalAttachmentCollections: 0,
        returnedAttachmentCollections: 0,
        collections: [],
        notes: ["Mock adapter has no attachment collections."],
      };
    }

    const filterLower = filter?.trim().toLowerCase();
    const model = await this.getMetadataModel();
    const attachmentCollections = model.entitySets
      .filter((entitySet) => isAttachmentEntitySet(entitySet.name))
      .filter((entitySet) => !filterLower || entitySet.name.toLowerCase().includes(filterLower));

    const collections = attachmentCollections.slice(0, effectiveLimit).map((entitySet) => ({
      entitySet: entitySet.name,
      kind: attachmentKind(entitySet.name),
      keys: entitySet.keys,
      likelyOwnerFields: likelyAttachmentOwnerFields(entitySet),
      streamFields: attachmentStreamFields(entitySet),
    }));

    return {
      sourceSystem: this.candidate.name,
      totalAttachmentCollections: attachmentCollections.length,
      returnedAttachmentCollections: collections.length,
      collections,
      notes: [
        "Attachment collections are detected from 1C naming conventions and metadata shape.",
        "Binary content download remains experimental because observed stream reads returned empty bodies in production.",
      ],
    };
  }

  async findAttachments(
    attachmentEntitySet: string,
    ownerKey: string,
    options: Pick<RawQueryOptions, "top" | "skip"> & { ownerField?: string } = {},
  ): Promise<AttachmentFindResult> {
    if (this.isMock()) {
      return {
        sourceSystem: "mock",
        attachmentEntitySet,
        ownerKey,
        ownerField: options.ownerField ?? null,
        count: 0,
        raw: { value: [] },
        triedOwnerFields: options.ownerField ? [options.ownerField] : [],
      };
    }

    const model = await this.getMetadataModel();
    const attachmentModel = model.entitySets.find((item) => item.name === attachmentEntitySet);
    if (!attachmentModel) {
      throw new Error(`Attachment entity set not found in metadata: ${attachmentEntitySet}.`);
    }

    const ownerFields = options.ownerField ? [options.ownerField] : likelyAttachmentOwnerFields(attachmentModel);
    if (ownerFields.length === 0) {
      throw new Error(`No likely owner key fields found for attachment entity set: ${attachmentEntitySet}.`);
    }

    let firstEmptyResult: AttachmentFindResult | null = null;
    for (const ownerField of ownerFields) {
      try {
        const ownerProperty = attachmentModel.properties.find((property) => property.name === ownerField);
        const result = await this.queryEntities(attachmentEntitySet, {
          top: options.top,
          skip: options.skip,
          filter: buildMetadataEqualityFilter(ownerField, ownerKey, ownerProperty?.type ?? "Edm.Guid"),
        });
        const found = {
          sourceSystem: this.candidate.name,
          attachmentEntitySet,
          ownerKey,
          ownerField,
          count: result.count,
          raw: result.raw,
          triedOwnerFields: ownerFields,
        };
        if (result.count > 0) {
          return found;
        }
        firstEmptyResult ??= found;
      } catch {
        // Try the next likely owner field.
      }
    }

    if (firstEmptyResult) {
      return firstEmptyResult;
    }

    return {
      sourceSystem: this.candidate.name,
      attachmentEntitySet,
      ownerKey,
      ownerField: null,
      count: 0,
      raw: { value: [] },
      triedOwnerFields: ownerFields,
    };
  }

  async findOwnerAttachments(
    ownerKey: string,
    options: { filter?: string; limit?: number; top?: number } = {},
  ): Promise<AttachmentOwnerScanResult> {
    const effectiveLimit = Math.trunc(Math.min(Math.max(options.limit ?? 100, 1), 500));
    const top = boundedTop(options.top ?? 5);

    if (this.isMock()) {
      return {
        sourceSystem: "mock",
        ownerKey,
        filter: options.filter?.trim() || null,
        checkedCollections: 0,
        checkedOwnerFields: 0,
        matches: [],
        errors: [],
        notes: ["Mock adapter has no attachment collections."],
      };
    }

    const filterLower = options.filter?.trim().toLowerCase();
    const model = await this.getMetadataModel();
    const attachmentCollections = model.entitySets
      .filter((entitySet) => isAttachmentEntitySet(entitySet.name))
      .filter((entitySet) => !filterLower || entitySet.name.toLowerCase().includes(filterLower))
      .slice(0, effectiveLimit);
    const matches: AttachmentOwnerScanResult["matches"] = [];
    const errors: AttachmentOwnerScanResult["errors"] = [];
    let checkedOwnerFields = 0;

    for (const attachmentModel of attachmentCollections) {
      const ownerFields = likelyAttachmentOwnerFields(attachmentModel);
      for (const ownerField of ownerFields) {
        checkedOwnerFields += 1;
        try {
          const ownerProperty = attachmentModel.properties.find((property) => property.name === ownerField);
          const result = await this.queryEntities(attachmentModel.name, {
            top,
            filter: buildMetadataEqualityFilter(ownerField, ownerKey, ownerProperty?.type ?? "Edm.Guid"),
          });
          if (result.count > 0) {
            matches.push({
              attachmentEntitySet: attachmentModel.name,
              ownerField,
              count: result.count,
              raw: result.raw,
            });
          }
        } catch (error) {
          errors.push({
            attachmentEntitySet: attachmentModel.name,
            ownerField,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return {
      sourceSystem: this.candidate.name,
      ownerKey,
      filter: options.filter?.trim() || null,
      checkedCollections: attachmentCollections.length,
      checkedOwnerFields,
      matches,
      errors,
      notes: [
        "Scans OData-exposed attachment collections only; some 1C web-client attached-file catalogs may be unavailable in $metadata.",
        "Polymorphic owner fields can be exposed in metadata but rejected by 1C OData filters.",
      ],
    };
  }

  async getAttachmentMetadata(attachmentEntitySet: string, key: RawEntityKey): Promise<AttachmentMetadataResult | null> {
    const raw = await this.getEntityRaw(attachmentEntitySet, key);
    if (!raw) {
      return null;
    }

    if (this.isMock()) {
      return { sourceSystem: "mock", attachmentEntitySet, key, streamFields: [], raw: raw.raw };
    }

    const model = await this.getMetadataModel();
    const attachmentModel = model.entitySets.find((item) => item.name === attachmentEntitySet);
    return {
      sourceSystem: this.candidate.name,
      attachmentEntitySet,
      key,
      streamFields: attachmentModel ? attachmentStreamFields(attachmentModel) : [],
      raw: raw.raw,
    };
  }

  async getAttachmentContent(
    attachmentEntitySet: string,
    key: RawEntityKey,
    options: { streamField?: string; maxBytes?: number } = {},
  ): Promise<AttachmentContentResult> {
    const maxBytes = Math.trunc(Math.min(Math.max(options.maxBytes ?? 1_048_576, 1), 5_242_880));
    if (this.isMock()) {
      return {
        sourceSystem: "mock",
        attachmentEntitySet,
        key,
        selectedStreamField: null,
        contentType: null,
        byteLength: 0,
        sha256: null,
        contentBase64: null,
        truncated: false,
        maxBytes,
        storagePath: null,
        attempts: [],
        notes: ["Mock adapter has no binary attachment content."],
      };
    }

    const model = await this.getMetadataModel();
    const attachmentModel = model.entitySets.find((item) => item.name === attachmentEntitySet);
    if (!attachmentModel) {
      throw new Error(`Attachment entity set not found in metadata: ${attachmentEntitySet}.`);
    }

    const streamFields = options.streamField ? [options.streamField] : attachmentStreamFields(attachmentModel);
    const predicates = await this.keyPredicateCandidates(attachmentEntitySet, key);
    const attempts: AttachmentContentResult["attempts"] = [];

    for (const predicate of predicates) {
      for (const streamField of streamFields) {
        const url = `${this.entityUrl(attachmentEntitySet)}${predicate}/${encodeURIComponent(streamField)}/$value`;
        try {
          const response = await this.request(url, { accept: "application/octet-stream, */*" });
          const bytes = Buffer.from(await response.arrayBuffer());
          const attempt = {
            source: "odata-stream" as const,
            streamField,
            url,
            ok: response.ok,
            status: response.status,
            contentType: response.headers.get("content-type"),
            contentLengthHeader: response.headers.get("content-length"),
            byteLength: bytes.length,
            error: response.ok ? null : `${response.status} ${response.statusText}`,
          };
          attempts.push(attempt);

          if (response.ok && bytes.length > 0) {
            const selected = bytes.subarray(0, maxBytes);
            return {
              sourceSystem: this.candidate.name,
              attachmentEntitySet,
              key,
              selectedStreamField: streamField,
              contentType: attempt.contentType,
              byteLength: bytes.length,
              sha256: createHash("sha256").update(bytes).digest("hex"),
              contentBase64: selected.toString("base64"),
              truncated: bytes.length > maxBytes,
              maxBytes,
              storagePath: null,
              attempts,
              notes: ["Content is returned as base64 and bounded by maxBytes."],
            };
          }
        } catch (error) {
          attempts.push({
            source: "odata-stream",
            streamField,
            url,
            ok: false,
            status: 0,
            contentType: null,
            contentLengthHeader: null,
            byteLength: 0,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    const httpServiceResult = await this.tryReadAttachmentHttpService(
      attachmentEntitySet,
      key,
      streamFields.length > 0 ? streamFields : ["ФайлХранилище"],
      maxBytes,
      attempts,
    );
    if (httpServiceResult) {
      return httpServiceResult;
    }

    const volumeResult = await this.tryReadAttachmentVolumeFile(attachmentEntitySet, key, maxBytes, attempts);
    if (volumeResult) {
      return volumeResult;
    }

    return {
      sourceSystem: this.candidate.name,
      attachmentEntitySet,
      key,
      selectedStreamField: null,
      contentType: null,
      byteLength: 0,
      sha256: null,
      contentBase64: null,
      truncated: false,
      maxBytes,
      storagePath: null,
      attempts,
      notes: [
        "No non-empty stream content was returned for the tried stream fields.",
        "For 1C files stored in external volumes, OData metadata may be readable while stream payloads are unavailable or empty.",
      ],
    };
  }

  async downloadAttachment(
    attachmentEntitySet: string,
    key: RawEntityKey,
    options: { streamField?: string; maxBytes?: number } = {},
  ): Promise<AttachmentDownloadResult> {
    const content = await this.getAttachmentContent(attachmentEntitySet, key, {
      ...options,
      streamField: options.streamField ?? "ФайлХранилище",
    });
    if (!content.contentBase64 || content.byteLength <= 0) {
      return {
        sourceSystem: content.sourceSystem,
        attachmentEntitySet,
        key,
        downloaded: false,
        filePath: null,
        fileName: null,
        byteLength: 0,
        contentType: content.contentType,
        sha256: content.sha256,
        truncated: false,
        maxBytes: content.maxBytes,
        storagePath: content.storagePath,
        attempts: content.attempts,
        notes: [
          ...content.notes,
          "No local file was written because no non-empty attachment content was available.",
        ],
      };
    }

    const metadata = await this.getAttachmentMetadata(attachmentEntitySet, key);
    const fileName = this.attachmentFileName(metadata?.raw, key);
    const outputDir = path.resolve(process.cwd(), ".onec-attachments", safePathSegment(attachmentEntitySet));
    await mkdir(outputDir, { recursive: true });
    const filePath = path.resolve(outputDir, fileName);
    if (!filePath.startsWith(`${outputDir}${path.sep}`)) {
      throw new Error("Resolved attachment download path escaped the output directory.");
    }

    await writeFile(filePath, Buffer.from(content.contentBase64, "base64"));

    return {
      sourceSystem: content.sourceSystem,
      attachmentEntitySet,
      key,
      downloaded: true,
      filePath,
      fileName,
      byteLength: content.byteLength,
      contentType: content.contentType,
      sha256: content.sha256,
      truncated: content.truncated,
      maxBytes: content.maxBytes,
      storagePath: content.storagePath,
      attempts: content.attempts,
      notes: [
        ...content.notes,
        content.truncated ? "The local file contains only the first maxBytes bytes." : "The local file contains the downloaded content bytes.",
      ],
    };
  }

  async searchEntities(entityType: string, query: string, limit = 20): Promise<EntityRecord[]> {
    const effectiveLimit = Math.trunc(Math.min(Math.max(limit, 1), 100));

    if (this.isMock()) {
      const queryLower = query.toLowerCase();
      return MOCK_ENTITIES.filter((entity) => entity.entityType === entityType)
        .filter((entity) =>
          [entity.displayName, entity.number, entity.counterparty].some(
            (value) => typeof value === "string" && value.toLowerCase().includes(queryLower),
          ),
        )
        .slice(0, effectiveLimit);
    }

    const entityUrl = this.entityUrl(entityType);
    const fields = this.searchFieldsFor(entityType);
    const filter = fields
      .map((field) => `substringof('${query.replaceAll("'", "''")}',${field}) eq true`)
      .join(" or ");
    const params = new URLSearchParams({
      "$format": "json",
      "$top": String(effectiveLimit),
      "$filter": filter,
    });

    try {
      const payload = await this.requestJson<{ value?: unknown[] }>(`${entityUrl}?${params}`);
      return (payload.value ?? [])
        .filter(isRecord)
        .map((item) => this.normalizeEntity(entityType, item))
        .slice(0, effectiveLimit);
    } catch {
      const fallbackParams = new URLSearchParams({
        "$format": "json",
        "$top": String(effectiveLimit),
      });
      const payload = await this.requestJson<{ value?: unknown[] }>(`${entityUrl}?${fallbackParams}`);
      return (payload.value ?? [])
        .filter(isRecord)
        .filter((item) => matchesQuery(item, query))
        .map((item) => this.normalizeEntity(entityType, item))
        .slice(0, effectiveLimit);
    }
  }

  async getEntity(entityType: string, entityId: string): Promise<EntityRecord | null> {
    if (this.isMock()) {
      return MOCK_ENTITIES.find(
        (entity) => entity.entityType === entityType && entity.entityId === entityId,
      ) ?? null;
    }

    const entityUrl = this.entityUrl(entityType);
    const directUrl = `${entityUrl}(guid'${encodeURIComponent(entityId)}')?$format=json`;

    try {
      const payload = await this.requestJson<unknown>(directUrl);
      if (isRecord(payload) && (payload.Ref_Key || payload.Key)) {
        return this.normalizeEntity(entityType, payload);
      }
    } catch {
      // Fall back to filtered lookup below.
    }

    for (const filter of [`Ref_Key eq guid'${entityId}'`, `Key eq guid'${entityId}'`]) {
      const params = new URLSearchParams({
        "$format": "json",
        "$top": "1",
        "$filter": filter,
      });
      try {
        const payload = await this.requestJson<{ value?: unknown[] }>(`${entityUrl}?${params}`);
        const item = (payload.value ?? []).find(isRecord);
        if (item) {
          return this.normalizeEntity(entityType, item);
        }
      } catch {
        // Try the next identifier field.
      }
    }

    return null;
  }

  async findRelatedEntities(
    entityType: string,
    entityId: string,
    limit = 20,
  ): Promise<RelatedEntityResult[]> {
    const entity = await this.getEntity(entityType, entityId);
    if (!entity) {
      return [];
    }

    const related: RelatedEntityResult[] = [];
    for (const [key, value] of Object.entries(entity.rawReference)) {
      if (
        !key.endsWith("_Key") ||
        ["Ref_Key", "Key", "Recorder_Key"].includes(key) ||
        value === null ||
        value === undefined ||
        value === ""
      ) {
        continue;
      }

      related.push({
        entity: {
          sourceSystem: this.candidate.name,
          entityType: key.replace(/_Key$/u, ""),
          entityId: String(value),
          displayName: null,
          number: null,
          date: null,
          status: null,
          counterparty: null,
          amount: null,
          currency: null,
          attributes: {},
          relations: [],
          rawReference: { sourceField: key },
        },
        relationReason: `${key}-reference`,
      });

      if (related.length >= limit) {
        break;
      }
    }

    return related;
  }

  private isMock() {
    return this.config.interfaceMode === "mock";
  }

  private resolveCandidate(): DiscoveryCandidate {
    if (this.config.interfaceMode === "mock") {
      return { name: "mock", url: "mock://local", kind: "mock", authMode: "none" };
    }

    return buildDiscoveryCandidates(this.config)[0] ?? {
      name: "odata-standard",
      url: DEFAULT_ONEC_ODATA_URL,
      kind: "odata",
      authMode: "basic-or-session",
    };
  }

  private entityUrl(entityType: string) {
    return `${this.candidate.url.replace(/\/+$/u, "")}/${encodeURIComponent(entityType)}`;
  }

  private safeODataUrl(input: string) {
    const base = new URL(this.candidate.url);
    const url = new URL(input, base);
    const basePath = base.pathname.replace(/\/+$/u, "");
    if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Navigation URL must belong to the configured 1C OData endpoint.");
    }
    return url;
  }

  private searchFieldsFor(entityType: string) {
    return SEARCH_FIELD_CANDIDATES[entityType] ?? GENERIC_SEARCH_FIELDS;
  }

  private attachmentFileName(raw: unknown, key: RawEntityKey) {
    const record = isRecord(raw) ? raw : {};
    const keyPart = safePathSegment(typeof key === "string" ? key : JSON.stringify(key));
    const description = typeof record.Description === "string" && record.Description.trim()
      ? record.Description
      : typeof record.Описание === "string" && record.Описание.trim()
        ? record.Описание
        : keyPart;
    const extension = typeof record.Расширение === "string" && record.Расширение.trim()
      ? `.${safePathSegment(record.Расширение).replace(/^\.+/u, "")}`
      : "";
    const base = safePathSegment(description).slice(0, 120) || keyPart;
    return `${keyPart}-${base}${extension}`;
  }

  private async tryReadAttachmentVolumeFile(
    attachmentEntitySet: string,
    key: RawEntityKey,
    maxBytes: number,
    attempts: AttachmentContentResult["attempts"],
  ): Promise<AttachmentContentResult | null> {
    const metadata = await this.getEntityRaw(attachmentEntitySet, key);
    if (!isRecord(metadata?.raw)) {
      return null;
    }

    const attachmentPath = typeof metadata.raw.ПутьКФайлу === "string" ? metadata.raw.ПутьКФайлу : null;
    const volumeKey = typeof metadata.raw.Том_Key === "string" ? metadata.raw.Том_Key : null;
    if (!attachmentPath || !volumeKey) {
      return null;
    }

    const volume = await this.followNavigation(attachmentEntitySet, key, "Том");
    if (!isRecord(volume?.raw)) {
      return null;
    }

    const rootPath = typeof volume.raw.ПолныйПутьLinux === "string" && volume.raw.ПолныйПутьLinux.length > 0
      ? volume.raw.ПолныйПутьLinux
      : null;
    if (!rootPath) {
      attempts.push({
        source: "volume-file",
        streamField: "ФайлХранилище",
        url: `volume:${volumeKey}/${attachmentPath}`,
        ok: false,
        status: 0,
        contentType: null,
        contentLengthHeader: null,
        byteLength: 0,
        error: "Attachment volume does not expose a Linux path.",
      });
      return null;
    }

    const normalizedRoot = posixPath.resolve(rootPath);
    const mappedRoot = this.mappedAttachmentVolumeRoot(normalizedRoot);
    const storagePath = posixPath.resolve(mappedRoot, attachmentPath);
    if (storagePath !== mappedRoot && !storagePath.startsWith(`${mappedRoot}/`)) {
      attempts.push({
        source: "volume-file",
        streamField: "ФайлХранилище",
        url: `file:${storagePath}`,
        ok: false,
        status: 0,
        contentType: null,
        contentLengthHeader: null,
        byteLength: 0,
        error: "Attachment path escapes the configured 1C volume root or mapped local root.",
      });
      return null;
    }

    try {
      const fileStat = await stat(storagePath);
      const handle = await open(storagePath, "r");
      try {
        const buffer = Buffer.alloc(Math.min(maxBytes, Number(fileStat.size)));
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
        const selected = buffer.subarray(0, bytesRead);
        attempts.push({
          source: "volume-file",
          streamField: "ФайлХранилище",
          url: `file:${storagePath}`,
          ok: bytesRead > 0,
          status: 200,
          contentType: null,
          contentLengthHeader: String(fileStat.size),
          byteLength: Number(fileStat.size),
          error: bytesRead > 0 ? null : "Volume file is empty.",
        });

        if (bytesRead > 0) {
          return {
            sourceSystem: this.candidate.name,
            attachmentEntitySet,
            key,
            selectedStreamField: "ФайлХранилище",
            contentType: null,
            byteLength: Number(fileStat.size),
            sha256: createHash("sha256").update(selected).digest("hex"),
            contentBase64: selected.toString("base64"),
            truncated: Number(fileStat.size) > maxBytes,
            maxBytes,
            storagePath,
            attempts,
            notes: [
              "Content was read from the 1C external volume path because the OData stream returned no bytes.",
              "sha256 is calculated over the returned bounded content bytes when the file is truncated.",
            ],
          };
        }
      } finally {
        await handle.close();
      }
    } catch (error) {
      attempts.push({
        source: "volume-file",
        streamField: "ФайлХранилище",
        url: `file:${storagePath}`,
        ok: false,
        status: 0,
        contentType: null,
        contentLengthHeader: null,
        byteLength: 0,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return null;
  }

  private async tryReadAttachmentHttpService(
    attachmentEntitySet: string,
    key: RawEntityKey,
    streamFields: string[],
    maxBytes: number,
    attempts: AttachmentContentResult["attempts"],
  ): Promise<AttachmentContentResult | null> {
    if (!this.config.attachmentHttpBaseUrl) {
      return null;
    }

    for (const streamField of streamFields) {
      const url = buildAttachmentHttpServiceUrl(this.config.attachmentHttpBaseUrl, {
        attachmentEntitySet,
        key,
        streamField,
        maxBytes,
      });
      try {
        const response = await this.request(url, { accept: "application/octet-stream, */*" });
        const bytes = Buffer.from(await response.arrayBuffer());
        const attempt = {
          source: "http-service" as const,
          streamField,
          url,
          ok: response.ok,
          status: response.status,
          contentType: response.headers.get("content-type"),
          contentLengthHeader: response.headers.get("content-length"),
          byteLength: bytes.length,
          error: response.ok ? null : `${response.status} ${response.statusText}`,
        };
        attempts.push(attempt);

        if (response.ok && bytes.length > 0) {
          const selected = bytes.subarray(0, maxBytes);
          return {
            sourceSystem: this.candidate.name,
            attachmentEntitySet,
            key,
            selectedStreamField: streamField,
            contentType: attempt.contentType,
            byteLength: bytes.length,
            sha256: createHash("sha256").update(bytes).digest("hex"),
            contentBase64: selected.toString("base64"),
            truncated: bytes.length > maxBytes,
            maxBytes,
            storagePath: null,
            attempts,
            notes: [
              "Content was returned by the configured 1C attachment HTTP service.",
              "The HTTP service is expected to be read-only and to return raw attachment bytes for the requested key.",
            ],
          };
        }
      } catch (error) {
        attempts.push({
          source: "http-service",
          streamField,
          url,
          ok: false,
          status: 0,
          contentType: null,
          contentLengthHeader: null,
          byteLength: 0,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return null;
  }

  private mappedAttachmentVolumeRoot(normalizedRoot: string) {
    for (const mapping of this.config.attachmentVolumeMappings ?? []) {
      const from = posixPath.resolve(mapping.from);
      const to = posixPath.resolve(mapping.to);
      if (normalizedRoot === from) {
        return to;
      }
    }
    return normalizedRoot;
  }

  private async getMetadataModel() {
    this.metadataModelPromise ??= this.loadMetadataModel();
    return this.metadataModelPromise;
  }

  private async keyPredicateCandidates(entitySet: string, key: RawEntityKey) {
    if (typeof key !== "string") {
      return [await this.metadataKeyPredicate(entitySet, key)];
    }

    const predicates: string[] = [];
    try {
      const model = await this.getMetadataModel();
      const entitySetModel = model.entitySets.find((item) => item.name === entitySet);
      if (entitySetModel?.keys.length === 1) {
        predicates.push(buildMetadataKeyPredicate(entitySetModel.keys, { [entitySetModel.keys[0]!.name]: key }));
      }
    } catch {
      // Legacy key fallback below keeps simple raw reads usable if metadata is unavailable.
    }

    predicates.push(buildSimpleKeyPredicate(key, "guid"), buildSimpleKeyPredicate(key, "plain"));
    return [...new Set(predicates)];
  }

  private async metadataKeyPredicate(entitySet: string, keyFields: Record<string, string | number | boolean>) {
    const model = await this.getMetadataModel();
    const entitySetModel = model.entitySets.find((item) => item.name === entitySet);
    if (!entitySetModel) {
      throw new Error(`Entity set not found in metadata: ${entitySet}.`);
    }
    return buildMetadataKeyPredicate(entitySetModel.keys, keyFields);
  }

  private async loadMetadataModel(): Promise<MetadataModel> {
    const metadataUrl = new URL("$metadata", this.candidate.url).toString();
    const response = await this.request(metadataUrl, { accept: "application/xml, text/xml, */*" });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`1C OData metadata request failed: ${response.status} ${response.statusText}\n${text}`);
    }
    return parseODataMetadataModel(text);
  }

  private async requestJson<T>(url: string): Promise<T> {
    const text = await this.requestText(url, "application/json, */*");
    return JSON.parse(text) as T;
  }

  private async requestText(url: string, accept: string): Promise<string> {
    const response = await this.request(url, { accept });
    const text = await response.text();

    if (!response.ok) {
      throw new Error(`1C OData request failed: ${response.status} ${response.statusText}\n${text}`);
    }

    if (!text) {
      throw new Error(`1C OData returned an empty body for ${url}.`);
    }

    return text;
  }

  private async request(url: string, options: { accept: string }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutSeconds * 1000);

    try {
      return await fetch(url, {
        method: "GET",
        signal: controller.signal,
        headers: this.headers(options.accept),
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  private headers(accept: string) {
    const headers: Record<string, string> = { Accept: accept };
    if (this.config.username && this.config.password) {
      const raw = `${this.config.username}:${this.config.password}`;
      headers.Authorization = `Basic ${Buffer.from(raw, "utf8").toString("base64")}`;
    }
    return headers;
  }

  private normalizeEntity(entityType: string, item: Record<string, unknown>): EntityRecord {
    const entityId = item.Ref_Key ?? item.Key ?? item.Recorder_Key ?? item.LineNumber ?? "";
    const relations = Object.entries(item)
      .filter(([key, value]) => key.endsWith("_Key") && value !== null && value !== undefined && value !== "")
      .map(([key, value]) => ({ type: key.replace(/_Key$/u, ""), id: String(value) }));
    const status = asString(item.CRL_СтатусКонтрагента) ?? postedStatus(item.Posted);

    return {
      sourceSystem: this.candidate.name,
      entityType,
      entityId: String(entityId),
      displayName: asString(item.Description) ?? asString(item.НаименованиеПолное) ?? asString(item.Presentation),
      number: asString(item.Number) ?? asString(item.Code) ?? asString(item.ИНН),
      date: asString(item.Date) ?? asString(item.Period),
      status,
      counterparty: asString(item.Counterparty) ?? asString(item.Partner) ?? asString(item.НаименованиеПолное),
      amount: asNumber(item.Amount) ?? asNumber(item.СуммаДокумента),
      currency: asString(item.DocumentCurrency),
      attributes: pickAttributes(item),
      relations,
      rawReference: item,
    };
  }
}

function buildDiscoveryCandidates(config: OneCClientConfig): DiscoveryCandidate[] {
  const candidates: DiscoveryCandidate[] = [];

  if (config.odataUrl) {
    candidates.push({
      name: "configured-odata",
      url: config.odataUrl,
      kind: "odata",
      authMode: "basic-or-session",
    });
  }

  const base = `${sanitizeBaseUrl(config.baseUrl)}/`;
  const baseWithPath = config.basePath ? new URL(`${config.basePath}/`, base).toString() : base;
  candidates.push({
    name: "odata-standard",
    url: new URL("odata/standard.odata/", baseWithPath).toString(),
    kind: "odata",
    authMode: "basic-or-session",
  });
  candidates.push({
    name: "odata-main",
    url: new URL("odata/", baseWithPath).toString(),
    kind: "odata",
    authMode: "basic-or-session",
  });

  return [...new Map(candidates.map((candidate) => [candidate.url, candidate])).values()];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asNumber(value: unknown) {
  return typeof value === "number" ? value : null;
}

function postedStatus(value: unknown) {
  return typeof value === "boolean" ? (value ? "posted" : "draft") : null;
}

function matchesQuery(item: Record<string, unknown>, query: string) {
  const queryLower = query.toLowerCase();
  for (const field of [
    "Description",
    "НаименованиеПолное",
    "Presentation",
    "Code",
    "Number",
    "ИНН",
    "КПП",
    "НазначениеПлатежа",
    "НомерВходящегоДокумента",
    "Комментарий",
  ]) {
    const value = item[field];
    if (typeof value === "string" && value.toLowerCase().includes(queryLower)) {
      return true;
    }
  }

  return false;
}

function pickAttributes(item: Record<string, unknown>) {
  const excluded = new Set([
    "Description",
    "НаименованиеПолное",
    "Presentation",
    "Number",
    "Code",
    "ИНН",
    "КПП",
    "Date",
    "Period",
    "Amount",
    "СуммаДокумента",
    "DocumentCurrency",
    "CRL_СтатусКонтрагента",
  ]);
  const attributes: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(item)) {
    if (!excluded.has(key) && !key.endsWith("_Key")) {
      attributes[key] = value;
    }
  }

  return attributes;
}

function safePathSegment(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/gu, "_")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/^\.+/u, "_")
    .slice(0, 180) || "attachment";
}
