export const ONEC_READ_TOOLS = [
  "onec_tool_inventory",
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
  "onec_search_entities",
  "onec_get_entity",
  "onec_find_related_entities",
] as const;

export const ONEC_WRITE_TOOLS = [
  "onec_download_attachment",
] as const;

export const ONEC_TOOL_CATALOG = [
  ...ONEC_READ_TOOLS.map((name) => ({
    name,
    kind: "read" as const,
    implementation: "implemented" as const,
  })),
  ...ONEC_WRITE_TOOLS.map((name) => ({
    name,
    kind: "write" as const,
    implementation: "implemented" as const,
  })),
];
