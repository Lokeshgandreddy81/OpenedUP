import assert from "node:assert/strict";
import test from "node:test";
import { computeVisibleLensNodeIds, matchesRoadmapLens } from "./roadmapPathLens.js";
import type { RoadmapTopicStatus, RoadmapTreeSection } from "./roadmapProgressStore.js";

const SAMPLE_SECTIONS: RoadmapTreeSection[] = [
  {
    id: "sec-1",
    title: "Foundations",
    stages: [
      {
        id: "st-1",
        node: { id: "internet", title: "Internet", status: "personal" },
        left: [
          {
            id: "g-1",
            parent: { id: "protocols", title: "Protocols" },
            items: [
              { id: "http", title: "HTTP", status: "personal" },
              { id: "soap", title: "SOAP", status: "optional" },
            ],
          },
        ],
      },
      {
        id: "st-2",
        node: { id: "databases", title: "Databases", status: "personal" },
        right: [
          {
            id: "g-2",
            items: [{ id: "postgres", title: "PostgreSQL", status: "personal" }],
          },
        ],
      },
    ],
  },
];

test("matchesRoadmapLens filters essential, status, and text query accurately", () => {
  assert.equal(
    matchesRoadmapLens({ id: "http", title: "HTTP", status: "personal" }, "todo", "essential"),
    true
  );
  assert.equal(
    matchesRoadmapLens({ id: "soap", title: "SOAP", status: "optional" }, "todo", "essential"),
    false
  );
  assert.equal(
    matchesRoadmapLens({ id: "http", title: "HTTP", status: "personal" }, "completed", "remaining"),
    false
  );
  assert.equal(
    matchesRoadmapLens({ id: "http", title: "HTTP", status: "personal" }, "todo", "all", "ht"),
    true
  );
  assert.equal(
    matchesRoadmapLens({ id: "http", title: "HTTP", status: "personal" }, "todo", "all", "xyz"),
    false
  );
});

test("computeVisibleLensNodeIds keeps parent group and stage milestone visible when a leaf matches", () => {
  const statusMap: Record<string, RoadmapTopicStatus> = {
    internet: "completed",
    http: "completed",
    soap: "todo",
    databases: "todo",
    postgres: "in_progress",
  };
  const getStatus = (id: string): RoadmapTopicStatus => statusMap[id] ?? "todo";

  const byQuery = computeVisibleLensNodeIds(SAMPLE_SECTIONS, getStatus, "all", "soap");
  assert.equal(byQuery.isFiltered, true);
  assert.equal(byQuery.directMatchCount, 1);
  assert.equal(byQuery.visibleIds.has("soap"), true);
  assert.equal(byQuery.visibleIds.has("protocols"), true);
  assert.equal(byQuery.visibleIds.has("internet"), true);
  assert.equal(byQuery.visibleIds.has("postgres"), false);

  const byActive = computeVisibleLensNodeIds(SAMPLE_SECTIONS, getStatus, "in_progress");
  assert.equal(byActive.directMatchCount, 1);
  assert.equal(byActive.visibleIds.has("postgres"), true);
  assert.equal(byActive.visibleIds.has("databases"), true);
  assert.equal(byActive.visibleIds.has("internet"), false);
});
