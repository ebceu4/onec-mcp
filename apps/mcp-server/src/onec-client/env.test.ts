import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createOneCConfigFromEnv, parseAttachmentVolumeMappings } from "./env.js";

describe("createOneCConfigFromEnv", () => {
  it("defaults to the production 1C OData endpoint", () => {
    const config = createOneCConfigFromEnv({});

    assert.equal(config.baseUrl, "http://web-1c.dmz.carely.group");
    assert.equal(config.basePath, "web-1c");
    assert.equal(config.interfaceMode, "odata");
  });

  it("parses attachment volume mappings", () => {
    assert.deepEqual(
      parseAttachmentVolumeMappings("/mnt/vdb/docs=/Volumes/onec-docs; /data/files = /srv/files "),
      [
        { from: "/mnt/vdb/docs", to: "/Volumes/onec-docs" },
        { from: "/data/files", to: "/srv/files" },
      ],
    );

    assert.deepEqual(
      createOneCConfigFromEnv({ ONEC_ATTACHMENT_VOLUME_MAPPINGS: "/mnt/vdb/docs=/Volumes/onec-docs" }).attachmentVolumeMappings,
      [{ from: "/mnt/vdb/docs", to: "/Volumes/onec-docs" }],
    );
  });

  it("parses the optional attachment HTTP service URL", () => {
    const config = createOneCConfigFromEnv({
      ONEC_ATTACHMENT_HTTP_BASE_URL: " https://onec.example.test/web-1c/hs/mcp/attachment ",
    });

    assert.equal(config.attachmentHttpBaseUrl, "https://onec.example.test/web-1c/hs/mcp/attachment");
  });
});
