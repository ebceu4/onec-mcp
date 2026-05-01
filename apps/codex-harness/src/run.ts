import { parseHarnessMode, parseHarnessModel } from "./cli.js";
import { runHarness } from "./lib.js";

const args = process.argv.slice(2);
const prompt = args.filter((arg) => !arg.startsWith("--")).join(" ").trim();

if (!prompt) {
  throw new Error("Usage: pnpm harness:run -- <prompt>");
}

const result = runHarness({
  prompt,
  mode: parseHarnessMode(args),
  model: parseHarnessModel(args),
});

console.log(result.output);
