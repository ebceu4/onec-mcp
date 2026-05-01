import { XMLParser } from "fast-xml-parser";

import type { MetadataEntitySetModel, MetadataEntitySetSummary, MetadataModel, MetadataSummary } from "./types.js";

type XmlNode = Record<string, unknown>;

type MetadataOptions = {
  filter?: string;
  limit?: number;
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => ["Schema", "EntityType", "EntitySet", "Property", "PropertyRef", "NavigationProperty"].includes(name),
});

export function parseODataMetadata(
  xml: string,
  options: MetadataOptions = {},
): MetadataSummary {
  const parsed = xmlParser.parse(xml) as XmlNode;
  const entityTypes = collectNodes(parsed, "EntityType");
  const entitySetNodes = collectNodes(parsed, "EntitySet");
  const typeByName = new Map(entityTypes.map((node) => [stringAttribute(node, "Name"), node]));
  const filter = options.filter?.trim().toLowerCase();
  const limit = Math.trunc(Math.min(Math.max(options.limit ?? 50, 1), 500));
  const entitySetDescriptors = entitySetNodes.length > 0
    ? entitySetNodes
        .map((node) => ({
          name: stringAttribute(node, "Name"),
          typeName: stringAttribute(node, "EntityType").split(".").pop() ?? "",
        }))
        .filter((item) => item.name)
    : [...typeByName.keys()].filter(Boolean).map((name) => ({ name, typeName: name }));

  const entitySets = entitySetDescriptors
    .filter((item) => !filter || item.name.toLowerCase().includes(filter))
    .map((item) => summarizeEntitySet(item.name, typeByName.get(item.typeName || item.name)))
    .slice(0, limit);

  return {
    adapterName: "odata",
    status: "ready",
    totalEntitySets: entitySetDescriptors.length,
    returnedEntitySets: entitySets.length,
    entitySets,
    notes: [
      "Metadata is parsed from the OData $metadata document.",
      "Collection fields include table parts and other collection-valued 1C properties.",
      "Stream fields are candidates for binary reads via property/$value, but storage behavior depends on 1C configuration.",
    ],
  };
}

export function parseODataMetadataModel(xml: string): MetadataModel {
  const parsed = xmlParser.parse(xml) as XmlNode;
  const entityTypes = collectNodes(parsed, "EntityType");
  const entitySetNodes = collectNodes(parsed, "EntitySet");
  const typeByName = new Map(entityTypes.map((node) => [stringAttribute(node, "Name"), node]));
  const entitySetDescriptors = entitySetNodes.length > 0
    ? entitySetNodes
        .map((node) => ({
          name: stringAttribute(node, "Name"),
          typeName: stringAttribute(node, "EntityType").split(".").pop() ?? "",
        }))
        .filter((item) => item.name)
    : [...typeByName.keys()].filter(Boolean).map((name) => ({ name, typeName: name }));

  return {
    entitySets: entitySetDescriptors.map((item): MetadataEntitySetModel => {
      const entityType = typeByName.get(item.typeName || item.name);
      const properties = entityType ? collectDirectNodes(entityType, "Property") : [];
      const propertyModels = properties
        .map((node) => ({ name: stringAttribute(node, "Name"), type: stringAttribute(node, "Type") }))
        .filter((property) => property.name);
      const typeByProperty = new Map(propertyModels.map((property) => [property.name, property.type]));
      const keys = entityType ? collectDirectNodes(asRecord(entityType.Key), "PropertyRef") : [];
      const collectionFields = properties
        .filter((node) => stringAttribute(node, "Type").startsWith("Collection("))
        .map((node) => ({ name: stringAttribute(node, "Name"), type: stringAttribute(node, "Type") }))
        .filter((field) => field.name);
      return {
        name: item.name,
        typeName: item.typeName || item.name,
        keys: keys
          .map((node) => stringAttribute(node, "Name"))
          .filter(Boolean)
          .map((name) => ({ name, type: typeByProperty.get(name) ?? "Edm.String" })),
        collectionFields,
        properties: propertyModels,
      };
    }),
  };
}

function summarizeEntitySet(name: string, entityType: XmlNode | undefined): MetadataEntitySetSummary {
  const properties = entityType ? collectDirectNodes(entityType, "Property") : [];
  const navigationProperties = entityType ? collectDirectNodes(entityType, "NavigationProperty") : [];
  const keys = entityType ? collectDirectNodes(asRecord(entityType.Key), "PropertyRef").map((node) => stringAttribute(node, "Name")) : [];
  const typeByProperty = new Map(properties.map((node) => [stringAttribute(node, "Name"), stringAttribute(node, "Type")]));
  const collectionFields = properties
    .filter((node) => stringAttribute(node, "Type").startsWith("Collection("))
    .map((node) => stringAttribute(node, "Name"));
  const streamFields = properties
    .filter((node) => stringAttribute(node, "Type") === "Edm.Stream")
    .map((node) => stringAttribute(node, "Name"));

  return {
    name,
    kind: name.split("_")[0] ?? name,
    keys: keys.filter(Boolean),
    keyTypes: Object.fromEntries(keys.filter(Boolean).map((key) => [key, typeByProperty.get(key) ?? "Edm.String"])),
    propertyCount: properties.length,
    navigationCount: navigationProperties.length,
    collectionFields: collectionFields.filter(Boolean),
    streamFields: streamFields.filter(Boolean),
  };
}

function collectNodes(value: unknown, key: string): XmlNode[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectNodes(item, key));
  }
  if (!isRecord(value)) {
    return [];
  }

  const direct = collectDirectNodes(value, key);
  const nested = Object.entries(value)
    .filter(([entryKey]) => entryKey !== key)
    .flatMap(([, entryValue]) => collectNodes(entryValue, key));
  return [...direct, ...nested];
}

function collectDirectNodes(value: unknown, key: string): XmlNode[] {
  const record = asRecord(value);
  const direct = record[key];
  if (Array.isArray(direct)) {
    return direct.filter(isRecord);
  }
  return isRecord(direct) ? [direct] : [];
}

function asRecord(value: unknown): XmlNode {
  return isRecord(value) ? value : {};
}

function isRecord(value: unknown): value is XmlNode {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringAttribute(record: XmlNode, key: string) {
  const value = record[`@_${key}`] ?? record[key];
  return typeof value === "string" ? value : "";
}
