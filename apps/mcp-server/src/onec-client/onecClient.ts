import { sanitizeBaseUrl } from "../onec-shared/index.js";

import type {
  CapabilitySummary,
  DiscoveryCandidate,
  EntityRecord,
  HealthcheckResult,
  OneCClientConfig,
  RelatedEntityResult,
  SourceDescriptor,
} from "./types.js";

const SUPPORTED_OPERATIONS = [
  "onec_healthcheck",
  "onec_list_available_sources",
  "onec_describe_capabilities",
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

  private searchFieldsFor(entityType: string) {
    return SEARCH_FIELD_CANDIDATES[entityType] ?? GENERIC_SEARCH_FIELDS;
  }

  private async requestJson<T>(url: string): Promise<T> {
    const response = await this.request(url, { accept: "application/json, */*" });
    const text = await response.text();

    if (!response.ok) {
      throw new Error(`1C OData request failed: ${response.status} ${response.statusText}\n${text}`);
    }

    if (!text) {
      throw new Error(`1C OData returned an empty body for ${url}.`);
    }

    return JSON.parse(text) as T;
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
