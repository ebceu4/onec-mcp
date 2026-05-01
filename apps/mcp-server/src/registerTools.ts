import type { OneCClient } from "./onec-client/index.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerInventoryTool } from "./tools/inventory.js";
import { registerReadTools } from "./tools/read/index.js";

export function registerTools(server: McpServer, client: OneCClient) {
  registerInventoryTool(server);
  registerReadTools(server, client);
}
