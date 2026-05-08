import { OneCClient } from "./onecClient.js";

import type { OneCClientConfig, OneCInterfaceMode } from "./types.js";

const DEFAULT_ONEC_BASE_URL = "http://web-1c.dmz.carely.group";
const DEFAULT_ONEC_BASE_PATH = "web-1c";

function parseBool(value: string | undefined, defaultValue: boolean) {
  if (value === undefined) {
    return defaultValue;
  }

  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function optionalText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function parseAttachmentVolumeMappings(value: string | undefined) {
  return (value ?? "")
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const separatorIndex = item.indexOf("=");
      if (separatorIndex <= 0 || separatorIndex === item.length - 1) {
        throw new Error("ONEC_ATTACHMENT_VOLUME_MAPPINGS must use `1cPath=localPath` entries separated by semicolons.");
      }
      return {
        from: item.slice(0, separatorIndex).trim(),
        to: item.slice(separatorIndex + 1).trim(),
      };
    });
}

export function createOneCConfigFromEnv(env: NodeJS.ProcessEnv = process.env): OneCClientConfig {
  const interfaceMode = (env.ONEC_INTERFACE_MODE ?? "odata").trim().toLowerCase();

  if (!["odata", "mock"].includes(interfaceMode)) {
    throw new Error("ONEC_INTERFACE_MODE must be either `odata` or `mock`.");
  }

  return {
    baseUrl: optionalText(env.ONEC_BASE_URL) ?? DEFAULT_ONEC_BASE_URL,
    basePath: (optionalText(env.ONEC_BASE_PATH) ?? DEFAULT_ONEC_BASE_PATH).replace(/^\/+|\/+$/gu, ""),
    interfaceMode: interfaceMode as OneCInterfaceMode,
    odataUrl: optionalText(env.ONEC_ODATA_URL),
    username: optionalText(env.ONEC_USERNAME),
    password: optionalText(env.ONEC_PASSWORD),
    timeoutSeconds: Number.parseInt(env.ONEC_TIMEOUT_SECONDS ?? "15", 10),
    verifyTls: parseBool(env.ONEC_VERIFY_TLS, false),
    attachmentVolumeMappings: parseAttachmentVolumeMappings(env.ONEC_ATTACHMENT_VOLUME_MAPPINGS),
    attachmentHttpBaseUrl: optionalText(env.ONEC_ATTACHMENT_HTTP_BASE_URL),
  };
}

export function createOneCClientFromEnv(env: NodeJS.ProcessEnv = process.env) {
  return new OneCClient(createOneCConfigFromEnv(env));
}
