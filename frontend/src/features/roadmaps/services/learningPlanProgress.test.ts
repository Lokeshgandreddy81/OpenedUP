import assert from "node:assert/strict";
import test from "node:test";
import { ROADMAP_CATALOG } from "../data/roadmapCatalog.js";
import { computeLearningPlanProgress } from "./learningPlanProgress.js";
import type { RawConceptIndexMap } from "./roadmapConceptSearch.js";
import type { RoadmapProgressMap } from "./roadmapProgressStore.js";

const MOCK_INDEX: RawConceptIndexMap = {
  backend: [
    ["internet", "Internet", "Foundations"],
    ["http", "HTTP", "Internet"],
    ["oauth", "OAuth", "Authentication"],
  ],
  "skill-typescript": [
    ["ts-basics", "TypeScript Basics", "Types"],
    ["ts-generics", "Generics", "Advanced"],
  ],
  "best-practice-api-security": [
    ["rate-limit", "Rate Limiting", "Protection"],
  ],
};

test("computeLearningPlanProgress summarizes tracks and prioritizes in_progress in Next Up", () => {
  const progressByTrack: Record<string, RoadmapProgressMap> = {
    backend: {
      internet: { status: "completed", updatedAt: 1 },
      http: { status: "skipped", updatedAt: 2 },
    },
    "skill-typescript": {
      "ts-basics": { status: "completed", updatedAt: 3 },
      "ts-generics": { status: "in_progress", updatedAt: 4 },
    },
    "best-practice-api-security": {},
  };

  const overview = computeLearningPlanProgress(
    {
      primaryRoleId: "backend",
      skillIds: ["skill-typescript"],
      bestPracticeIds: ["best-practice-api-security"],
    },
    MOCK_INDEX,
    (roadmapId) => progressByTrack[roadmapId] ?? {},
    ROADMAP_CATALOG
  );

  assert.equal(overview.totalTracks, 3);
  assert.equal(overview.totalTopics, 6);
  assert.equal(overview.completedTopics, 2);
  assert.equal(overview.inProgressTopics, 1);
  assert.equal(overview.skippedTopics, 1);
  // 2 completed / (6 total - 1 skipped) = 40%
  assert.equal(overview.percent, 40);

  assert.equal(overview.tracksById.backend?.nextTopic?.nodeId, "oauth");
  assert.equal(overview.tracksById["skill-typescript"]?.nextTopic?.nodeId, "ts-generics");
  assert.equal(overview.tracksById["skill-typescript"]?.percent, 50);

  // in_progress topic ("ts-generics") comes first in Next Up queue
  assert.equal(overview.nextUpQueue[0]?.nodeId, "ts-generics");
  assert.equal(overview.nextUpQueue[0]?.status, "in_progress");
  assert.equal(overview.nextUpQueue[1]?.nodeId, "oauth");
  assert.equal(overview.nextUpQueue[2]?.nodeId, "rate-limit");
});

test("computeLearningPlanProgress handles completed tracks cleanly with null nextTopic", () => {
  const overview = computeLearningPlanProgress(
    {
      primaryRoleId: null,
      skillIds: ["skill-typescript"],
      bestPracticeIds: [],
    },
    MOCK_INDEX,
    () => ({
      "ts-basics": { status: "completed", updatedAt: 1 },
      "ts-generics": { status: "completed", updatedAt: 2 },
    }),
    ROADMAP_CATALOG
  );

  assert.equal(overview.percent, 100);
  assert.equal(overview.tracksById["skill-typescript"]?.nextTopic, null);
  assert.deepEqual(overview.nextUpQueue, []);
});
