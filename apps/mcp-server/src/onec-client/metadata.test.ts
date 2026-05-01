import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseODataMetadata, parseODataMetadataModel } from "./metadata.js";

const METADATA = `<?xml version="1.0" encoding="UTF-8"?>
<edmx:Edmx xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx" Version="1.0">
  <edmx:DataServices>
    <Schema xmlns="http://schemas.microsoft.com/ado/2009/11/edm" Namespace="StandardODATA">
      <EntityType Name="Document_Поступление">
        <Key>
          <PropertyRef Name="Ref_Key"/>
        </Key>
        <Property Name="Ref_Key" Type="Edm.Guid" Nullable="false"/>
        <Property Name="Товары" Type="Collection(StandardODATA.Document_Поступление_Товары_RowType)" Nullable="true"/>
        <Property Name="Файл" Type="Edm.Stream" Nullable="true"/>
        <NavigationProperty Name="Партнер" Relationship="StandardODATA.Document_Поступление_Партнер" FromRole="Begin" ToRole="End"/>
      </EntityType>
      <EntityType Name="Document_Поступление_Товары">
        <Key>
          <PropertyRef Name="Ref_Key"/>
          <PropertyRef Name="LineNumber"/>
        </Key>
        <Property Name="Ref_Key" Type="Edm.Guid" Nullable="false"/>
        <Property Name="LineNumber" Type="Edm.Int64" Nullable="false"/>
        <NavigationProperty Name="Номенклатура" Relationship="StandardODATA.Document_Поступление_Товары_Номенклатура" FromRole="Begin" ToRole="End"/>
      </EntityType>
      <EntityContainer Name="StandardODATA" m:IsDefaultEntityContainer="true" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">
        <EntitySet Name="Document_Поступление" EntityType="StandardODATA.Document_Поступление"/>
        <EntitySet Name="Document_Поступление_Товары" EntityType="StandardODATA.Document_Поступление_Товары"/>
        <EntitySet Name="Alias_Поступление" EntityType="StandardODATA.Document_Поступление"/>
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;

describe("parseODataMetadata", () => {
  it("summarizes keys, navigation, collection, and stream fields", () => {
    const summary = parseODataMetadata(METADATA, { limit: 10 });

    assert.equal(summary.totalEntitySets, 3);
    assert.equal(summary.returnedEntitySets, 3);

    const document = summary.entitySets.find((entitySet) => entitySet.name === "Document_Поступление");
    assert.deepEqual(document?.keys, ["Ref_Key"]);
    assert.deepEqual(document?.collectionFields, ["Товары"]);
    assert.deepEqual(document?.streamFields, ["Файл"]);
    assert.equal(document?.navigationCount, 1);

    const tablePart = summary.entitySets.find((entitySet) => entitySet.name === "Document_Поступление_Товары");
    assert.deepEqual(tablePart?.keys, ["Ref_Key", "LineNumber"]);
    assert.deepEqual(tablePart?.keyTypes, { Ref_Key: "Edm.Guid", LineNumber: "Edm.Int64" });
  });

  it("filters and bounds returned entity sets", () => {
    const summary = parseODataMetadata(METADATA, { filter: "Товары", limit: 1 });

    assert.equal(summary.totalEntitySets, 3);
    assert.equal(summary.returnedEntitySets, 1);
    assert.equal(summary.entitySets[0]?.name, "Document_Поступление_Товары");
  });

  it("uses EntitySet EntityType mapping", () => {
    const summary = parseODataMetadata(METADATA, { filter: "Alias", limit: 1 });

    assert.equal(summary.entitySets[0]?.name, "Alias_Поступление");
    assert.deepEqual(summary.entitySets[0]?.keys, ["Ref_Key"]);
    assert.deepEqual(summary.entitySets[0]?.collectionFields, ["Товары"]);
  });

  it("builds an entity set key model", () => {
    const model = parseODataMetadataModel(METADATA);

    assert.deepEqual(
      model.entitySets.find((entitySet) => entitySet.name === "Document_Поступление_Товары"),
      {
        name: "Document_Поступление_Товары",
        typeName: "Document_Поступление_Товары",
        keys: [
          { name: "Ref_Key", type: "Edm.Guid" },
          { name: "LineNumber", type: "Edm.Int64" },
        ],
        collectionFields: [],
        properties: [
          { name: "Ref_Key", type: "Edm.Guid" },
          { name: "LineNumber", type: "Edm.Int64" },
        ],
      },
    );

    assert.deepEqual(
      model.entitySets.find((entitySet) => entitySet.name === "Document_Поступление")?.collectionFields,
      [{ name: "Товары", type: "Collection(StandardODATA.Document_Поступление_Товары_RowType)" }],
    );
  });
});
