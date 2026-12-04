import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROADMAP_CATALOG } from "../data/roadmapCatalog.js";
import {
  buildConceptEntries,
  searchRoadmapConcepts,
  type RawConceptIndexMap,
} from "./roadmapConceptSearch.js";

test("generated roadmapConceptIndex covers every catalog roadmap with non-empty nodes", () => {
  const rawPath = path.resolve(import.meta.dirname, "../data/roadmapConceptIndex.json");
  const raw = JSON.parse(fs.readFileSync(rawPath, "utf8")) as RawConceptIndexMap;

  for (const entry of ROADMAP_CATALOG) {
    const tuples = raw[entry.id];
    assert.ok(
      Array.isArray(tuples) && tuples.length > 0,
      `Expected indexed concepts for ${entry.id}`
    );
  }

  const built = buildConceptEntries(raw, ROADMAP_CATALOG);
  assert.ok(built.length > 10000, `Expected >10,000 indexed concepts, got ${built.length}`);
});

test("searchRoadmapConcepts ranks exact and prefix matches above loose matches", () => {
  const entries = buildConceptEntries(
    {
      backend: [
        ["oauth", "OAuth", "Authentication"],
        ["oauth-oidc", "OAuth 2.0 & OIDC", "Authentication"],
        ["jwt-flow", "Token validation", "OAuth and JWT"],
      ],
      frontend: [["css-grid", "CSS Grid", "Layouts"]],
    },
    ROADMAP_CATALOG
  );

  const hits = searchRoadmapConcepts(entries, "oauth", "all", 10);
  assert.equal(hits.length, 3);
  assert.equal(hits[0]?.nodeId, "oauth");
  assert.equal(hits[1]?.nodeId, "oauth-oidc");
  assert.equal(hits[2]?.nodeId, "jwt-flow");
});

test("searchRoadmapConcepts respects category filter and minimum length", () => {
  const entries = buildConceptEntries(
    {
      backend: [["oauth", "OAuth", "Authentication"]],
      "best-practice-api-security": [["api-oauth", "OAuth 2.0", "Authorization"]],
    },
    ROADMAP_CATALOG
  );

  assert.deepEqual(searchRoadmapConcepts(entries, "o", "all"), []);
  const onlyBestPractices = searchRoadmapConcepts(entries, "oauth", "best-practices");
  assert.equal(onlyBestPractices.length, 1);
  assert.equal(onlyBestPractices[0]?.roadmapId, "best-practice-api-security");
});
