export const ONEC_READ_TOOLS = [
  "onec_tool_inventory",
  "onec_healthcheck",
  "onec_list_available_sources",
  "onec_describe_capabilities",
  "onec_search_entities",
  "onec_get_entity",
  "onec_find_related_entities",
] as const;

export const ONEC_WRITE_TOOLS = [] as const;

export const ONEC_TOOL_CATALOG = ONEC_READ_TOOLS.map((name) => ({
  name,
  kind: "read" as const,
  implementation: "implemented" as const,
}));
