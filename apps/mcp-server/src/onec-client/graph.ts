export type NavigationLink = {
  name: string;
  url: string;
};

export type GraphTraversalOptions = {
  depth?: number;
  maxNodes?: number;
  includeNavigations?: string[];
  excludeNavigations?: string[];
};

export type BoundedGraphTraversalOptions = {
  depth: number;
  maxNodes: number;
  includeNavigations: string[];
  excludeNavigations: string[];
};

export function boundGraphTraversalOptions(options: GraphTraversalOptions = {}): BoundedGraphTraversalOptions {
  return {
    depth: Math.trunc(Math.min(Math.max(options.depth ?? 1, 0), 3)),
    maxNodes: Math.trunc(Math.min(Math.max(options.maxNodes ?? 10, 1), 50)),
    includeNavigations: cleanNavigationNames(options.includeNavigations),
    excludeNavigations: cleanNavigationNames(options.excludeNavigations),
  };
}

export function filterNavigationLinks(links: NavigationLink[], options: BoundedGraphTraversalOptions) {
  const include = new Set(options.includeNavigations);
  const exclude = new Set(options.excludeNavigations);
  return links.filter((link) => {
    if (include.size > 0 && !include.has(link.name)) {
      return false;
    }
    return !exclude.has(link.name);
  });
}

export function extractNavigationLinks(raw: unknown): NavigationLink[] {
  const root = unwrapODataResult(raw);
  if (!isRecord(root)) {
    return [];
  }

  const links: NavigationLink[] = [];
  for (const [key, value] of Object.entries(root)) {
    if (key.endsWith("@navigationLinkUrl") && typeof value === "string" && value.length > 0) {
      links.push({ name: key.slice(0, -"@navigationLinkUrl".length), url: value });
      continue;
    }

    const deferredUri = deferredNavigationUri(value);
    if (deferredUri) {
      links.push({ name: key, url: deferredUri });
    }
  }

  return [...new Map(links.map((link) => [`${link.name}\u0000${link.url}`, link])).values()];
}

export function rawNodeId(raw: unknown, fallback: string) {
  const root = unwrapODataResult(raw);
  if (isRecord(root)) {
    const metadata = root.__metadata;
    if (isRecord(metadata) && typeof metadata.uri === "string" && metadata.uri.length > 0) {
      return metadata.uri;
    }
  }
  return fallback;
}

function cleanNavigationNames(values: string[] | undefined) {
  return [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))];
}

function unwrapODataResult(raw: unknown) {
  if (isRecord(raw) && isRecord(raw.d)) {
    return raw.d;
  }
  return raw;
}

function deferredNavigationUri(value: unknown) {
  if (!isRecord(value)) {
    return null;
  }
  const deferred = value.__deferred;
  if (!isRecord(deferred)) {
    return null;
  }
  return typeof deferred.uri === "string" && deferred.uri.length > 0 ? deferred.uri : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
