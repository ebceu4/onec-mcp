import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { boundGraphTraversalOptions, extractNavigationLinks, filterNavigationLinks, rawNodeId } from "./graph.js";

describe("graph traversal helpers", () => {
  it("bounds traversal options", () => {
    assert.deepEqual(boundGraphTraversalOptions({ depth: 10, maxNodes: 100 }), {
      depth: 3,
      maxNodes: 50,
      includeNavigations: [],
      excludeNavigations: [],
    });

    assert.deepEqual(boundGraphTraversalOptions({ depth: -1, maxNodes: 0 }), {
      depth: 0,
      maxNodes: 1,
      includeNavigations: [],
      excludeNavigations: [],
    });
  });

  it("extracts OData navigation URLs", () => {
    assert.deepEqual(
      extractNavigationLinks({
        "Партнер@navigationLinkUrl": "Document(guid'1')/Партнер",
        Контрагент: { __deferred: { uri: "Document(guid'1')/Контрагент" } },
      }),
      [
        { name: "Партнер", url: "Document(guid'1')/Партнер" },
        { name: "Контрагент", url: "Document(guid'1')/Контрагент" },
      ],
    );
  });

  it("filters navigation links", () => {
    const links = [
      { name: "Партнер", url: "partner-url" },
      { name: "Контрагент", url: "counterparty-url" },
    ];

    assert.deepEqual(
      filterNavigationLinks(links, {
        depth: 1,
        maxNodes: 10,
        includeNavigations: ["Партнер"],
        excludeNavigations: [],
      }),
      [{ name: "Партнер", url: "partner-url" }],
    );
    assert.deepEqual(
      filterNavigationLinks(links, {
        depth: 1,
        maxNodes: 10,
        includeNavigations: [],
        excludeNavigations: ["Партнер"],
      }),
      [{ name: "Контрагент", url: "counterparty-url" }],
    );
  });

  it("uses OData metadata URI as node id", () => {
    assert.equal(
      rawNodeId({ __metadata: { uri: "https://onec.example.test/odata/Catalog(guid'1')" } }, "fallback"),
      "https://onec.example.test/odata/Catalog(guid'1')",
    );
    assert.equal(rawNodeId({}, "fallback"), "fallback");
  });
});
