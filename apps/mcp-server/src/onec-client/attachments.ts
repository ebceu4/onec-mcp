import type { MetadataEntitySetModel, RawEntityKey } from "./types.js";

const OWNER_FIELD_PATTERNS = ["Владелец", "Объект", "Owner", "Object"];

export function isAttachmentEntitySet(entitySetName: string) {
  return entitySetName === "Catalog_Файлы" ||
    entitySetName === "Catalog_ВерсииФайлов" ||
    entitySetName.includes("ПрисоединенныеФайлы");
}

export function attachmentKind(entitySetName: string) {
  if (entitySetName === "Catalog_Файлы" || entitySetName === "Catalog_ВерсииФайлов") {
    return "file-catalog";
  }
  if (entitySetName.includes("ПрисоединенныеФайлы")) {
    return "attached-file-catalog";
  }
  return "unknown";
}

export function likelyAttachmentOwnerFields(entitySet: MetadataEntitySetModel) {
  const fields = entitySet.properties
    .filter((property) => OWNER_FIELD_PATTERNS.some((pattern) => property.name.includes(pattern)))
    .filter((property) => property.name.endsWith("_Key") || hasCompanionTypeField(entitySet, property.name))
    .map((property) => property.name);

  return [...new Set(fields)];
}

export function attachmentStreamFields(entitySet: MetadataEntitySetModel) {
  return entitySet.properties
    .filter((property) => property.type === "Edm.Stream")
    .map((property) => property.name);
}

export function buildAttachmentHttpServiceUrl(
  baseUrl: string,
  options: { attachmentEntitySet: string; key: RawEntityKey; streamField: string; maxBytes: number },
) {
  const url = new URL(baseUrl);
  url.searchParams.set("entitySet", options.attachmentEntitySet);
  if (typeof options.key === "string") {
    url.searchParams.set("key", options.key);
  } else {
    url.searchParams.set("keyFields", JSON.stringify(options.key));
  }
  url.searchParams.set("streamField", options.streamField);
  url.searchParams.set("maxBytes", String(options.maxBytes));
  return url.toString();
}

function hasCompanionTypeField(entitySet: MetadataEntitySetModel, fieldName: string) {
  return entitySet.properties.some((property) => property.name === `${fieldName}_Type`);
}
