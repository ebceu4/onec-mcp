import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";

import { prepareHarness, repoRoot, runHarness, type HarnessMode } from "./lib.js";

type Scenario = {
  id: string;
  title: string;
  prompt: string;
  expectTools: string[];
  manual: boolean;
};

type ScenarioConfig = {
  id?: unknown;
  title?: unknown;
  manual?: unknown;
  execution?: unknown;
  evaluation?: unknown;
};

function readBlock(markdown: string) {
  const match = markdown.match(/```yaml qa-scenario\n([\s\S]*?)```/u);
  if (!match?.[1]) {
    throw new Error("Missing ```yaml qa-scenario block.");
  }
  return match[1];
}

function parseScenario(markdown: string): Scenario {
  const parsed = parseYaml(readBlock(markdown)) as ScenarioConfig | null;
  if (!isRecord(parsed)) {
    throw new Error("QA scenario YAML must be an object.");
  }

  const execution = recordField(parsed, "execution");
  const evaluation = recordField(parsed, "evaluation");

  return {
    id: stringField(parsed, "id"),
    title: stringField(parsed, "title"),
    prompt: stringField(execution, "prompt"),
    expectTools: stringArrayField(evaluation, "expectTools"),
    manual: parsed.manual === true,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function recordField(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (!isRecord(value)) {
    throw new Error(`QA scenario YAML field ${key} must be an object.`);
  }
  return value;
}

function stringField(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`QA scenario YAML field ${key} must be a non-empty string.`);
  }
  return value.trim();
}

function stringArrayField(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new Error(`QA scenario YAML field ${key} must be a string array.`);
  }
  return value.map((item) => item.trim());
}

function parseCalledTools(stdout: string) {
  const calls = new Set<string>();
  for (const match of stdout.matchAll(/tool\s+onec_under_test\.([a-zA-Z0-9_]+)\(/gu)) {
    if (match[1]) {
      calls.add(match[1]);
    }
  }
  for (const match of stdout.matchAll(/mcp:\s+onec_under_test\/([a-zA-Z0-9_]+)\s+started/gu)) {
    if (match[1]) {
      calls.add(match[1]);
    }
  }
  return [...calls];
}

function buildPrompt(prompt: string) {
  return [
    "You are answering a real user request in a session that may expose MCP tools.",
    "If 1C data or capabilities are needed, use the available MCP tools instead of guessing.",
    "Do not use shell commands or custom MCP clients for 1C checks; call the exposed 1C MCP tools directly.",
    "Return a single valid JSON object with no markdown fences and no extra commentary.",
    "",
    prompt.trim(),
  ].join("\n");
}

export function loadScenarioById(id: string) {
  return parseScenario(readFileSync(path.join(repoRoot, "qa/scenarios", `${id}.md`), "utf8"));
}

export function loadAllScenarios() {
  return readdirSync(path.join(repoRoot, "qa/scenarios"))
    .filter((entry) => entry.endsWith(".md") && entry !== "index.md")
    .sort((left, right) => left.localeCompare(right))
    .map((entry) => parseScenario(readFileSync(path.join(repoRoot, "qa/scenarios", entry), "utf8")))
    .filter((scenario) => !scenario.manual);
}

export function runScenario(id: string, options: { mode?: HarnessMode; model?: string; skipBuild?: boolean } = {}) {
  const scenario = loadScenarioById(id);
  const artifactDir = path.join(repoRoot, ".codex-harness", "scenarios", scenario.id);
  mkdirSync(artifactDir, { recursive: true });
  const result = runHarness({
    prompt: buildPrompt(scenario.prompt),
    artifactName: path.join("scenarios", scenario.id, "last-message"),
    mode: options.mode,
    model: options.model,
    skipBuild: options.skipBuild,
  });
  const transcript = [result.stdout, result.stderr].filter(Boolean).join("\n");
  const calledTools = parseCalledTools(transcript);
  const failedTools = scenario.expectTools.filter((tool) => !calledTools.includes(tool));
  let validJson = true;
  let outputOk = true;

  try {
    const output = JSON.parse(result.output) as { ok?: unknown };
    if (typeof output.ok === "boolean") {
      outputOk = output.ok;
    }
  } catch {
    validJson = false;
  }

  const report = {
    id: scenario.id,
    title: scenario.title,
    ok: validJson && outputOk && failedTools.length === 0,
    validJson,
    outputOk,
    expectedTools: scenario.expectTools,
    calledTools,
    failedTools,
    artifactDir,
  };

  writeFileSync(path.join(artifactDir, "result.json"), JSON.stringify(report, null, 2), "utf8");
  writeFileSync(path.join(artifactDir, "final-output.txt"), result.output, "utf8");
  writeFileSync(path.join(artifactDir, "transcript.log"), transcript, "utf8");
  return report;
}

export function runScenarioSuite(options: { mode?: HarnessMode; model?: string } = {}) {
  prepareHarness();
  const scenarios = loadAllScenarios();
  const results = scenarios.map((scenario) => runScenario(scenario.id, { ...options, skipBuild: true }));
  const passed = results.filter((result) => result.ok).length;

  return {
    ok: passed === results.length,
    total: results.length,
    passed,
    failed: results.length - passed,
    scenarios: results,
  };
}
