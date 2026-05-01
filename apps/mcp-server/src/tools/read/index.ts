import type { OneCClient } from "../../onec-client/index.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerODataTools } from "./odataTools.js";

export function registerReadTools(server: McpServer, client: OneCClient) {
  registerODataTools(server, client);
}
