import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { ONEC_READ_TOOLS, ONEC_TOOL_CATALOG, ONEC_WRITE_TOOLS } from "../onec-shared/index.js";
import { jsonResult } from "../lib/results.js";

const READ_ONLY_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
};

export function registerInventoryTool(server: McpServer) {
  server.tool("onec_tool_inventory", {}, READ_ONLY_TOOL_ANNOTATIONS, async () =>
    jsonResult({
      read_tools: ONEC_READ_TOOLS,
      write_tools: ONEC_WRITE_TOOLS,
      catalog: ONEC_TOOL_CATALOG,
    }),
  );
}
