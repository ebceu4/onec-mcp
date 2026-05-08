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
  attachmentVolumeMappings?: Array<{ from: string; to: string }>;
  attachmentHttpBaseUrl?: string;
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

export type MetadataEntitySetSummary = {
  name: string;
  kind: string;
  keys: string[];
  keyTypes: Record<string, string>;
  propertyCount: number;
  navigationCount: number;
  collectionFields: string[];
  streamFields: string[];
};

export type MetadataKeyField = {
  name: string;
  type: string;
};

export type MetadataCollectionField = {
  name: string;
  type: string;
};

export type MetadataProperty = {
  name: string;
  type: string;
};

export type MetadataEntitySetModel = {
  name: string;
  typeName: string;
  keys: MetadataKeyField[];
  collectionFields: MetadataCollectionField[];
  properties: MetadataProperty[];
};

export type MetadataModel = {
  entitySets: MetadataEntitySetModel[];
};

export type MetadataSummary = {
  adapterName: string;
  status: string;
  totalEntitySets: number;
  returnedEntitySets: number;
  entitySets: MetadataEntitySetSummary[];
  notes: string[];
};

export type RawQueryOptions = {
  top?: number;
  skip?: number;
  filter?: string;
  orderBy?: string;
  select?: string[];
};

export type RawGraphTraversalOptions = {
  depth?: number;
  maxNodes?: number;
  includeNavigations?: string[];
  excludeNavigations?: string[];
};

export type RawQueryResult = {
  sourceSystem: string;
  entitySet: string;
  count: number;
  raw: unknown;
};

export type RawCountResult = {
  sourceSystem: string;
  entitySet: string;
  count: number;
  filter: string | null;
};

export type RawEntityKey = string | Record<string, string | number | boolean>;

export type RawGetResult = {
  sourceSystem: string;
  entitySet: string;
  key: RawEntityKey;
  raw: unknown;
};

export type RawNavigationResult = {
  sourceSystem: string;
  entitySet: string;
  key: RawEntityKey;
  navigation: string;
  raw: unknown;
};

export type RawNavigationUrlResult = {
  sourceSystem: string;
  navigationUrl: string;
  raw: unknown;
};

export type RawGraphNode = {
  id: string;
  depth: number;
  raw: unknown;
};

export type RawGraphEdge = {
  from: string;
  to: string;
  navigation: string;
  url: string;
};

export type RawGraphTraversalResult = {
  sourceSystem: string;
  root: {
    entitySet: string;
    key: RawEntityKey;
  };
  depth: number;
  maxNodes: number;
  nodes: RawGraphNode[];
  edges: RawGraphEdge[];
  truncated: boolean;
  failedEdges: Array<{ from: string; navigation: string; url: string; error: string }>;
};

export type TablePartSummary = {
  name: string;
  type: string;
  candidateEntitySet: string;
  existsAsEntitySet: boolean;
};

export type TablePartListResult = {
  sourceSystem: string;
  entitySet: string;
  tableParts: TablePartSummary[];
};

export type TablePartReadResult = {
  sourceSystem: string;
  entitySet: string;
  key: RawEntityKey;
  tablePart: string;
  tablePartEntitySet: string | null;
  source: "separate-entity-set" | "inline";
  count: number;
  raw: unknown;
};

export type AttachmentCollectionSummary = {
  entitySet: string;
  kind: string;
  keys: MetadataKeyField[];
  likelyOwnerFields: string[];
  streamFields: string[];
};

export type AttachmentDiscoveryResult = {
  sourceSystem: string;
  totalAttachmentCollections: number;
  returnedAttachmentCollections: number;
  collections: AttachmentCollectionSummary[];
  notes: string[];
};

export type AttachmentFindResult = {
  sourceSystem: string;
  attachmentEntitySet: string;
  ownerKey: string;
  ownerField: string | null;
  count: number;
  raw: unknown;
  triedOwnerFields: string[];
};

export type AttachmentOwnerScanMatch = {
  attachmentEntitySet: string;
  ownerField: string;
  count: number;
  raw: unknown;
};

export type AttachmentOwnerScanError = {
  attachmentEntitySet: string;
  ownerField: string;
  error: string;
};

export type AttachmentOwnerScanResult = {
  sourceSystem: string;
  ownerKey: string;
  filter: string | null;
  checkedCollections: number;
  checkedOwnerFields: number;
  matches: AttachmentOwnerScanMatch[];
  errors: AttachmentOwnerScanError[];
  notes: string[];
};

export type AttachmentMetadataResult = {
  sourceSystem: string;
  attachmentEntitySet: string;
  key: RawEntityKey;
  streamFields: string[];
  raw: unknown;
};

export type AttachmentContentAttempt = {
  source: "odata-stream" | "volume-file" | "http-service";
  streamField: string;
  url: string;
  ok: boolean;
  status: number;
  contentType: string | null;
  contentLengthHeader: string | null;
  byteLength: number;
  error: string | null;
};

export type AttachmentContentResult = {
  sourceSystem: string;
  attachmentEntitySet: string;
  key: RawEntityKey;
  selectedStreamField: string | null;
  contentType: string | null;
  byteLength: number;
  sha256: string | null;
  contentBase64: string | null;
  truncated: boolean;
  maxBytes: number;
  storagePath: string | null;
  attempts: AttachmentContentAttempt[];
  notes: string[];
};

export type AttachmentDownloadResult = {
  sourceSystem: string;
  attachmentEntitySet: string;
  key: RawEntityKey;
  downloaded: boolean;
  filePath: string | null;
  fileName: string | null;
  byteLength: number;
  contentType: string | null;
  sha256: string | null;
  truncated: boolean;
  maxBytes: number;
  storagePath: string | null;
  attempts: AttachmentContentAttempt[];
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
