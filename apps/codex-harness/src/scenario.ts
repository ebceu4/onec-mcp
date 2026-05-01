import { parseHarnessMode, parseHarnessModel } from "./cli.js";
import { runScenario } from "./scenarioLib.js";

const args = process.argv.slice(2);
const id = args.find((arg) => !arg.startsWith("--"));

if (!id) {
  throw new Error("Usage: pnpm harness:scenario -- <scenario-id>");
}

const result = runScenario(id, {
  mode: parseHarnessMode(args),
  model: parseHarnessModel(args),
});

console.log(JSON.stringify(result, null, 2));

if (!result.ok) {
  process.exitCode = 1;
}
