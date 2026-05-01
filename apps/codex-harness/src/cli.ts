import type { HarnessMode } from "./lib.js";

export function parseHarnessMode(args: string[]): HarnessMode {
  const index = args.indexOf("--mode");
  return index >= 0 && args[index + 1] ? (args[index + 1] as HarnessMode) : "isolated-home";
}

export function parseHarnessModel(args: string[]) {
  const index = args.indexOf("--model");
  return index >= 0 && args[index + 1] ? args[index + 1] : undefined;
}
