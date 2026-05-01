import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  attachmentKind,
  attachmentStreamFields,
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
});
