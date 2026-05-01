import { runHarness } from "./lib.js";

const result = runHarness({
  artifactName: "smoke",
  prompt: [
    "You are testing the 1C MCP server. You must call the MCP tool named onec_tool_inventory; do not infer from tool descriptions.",
    "Use the tool result to count read_tools and check whether onec_healthcheck is present.",
    "Return a single JSON object with keys ok, readToolsCount, and hasHealthcheck.",
    "Set ok to true only when readToolsCount is greater than 0 and hasHealthcheck is true.",
  ].join("\n"),
});

console.log(result.output);
