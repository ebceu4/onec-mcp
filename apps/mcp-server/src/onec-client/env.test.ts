import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createOneCConfigFromEnv } from "./env.js";

describe("createOneCConfigFromEnv", () => {
  it("defaults to the production 1C OData endpoint", () => {
    const config = createOneCConfigFromEnv({});

    assert.equal(config.baseUrl, "http://web-1c.dmz.carely.group");
    assert.equal(config.basePath, "web-1c");
    assert.equal(config.interfaceMode, "odata");
  });
});
