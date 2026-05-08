import type { OneCClient } from "../../onec-client/index.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { jsonResult } from "../../lib/results.js";

const entityTypeSchema = z.string().trim().min(1);
const entitySetSchema = z.string().trim().min(1);
const entityIdSchema = z.string().trim().min(1);
const metadataFilterSchema = z.string().trim().min(1).optional();
const keyFieldsSchema = z.record(z.union([z.string().trim().min(1), z.number(), z.boolean()])).optional();

const READ_ONLY_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
};

const LOCAL_DOWNLOAD_TOOL_ANNOTATIONS = {
  readOnlyHint: false,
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
    "onec_describe_metadata",
    {
      filter: metadataFilterSchema,
      limit: z.coerce.number().int().min(1).max(500).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ filter, limit }) => jsonResult(await client.describeMetadata(filter, limit)),
  );

  server.tool(
    "onec_query_entities",
    {
      entitySet: entitySetSchema,
      top: z.coerce.number().int().min(1).max(100).optional(),
      skip: z.coerce.number().int().min(0).optional(),
      filter: z.string().trim().min(1).optional(),
      orderBy: z.string().trim().min(1).optional(),
      select: z.array(z.string().trim().min(1)).min(1).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, top, skip, filter, orderBy, select }) =>
      jsonResult(await client.queryEntities(entitySet, { top, skip, filter, orderBy, select })),
  );

  server.tool(
    "onec_count_entities",
    {
      entitySet: entitySetSchema,
      filter: z.string().trim().min(1).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, filter }) => jsonResult(await client.countEntities(entitySet, { filter })),
  );

  server.tool(
    "onec_get_entity_raw",
    {
      entitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, key, keyFields }) => {
      if (!key && !keyFields) {
        throw new Error("onec_get_entity_raw requires either key or keyFields.");
      }
      return jsonResult(await client.getEntityRaw(entitySet, keyFields ?? key!));
    },
  );

  server.tool(
    "onec_follow_navigation",
    {
      entitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
      navigation: z.string().trim().min(1),
      top: z.coerce.number().int().min(1).max(100).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, key, keyFields, navigation, top }) => {
      if (!key && !keyFields) {
        throw new Error("onec_follow_navigation requires either key or keyFields.");
      }
      return jsonResult(await client.followNavigation(entitySet, keyFields ?? key!, navigation, { top }));
    },
  );

  server.tool(
    "onec_follow_navigation_url",
    {
      navigationUrl: z.string().trim().min(1),
      top: z.coerce.number().int().min(1).max(100).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ navigationUrl, top }) => jsonResult(await client.followNavigationUrl(navigationUrl, { top })),
  );

  server.tool(
    "onec_traverse_graph",
    {
      entitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
      depth: z.coerce.number().int().min(0).max(3).optional(),
      maxNodes: z.coerce.number().int().min(1).max(50).optional(),
      includeNavigations: z.array(z.string().trim().min(1)).optional(),
      excludeNavigations: z.array(z.string().trim().min(1)).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, key, keyFields, depth, maxNodes, includeNavigations, excludeNavigations }) => {
      if (!key && !keyFields) {
        throw new Error("onec_traverse_graph requires either key or keyFields.");
      }
      return jsonResult(
        await client.traverseGraph(entitySet, keyFields ?? key!, {
          depth,
          maxNodes,
          includeNavigations,
          excludeNavigations,
        }),
      );
    },
  );

  server.tool(
    "onec_list_table_parts",
    {
      entitySet: entitySetSchema,
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet }) => jsonResult(await client.listTableParts(entitySet)),
  );

  server.tool(
    "onec_get_table_part",
    {
      entitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
      tablePart: z.string().trim().min(1),
      top: z.coerce.number().int().min(1).max(100).optional(),
      skip: z.coerce.number().int().min(0).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ entitySet, key, keyFields, tablePart, top, skip }) => {
      if (!key && !keyFields) {
        throw new Error("onec_get_table_part requires either key or keyFields.");
      }
      return jsonResult(await client.getTablePart(entitySet, keyFields ?? key!, tablePart, { top, skip }));
    },
  );

  server.tool(
    "onec_discover_attachment_collections",
    {
      filter: metadataFilterSchema,
      limit: z.coerce.number().int().min(1).max(500).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ filter, limit }) => jsonResult(await client.discoverAttachmentCollections(filter, limit)),
  );

  server.tool(
    "onec_find_attachments",
    {
      attachmentEntitySet: entitySetSchema,
      ownerKey: entityIdSchema,
      ownerField: z.string().trim().min(1).optional(),
      top: z.coerce.number().int().min(1).max(100).optional(),
      skip: z.coerce.number().int().min(0).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ attachmentEntitySet, ownerKey, ownerField, top, skip }) =>
      jsonResult(await client.findAttachments(attachmentEntitySet, ownerKey, { ownerField, top, skip })),
  );

  server.tool(
    "onec_find_owner_attachments",
    {
      ownerKey: entityIdSchema,
      filter: metadataFilterSchema,
      limit: z.coerce.number().int().min(1).max(500).optional(),
      top: z.coerce.number().int().min(1).max(100).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ ownerKey, filter, limit, top }) =>
      jsonResult(await client.findOwnerAttachments(ownerKey, { filter, limit, top })),
  );

  server.tool(
    "onec_get_attachment_metadata",
    {
      attachmentEntitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ attachmentEntitySet, key, keyFields }) => {
      if (!key && !keyFields) {
        throw new Error("onec_get_attachment_metadata requires either key or keyFields.");
      }
      return jsonResult(await client.getAttachmentMetadata(attachmentEntitySet, keyFields ?? key!));
    },
  );

  server.tool(
    "onec_get_attachment_content",
    {
      attachmentEntitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
      streamField: z.string().trim().min(1).optional(),
      maxBytes: z.coerce.number().int().min(1).max(5_242_880).optional(),
    },
    READ_ONLY_TOOL_ANNOTATIONS,
    async ({ attachmentEntitySet, key, keyFields, streamField, maxBytes }) => {
      if (!key && !keyFields) {
        throw new Error("onec_get_attachment_content requires either key or keyFields.");
      }
      return jsonResult(await client.getAttachmentContent(attachmentEntitySet, keyFields ?? key!, { streamField, maxBytes }));
    },
  );

  server.tool(
    "onec_download_attachment",
    {
      attachmentEntitySet: entitySetSchema,
      key: entityIdSchema.optional(),
      keyFields: keyFieldsSchema,
      streamField: z.string().trim().min(1).optional(),
      maxBytes: z.coerce.number().int().min(1).max(5_242_880).optional(),
    },
    LOCAL_DOWNLOAD_TOOL_ANNOTATIONS,
    async ({ attachmentEntitySet, key, keyFields, streamField, maxBytes }) => {
      if (!key && !keyFields) {
        throw new Error("onec_download_attachment requires either key or keyFields.");
      }
      return jsonResult(await client.downloadAttachment(attachmentEntitySet, keyFields ?? key!, { streamField, maxBytes }));
    },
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
