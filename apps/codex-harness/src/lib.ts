import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

export type HarnessMode = "isolated-home" | "overlay";

export type HarnessRunOptions = {
  prompt: string;
  mode?: HarnessMode;
  model?: string;
  artifactName?: string;
  skipBuild?: boolean;
};

export type HarnessRunResult = {
  output: string;
  stdout: string;
  stderr: string;
  outputFile: string;
};

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, "../../..");

function shellQuote(value: string) {
  return JSON.stringify(value);
}

function loadDotEnvFiles() {
  dotenv.config({ path: path.join(repoRoot, ".env.local"), override: false, quiet: true });
  dotenv.config({ path: path.join(repoRoot, ".env"), override: false, quiet: true });
}

function ensureEnv() {
  loadDotEnvFiles();
  process.env.ONEC_INTERFACE_MODE ??= "mock";
}

function buildServer() {
  const result = spawnSync("pnpm", ["--dir", repoRoot, "--filter", "@carely/1c-mcp", "build"], {
    cwd: repoRoot,
    stdio: "inherit",
    env: process.env,
  });

  if (result.status !== 0) {
    throw new Error("Failed to build @carely/1c-mcp.");
  }
}

function resolveServerCommand() {
  return {
    command: "node",
    args: [path.join(repoRoot, "apps/mcp-server/dist/index.js")],
  };
}

export function prepareHarness() {
  ensureEnv();
  buildServer();
}

function createOutputFile(artifactName: string | undefined) {
  const safeName = (artifactName ?? "last-message").replace(/[^a-zA-Z0-9._/-]+/g, "-");
  const outputFile = path.join(repoRoot, ".codex-harness", `${safeName}.txt`);
  mkdirSync(path.dirname(outputFile), { recursive: true });
  return outputFile;
}

function copyIfExists(source: string, target: string) {
  if (existsSync(source)) {
    cpSync(source, target);
  }
}

function createConfigToml() {
  const server = resolveServerCommand();
  return [
    "[features]",
    "rmcp_client = true",
    "",
    `[projects.${shellQuote(repoRoot)}]`,
    'trust_level = "trusted"',
    "",
    "[mcp_servers.onec_under_test]",
    `command = ${shellQuote(server.command)}`,
    `args = [${server.args.map((arg) => shellQuote(arg)).join(", ")}]`,
    'default_tools_approval_mode = "approve"',
    "",
  ].join("\n");
}

function createIsolatedCodexHome(configToml: string) {
  const tempHome = mkdtempSync(path.join(tmpdir(), "1c-mcp-codex-home-"));
  const codexHome = path.join(tempHome, ".codex");
  const sourceCodexHome = path.join(process.env.HOME ?? "", ".codex");
  mkdirSync(codexHome, { recursive: true });

  copyIfExists(path.join(sourceCodexHome, "auth.json"), path.join(codexHome, "auth.json"));
  copyIfExists(path.join(sourceCodexHome, "config.json"), path.join(codexHome, "config.json"));
  copyIfExists(path.join(sourceCodexHome, "installation_id"), path.join(codexHome, "installation_id"));
  writeFileSync(path.join(codexHome, "config.toml"), configToml, "utf8");

  return { tempHome, codexHome };
}

function codexArgs(prompt: string, outputFile: string, model: string | undefined) {
  const args = [
    "exec",
    "--skip-git-repo-check",
    "--ephemeral",
    "--full-auto",
    "--color",
    "never",
    "--cd",
    repoRoot,
    "--output-last-message",
    outputFile,
  ];

  if (model) {
    args.push("--model", model);
  }

  args.push(prompt);
  return args;
}

export function runHarness(options: HarnessRunOptions): HarnessRunResult {
  ensureEnv();
  if (!options.skipBuild) {
    buildServer();
  }

  const mode = options.mode ?? "isolated-home";
  const model = options.model ?? process.env.CODEX_MODEL;
  const outputFile = createOutputFile(options.artifactName);

  if (mode === "overlay") {
    const server = resolveServerCommand();
    const args = codexArgs(options.prompt, outputFile, model);
    args.splice(
      args.length - 1,
      0,
      "-c",
      `mcp_servers.onec_under_test.command=${shellQuote(server.command)}`,
      "-c",
      `mcp_servers.onec_under_test.args=[${server.args.map((arg) => shellQuote(arg)).join(",")}]`,
      "-c",
      'mcp_servers.onec_under_test.default_tools_approval_mode="approve"',
    );
    const result = spawnSync("codex", args, { cwd: repoRoot, stdio: "pipe", env: process.env, encoding: "utf8" });
    if (result.status !== 0) {
      throw new Error(`Codex overlay run failed.\n${result.stdout}\n${result.stderr}`);
    }
    return { output: readFileSync(outputFile, "utf8").trim(), stdout: result.stdout ?? "", stderr: result.stderr ?? "", outputFile };
  }

  const { tempHome, codexHome } = createIsolatedCodexHome(createConfigToml());
  const env = { ...process.env, HOME: tempHome, CODEX_HOME: codexHome };

  try {
    const result = spawnSync("codex", codexArgs(options.prompt, outputFile, model), {
      cwd: repoRoot,
      stdio: "pipe",
      env,
      encoding: "utf8",
    });

    if (result.status !== 0) {
      throw new Error(`Codex isolated harness run failed.\n${result.stdout}\n${result.stderr}`);
    }

    return { output: readFileSync(outputFile, "utf8").trim(), stdout: result.stdout ?? "", stderr: result.stderr ?? "", outputFile };
  } finally {
    rmSync(tempHome, { recursive: true, force: true });
  }
}
