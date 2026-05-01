export type OneCInterfaceMode = "odata" | "mock";

export type OneCClientConfig = {
  baseUrl: string;
  basePath?: string;
  interfaceMode: OneCInterfaceMode;
  odataUrl?: string;
  username?: string;
  password?: string;
  timeoutSeconds: number;
  verifyTls: boolean;
};

export type DiscoveryCandidate = {
  name: string;
  url: string;
  kind: "odata" | "mock";
  authMode: "basic-or-session" | "none";
};

export type EntityRecord = {
  sourceSystem: string;
  entityType: string;
  entityId: string;
  displayName: string | null;
  number: string | null;
  date: string | null;
  status: string | null;
  counterparty: string | null;
  amount: number | null;
  currency: string | null;
  attributes: Record<string, unknown>;
  relations: Array<Record<string, unknown>>;
  rawReference: Record<string, unknown>;
};

export type SourceDescriptor = {
  name: string;
  url: string;
  kind: string;
  authMode: string;
  reachable: boolean;
  notes?: string;
};

export type CapabilitySummary = {
  adapterName: string;
  status: string;
  entityTypes: string[];
  searchableFields: Record<string, string[]>;
  supportedOperations: string[];
  notes: string[];
};

export type HealthcheckResult = {
  status: "ok" | "degraded" | "error";
  adapterName: string;
  endpoint: string;
  authStatus: string;
  details: string;
};

export type RelatedEntityResult = {
  entity: EntityRecord;
  relationReason: string;
};
