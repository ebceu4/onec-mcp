#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync } from "node:fs";

import { loadWorkingDirEnvFiles } from "./lib/env.js";
import { createOneCClientFromEnv } from "./onec-client/index.js";
import { registerTools } from "./registerTools.js";

loadWorkingDirEnvFiles();

const client = createOneCClientFromEnv();
const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version?: string };

const server = new McpServer({
  name: "carely-1c-mcp",
  version: packageJson.version ?? "0.0.0",
});

registerTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
