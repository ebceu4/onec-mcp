import { parseHarnessMode, parseHarnessModel } from "./cli.js";
import { runScenarioSuite } from "./scenarioLib.js";

const args = process.argv.slice(2);
const result = runScenarioSuite({
  mode: parseHarnessMode(args),
  model: parseHarnessModel(args),
});

console.log(JSON.stringify(result, null, 2));

if (!result.ok) {
  process.exitCode = 1;
}
