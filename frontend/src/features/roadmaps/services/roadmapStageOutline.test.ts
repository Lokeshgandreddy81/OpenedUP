import assert from "node:assert/strict";
import test from "node:test";
import type { RoadmapProgressMap, RoadmapTreeSection } from "./roadmapProgressStore.js";
import { buildRoadmapStageOutline } from "./roadmapStageOutline.js";

test("buildRoadmapStageOutline uses named sections when at least two exist", () => {
  const sections: RoadmapTreeSection[] = [
    {
      id: "sec-1",
      title: "1. Foundations",
      stages: [
        {
          id: "st-1",
          node: { id: "internet", title: "Internet" },
          left: [{ id: "g-1", items: [{ id: "http", title: "HTTP" }] }],
        },
      ],
    },
    {
      id: "sec-2",
      title: "2. Databases",
      stages: [
        {
          id: "st-2",
          node: { id: "sql", title: "SQL" },
        },
      ],
    },
  ];

  const progress: RoadmapProgressMap = {
    internet: { status: "completed", updatedAt: 1 },
    http: { status: "skipped", updatedAt: 2 },
  };

  const outline = buildRoadmapStageOutline(sections, progress);
  assert.deepEqual(outline, [
    {
      anchorId: "section:sec-1",
      label: "1. Foundations",
      completed: 1,
      total: 1,
      percent: 100,
    },
    {
      anchorId: "section:sec-2",
      label: "2. Databases",
      completed: 0,
      total: 1,
      percent: 0,
    },
  ]);
});

test("buildRoadmapStageOutline falls back to stage milestones when fewer than two named sections exist", () => {
  const sections: RoadmapTreeSection[] = [
    {
      id: "sec-only",
      stages: [
        { id: "st-a", node: { id: "a", title: "Intro" } },
        { id: "st-b", node: { id: "b", title: "Routing" } },
      ],
    },
  ];

  const outline = buildRoadmapStageOutline(sections, {
    a: { status: "completed", updatedAt: 1 },
  });

  assert.deepEqual(outline, [
    { anchorId: "stage:st-a", label: "Intro", completed: 1, total: 1, percent: 100 },
    { anchorId: "stage:st-b", label: "Routing", completed: 0, total: 1, percent: 0 },
  ]);
});
