import type { MetadataKeyField, RawQueryOptions } from "./types.js";

export function boundedTop(value: number | undefined, defaultValue = 20) {
  return Math.trunc(Math.min(Math.max(value ?? defaultValue, 1), 100));
}

export function buildODataQueryString(options: RawQueryOptions = {}) {
  const params = new URLSearchParams({
    "$format": "json",
    "$top": String(boundedTop(options.top)),
  });

  if (options.skip !== undefined) {
    params.set("$skip", String(Math.trunc(Math.max(options.skip, 0))));
  }
  if (options.filter?.trim()) {
    params.set("$filter", options.filter.trim());
  }
  if (options.orderBy?.trim()) {
    params.set("$orderby", options.orderBy.trim());
  }
  if (options.select?.length) {
    params.set("$select", options.select.map((field) => field.trim()).filter(Boolean).join(","));
  }

  return params.toString();
}

export function buildODataCountQueryString(options: Pick<RawQueryOptions, "filter"> = {}) {
  const params = new URLSearchParams();
  if (options.filter?.trim()) {
    params.set("$filter", options.filter.trim());
  }
  return params.toString();
}

export function buildODataNavigationQueryString(options: Pick<RawQueryOptions, "top"> = {}) {
  const params = new URLSearchParams({ "$format": "json" });
  if (options.top !== undefined) {
    params.set("$top", String(boundedTop(options.top)));
  }
  return params.toString();
}

export function buildSimpleKeyPredicate(key: string, keyType: "guid" | "plain" | "string" = "guid") {
  const trimmed = key.trim();
  if (keyType === "guid") {
    return `(guid'${trimmed}')`;
  }
  if (keyType === "string") {
    return `('${trimmed.replaceAll("'", "''")}')`;
  }
  return `(${trimmed})`;
}

export function buildMetadataKeyPredicate(
  keys: MetadataKeyField[],
  keyFields: Record<string, string | number | boolean>,
) {
  if (keys.length === 0) {
    throw new Error("Entity set metadata does not define key fields.");
  }

  const missingKeys = keys.filter((key) => keyFields[key.name] === undefined || keyFields[key.name] === null);
  if (missingKeys.length > 0) {
    throw new Error(`Missing key fields: ${missingKeys.map((key) => key.name).join(", ")}.`);
  }

  if (keys.length === 1) {
    return `(${formatKeyValue(keyFields[keys[0]!.name]!, keys[0]!.type)})`;
  }

  return `(${keys.map((key) => `${key.name}=${formatKeyValue(keyFields[key.name]!, key.type)}`).join(", ")})`;
}

export function buildMetadataEqualityFilter(field: string, value: string | number | boolean, type: string) {
  return `${field} eq ${formatKeyValue(value, type)}`;
}

function formatKeyValue(value: string | number | boolean, type: string) {
  if (type === "Edm.Guid") {
    return `guid'${String(value).trim()}'`;
  }
  if (["Edm.Int16", "Edm.Int32", "Edm.Int64", "Edm.Double", "Edm.Decimal"].includes(type)) {
    return String(value).trim();
  }
  if (type === "Edm.Boolean") {
    return String(value).toLowerCase() === "true" ? "true" : "false";
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}
