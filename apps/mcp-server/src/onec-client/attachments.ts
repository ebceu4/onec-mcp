import type { MetadataEntitySetModel } from "./types.js";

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
    .filter((property) => property.name.endsWith("_Key"))
    .filter((property) => OWNER_FIELD_PATTERNS.some((pattern) => property.name.includes(pattern)))
    .map((property) => property.name);

  return [...new Set(fields)];
}

export function attachmentStreamFields(entitySet: MetadataEntitySetModel) {
  return entitySet.properties
    .filter((property) => property.type === "Edm.Stream")
    .map((property) => property.name);
}
