import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  attachmentKind,
  attachmentStreamFields,
  buildAttachmentHttpServiceUrl,
  isAttachmentEntitySet,
  likelyAttachmentOwnerFields,
} from "./attachments.js";

describe("attachment helpers", () => {
  it("detects attachment entity set names", () => {
    assert.equal(isAttachmentEntitySet("Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы"), true);
    assert.equal(isAttachmentEntitySet("Catalog_Файлы"), true);
    assert.equal(isAttachmentEntitySet("Catalog_Контрагенты"), false);
  });

  it("classifies attachment entity set kinds", () => {
    assert.equal(attachmentKind("Catalog_Файлы"), "file-catalog");
    assert.equal(attachmentKind("Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы"), "attached-file-catalog");
  });

  it("finds likely owner and stream fields", () => {
    const entitySet = {
      name: "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы",
      typeName: "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы",
      keys: [{ name: "Ref_Key", type: "Edm.Guid" }],
      collectionFields: [],
      properties: [
        { name: "Ref_Key", type: "Edm.Guid" },
        { name: "ВладелецФайла_Key", type: "Edm.Guid" },
        { name: "ДанныеФайла", type: "Edm.Stream" },
      ],
    };

    assert.deepEqual(likelyAttachmentOwnerFields(entitySet), ["ВладелецФайла_Key"]);
    assert.deepEqual(attachmentStreamFields(entitySet), ["ДанныеФайла"]);
  });

  it("finds polymorphic owner fields with companion type fields", () => {
    const entitySet = {
      name: "Catalog_Файлы",
      typeName: "Catalog_Файлы",
      keys: [{ name: "Ref_Key", type: "Edm.Guid" }],
      collectionFields: [],
      properties: [
        { name: "Ref_Key", type: "Edm.Guid" },
        { name: "ВладелецФайла", type: "Edm.Guid" },
        { name: "ВладелецФайла_Type", type: "Edm.String" },
        { name: "ФайлХранилище", type: "Edm.Stream" },
      ],
    };

    assert.deepEqual(likelyAttachmentOwnerFields(entitySet), ["ВладелецФайла"]);
  });

  it("builds custom attachment HTTP service URLs", () => {
    const stringKeyUrl = new URL(buildAttachmentHttpServiceUrl("https://onec.example.test/hs/mcp/attachment", {
      attachmentEntitySet: "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы",
      key: "file-1",
      streamField: "ФайлХранилище",
      maxBytes: 65536,
    }));

    assert.equal(stringKeyUrl.searchParams.get("entitySet"), "Catalog_ДоговорыКонтрагентовПрисоединенныеФайлы");
    assert.equal(stringKeyUrl.searchParams.get("key"), "file-1");
    assert.equal(stringKeyUrl.searchParams.get("streamField"), "ФайлХранилище");
    assert.equal(stringKeyUrl.searchParams.get("maxBytes"), "65536");

    const compositeKeyUrl = new URL(buildAttachmentHttpServiceUrl("https://onec.example.test/hs/mcp/attachment", {
      attachmentEntitySet: "Document_TablePart",
      key: { Ref_Key: "doc-1", LineNumber: 1 },
      streamField: "ДанныеФайла",
      maxBytes: 1024,
    }));

    assert.equal(compositeKeyUrl.searchParams.get("keyFields"), JSON.stringify({ Ref_Key: "doc-1", LineNumber: 1 }));
  });
});
