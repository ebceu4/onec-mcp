import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { OneCClient } from "./onecClient.js";

function createMockClient() {
  return new OneCClient({
    baseUrl: "https://onec.example.test",
    interfaceMode: "mock",
    timeoutSeconds: 5,
    verifyTls: true,
  });
}

describe("OneCClient mock mode", () => {
  it("reports healthy status", async () => {
    const result = await createMockClient().healthcheck();

    assert.equal(result.status, "ok");
    assert.equal(result.adapterName, "mock");
  });

  it("searches and gets entities", async () => {
    const client = createMockClient();
    const items = await client.searchEntities("Catalog_Контрагенты", "Тестовый", 10);
    const entity = await client.getEntity("Catalog_Контрагенты", "counterparty-1");

    assert.equal(items.length, 1);
    assert.equal(entity?.entityId, "counterparty-1");
  });

  it("returns related references", async () => {
    const related = await createMockClient().findRelatedEntities(
      "Catalog_Контрагенты",
      "counterparty-1",
      10,
    );

    assert.equal(related.length, 1);
    assert.equal(related[0]?.entity.entityId, "partner-1");
  });
});
