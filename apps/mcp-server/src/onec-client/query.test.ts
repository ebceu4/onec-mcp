import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  boundedTop,
  buildMetadataEqualityFilter,
  buildMetadataKeyPredicate,
  buildODataCountQueryString,
  buildODataNavigationQueryString,
  buildODataQueryString,
  buildSimpleKeyPredicate,
} from "./query.js";

describe("buildODataQueryString", () => {
  it("builds bounded OData query parameters", () => {
    const query = buildODataQueryString({
      top: 500,
      skip: -10,
      filter: " Posted eq true ",
      orderBy: " Date desc ",
      select: ["Ref_Key", "Number"],
    });
    const params = new URLSearchParams(query);

    assert.equal(params.get("$format"), "json");
    assert.equal(params.get("$top"), "100");
    assert.equal(params.get("$skip"), "0");
    assert.equal(params.get("$filter"), "Posted eq true");
    assert.equal(params.get("$orderby"), "Date desc");
    assert.equal(params.get("$select"), "Ref_Key,Number");
  });

  it("bounds top with defaults", () => {
    assert.equal(boundedTop(undefined), 20);
    assert.equal(boundedTop(0), 1);
    assert.equal(boundedTop(101), 100);
  });

  it("builds bounded navigation query parameters", () => {
    const withoutTop = new URLSearchParams(buildODataNavigationQueryString());
    assert.equal(withoutTop.get("$format"), "json");
    assert.equal(withoutTop.has("$top"), false);

    const withTop = new URLSearchParams(buildODataNavigationQueryString({ top: 500 }));
    assert.equal(withTop.get("$format"), "json");
    assert.equal(withTop.get("$top"), "100");
  });

  it("builds count query parameters", () => {
    const withoutFilter = new URLSearchParams(buildODataCountQueryString());
    assert.equal(withoutFilter.has("$filter"), false);

    const withFilter = new URLSearchParams(buildODataCountQueryString({ filter: " DeletionMark eq false " }));
    assert.equal(withFilter.get("$filter"), "DeletionMark eq false");
  });

  it("builds simple key predicates", () => {
    assert.equal(buildSimpleKeyPredicate("abc", "guid"), "(guid'abc')");
    assert.equal(buildSimpleKeyPredicate("42", "plain"), "(42)");
    assert.equal(buildSimpleKeyPredicate("O'Hara", "string"), "('O''Hara')");
  });

  it("builds metadata-driven single and composite key predicates", () => {
    assert.equal(
      buildMetadataKeyPredicate([{ name: "Ref_Key", type: "Edm.Guid" }], { Ref_Key: "abc" }),
      "(guid'abc')",
    );
    assert.equal(
      buildMetadataKeyPredicate(
        [
          { name: "Ref_Key", type: "Edm.Guid" },
          { name: "LineNumber", type: "Edm.Int64" },
        ],
        { Ref_Key: "abc", LineNumber: 1 },
      ),
      "(Ref_Key=guid'abc', LineNumber=1)",
    );
  });

  it("builds metadata-driven equality filters", () => {
    assert.equal(buildMetadataEqualityFilter("Ref_Key", "abc", "Edm.Guid"), "Ref_Key eq guid'abc'");
    assert.equal(buildMetadataEqualityFilter("LineNumber", 1, "Edm.Int64"), "LineNumber eq 1");
    assert.equal(buildMetadataEqualityFilter("Code", "O'Hara", "Edm.String"), "Code eq 'O''Hara'");
  });

  it("escapes metadata string key predicates", () => {
    assert.equal(
      buildMetadataKeyPredicate([{ name: "Code", type: "Edm.String" }], { Code: "O'Hara" }),
      "('O''Hara')",
    );
  });
});
