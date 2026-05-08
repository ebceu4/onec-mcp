import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

import { OneCClient } from "./onecClient.js";

const ATTACHMENT_METADATA = `<?xml version="1.0" encoding="UTF-8"?>
<edmx:Edmx xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx" Version="1.0">
  <edmx:DataServices>
    <Schema xmlns="http://schemas.microsoft.com/ado/2009/11/edm" Namespace="StandardODATA">
      <EntityType Name="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы">
        <Key>
          <PropertyRef Name="Ref_Key"/>
        </Key>
        <Property Name="Ref_Key" Type="Edm.Guid" Nullable="false"/>
        <Property Name="ФайлХранилище" Type="Edm.Stream" Nullable="true"/>
      </EntityType>
      <EntityContainer Name="StandardODATA" m:IsDefaultEntityContainer="true" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">
        <EntitySet Name="Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы" EntityType="StandardODATA.Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

function createMockClient() {
  return new OneCClient({
    baseUrl: "https://onec.example.test",
    interfaceMode: "mock",
    timeoutSeconds: 5,
    verifyTls: true,
  });
}

async function withHttpServer(
  handler: Parameters<typeof createServer>[0],
  run: (baseUrl: string) => Promise<void>,
) {
  const server = createServer(handler);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address === "object");
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

describe("OneCClient", () => {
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

  it("counts entities", async () => {
    const result = await createMockClient().countEntities("Catalog_Контрагенты", {
      filter: " Description eq 'ООО Тестовый контрагент' ",
    });

    assert.equal(result.sourceSystem, "mock");
    assert.equal(result.entitySet, "Catalog_Контрагенты");
    assert.equal(result.count, 1);
    assert.equal(result.filter, "Description eq 'ООО Тестовый контрагент'");
  });

  it("scans owner attachments in mock mode", async () => {
    const result = await createMockClient().findOwnerAttachments("owner-1", { filter: " Файлы " });

    assert.equal(result.sourceSystem, "mock");
    assert.equal(result.ownerKey, "owner-1");
    assert.equal(result.filter, "Файлы");
    assert.equal(result.checkedCollections, 0);
    assert.deepEqual(result.matches, []);
  });

  it("uses configured attachment HTTP service after empty OData stream", async () => {
    let observedServiceUrl: URL | null = null;
    let observedAuth: string | undefined;
    const bytes = Buffer.from("attachment-bytes", "utf8");

    await withHttpServer((request, response) => {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      if (url.pathname === "/odata/$metadata") {
        response.writeHead(200, { "content-type": "application/xml" });
        response.end(ATTACHMENT_METADATA);
        return;
      }

      if (url.pathname.endsWith("/$value")) {
        response.writeHead(200, { "content-type": "application/octet-stream", "content-length": "0" });
        response.end();
        return;
      }

      if (url.pathname === "/hs/mcp/attachment") {
        observedServiceUrl = url;
        observedAuth = request.headers.authorization;
        response.writeHead(200, { "content-type": "application/pdf", "content-length": String(bytes.length) });
        response.end(bytes);
        return;
      }

      response.writeHead(404, { "content-type": "text/plain" });
      response.end("not found");
    }, async (baseUrl) => {
      const client = new OneCClient({
        baseUrl,
        interfaceMode: "odata",
        odataUrl: `${baseUrl}/odata/`,
        username: "user",
        password: "pass",
        timeoutSeconds: 5,
        verifyTls: true,
        attachmentHttpBaseUrl: `${baseUrl}/hs/mcp/attachment`,
      });

      const result = await client.getAttachmentContent(
        "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы",
        "file-1",
        { streamField: "ФайлХранилище", maxBytes: 64 },
      );

      assert.equal(result.contentBase64, bytes.toString("base64"));
      assert.equal(result.contentType, "application/pdf");
      assert.equal(result.attempts.at(-1)?.source, "http-service");
      assert.ok(result.attempts.some((attempt) => attempt.source === "odata-stream"));
    });

    assert.equal(observedServiceUrl?.searchParams.get("entitySet"), "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы");
    assert.equal(observedServiceUrl?.searchParams.get("key"), "file-1");
    assert.equal(observedServiceUrl?.searchParams.get("streamField"), "ФайлХранилище");
    assert.equal(observedServiceUrl?.searchParams.get("maxBytes"), "64");
    assert.equal(observedAuth, `Basic ${Buffer.from("user:pass", "utf8").toString("base64")}`);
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
