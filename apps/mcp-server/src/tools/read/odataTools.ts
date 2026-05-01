import type { OneCClient } from "../../onec-client/index.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { jsonResult } from "../../lib/results.js";

const entityTypeSchema = z.string().trim().min(1);
const entityIdSchema = z.string().trim().min(1);

const READ_ONLY_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
};

export function registerODataTools(server: McpServer, client: OneCClient) {
  server.tool("onec_healthcheck", {}, READ_ONLY_TOOL_ANNOTATIONS, async () =>
    jsonResult(await client.healthcheck()),
  );

  server.tool("onec_list_available_sources", {}, READ_ONLY_TOOL_ANNOTATIONS, async () =>
    jsonResult(client.listAvailableSources()),
  );

  server.tool("onec_describe_capabilities", {}, READ_ONLY_TOOL_ANNOTATIONS, async () =>
    jsonResult(await client.describeCapabilities()),
  );

  server.tool(
    "onec_search_entities",
    {
      entityType: entityTypeSchema,
      query: z.string().trim().min(1),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entityType, query, limit }) =>
      jsonResult(await client.searchEntities(entityType, query, limit)),
  );

  server.tool(
    "onec_get_entity",
    {
      entityType: entityTypeSchema,
      entityId: entityIdSchema,
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entityType, entityId }) => jsonResult(await client.getEntity(entityType, entityId)),
  );

  server.tool(
    "onec_find_related_entities",
    {
      entityType: entityTypeSchema,
      entityId: entityIdSchema,
      limit: z.coerce.number().int().min(1).max(100).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entityType, entityId, limit }) =>
      jsonResult(await client.findRelatedEntities(entityType, entityId, limit)),
  );
}
