import assert from "node:assert/strict";
import test from "node:test";
import {
  addBestPractice,
  addSkill,
  createEmptyLearningPlanSelection,
  isCatalogRoadmapId,
  isValidLearningPlanSelection,
  loadLearningPlanSelection,
  removeBestPractice,
  removeSkill,
  saveLearningPlanSelection,
  setPrimaryRole,
} from "./learningPlanSelection.js";
import type { LearningPlanSelection } from "./learningPlanSelection.js";

function withWindow<T>(windowValue: unknown, callback: () => T): T {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: windowValue,
  });
  try {
    return callback();
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  };
}

test("catalog ID validation enforces the requested category", () => {
  assert.equal(isCatalogRoadmapId("frontend", "role"), true);
  assert.equal(isCatalogRoadmapId("skill-python", "skill"), true);
  assert.equal(isCatalogRoadmapId("best-practice-api-security", "best-practice"), true);
  assert.equal(isCatalogRoadmapId("skill-python", "role"), false);
  assert.equal(isCatalogRoadmapId("unknown-id"), false);
});

test("selection operations enforce one role and unique multi-track selections", () => {
  const empty = createEmptyLearningPlanSelection();
  const roleSelected = setPrimaryRole(empty, "frontend");
  const roleReplaced = setPrimaryRole(roleSelected, "backend");
  assert.equal(roleReplaced.primaryRoleId, "backend");
  assert.equal(setPrimaryRole(roleReplaced, "skill-python"), roleReplaced);

  const withTracks = addBestPractice(
    addBestPractice(
      addSkill(addSkill(roleReplaced, "skill-python"), "skill-react"),
      "best-practice-api-security"
    ),
    "best-practice-backend-performance"
  );
  assert.deepEqual(withTracks.skillIds, ["skill-python", "skill-react"]);
  assert.deepEqual(withTracks.bestPracticeIds, [
    "best-practice-api-security",
    "best-practice-backend-performance",
  ]);
  assert.equal(addSkill(withTracks, "skill-python"), withTracks);
  assert.equal(addSkill(withTracks, "best-practice-api-security"), withTracks);
  assert.equal(addBestPractice(withTracks, "frontend"), withTracks);
  assert.deepEqual(removeSkill(withTracks, "skill-python").skillIds, ["skill-react"]);
  assert.deepEqual(removeBestPractice(withTracks, "best-practice-api-security").bestPracticeIds, [
    "best-practice-backend-performance",
  ]);
  assert.equal(removeBestPractice(withTracks, "best-practice-aws"), withTracks);
  assert.equal(removeSkill(withTracks, "skill-unknown"), withTracks);
  assert.equal(isValidLearningPlanSelection(withTracks), true);
});

test("selection persistence roundtrips in a versioned user-scoped key", () => {
  const storage = memoryStorage();
  const selection: LearningPlanSelection = {
    primaryRoleId: "frontend",
    skillIds: ["skill-typescript", "skill-react"],
    bestPracticeIds: ["best-practice-code-review"],
  };

  withWindow(storage, () => {
    assert.equal(saveLearningPlanSelection("user/42", selection), true);
    assert.deepEqual(loadLearningPlanSelection("user/42"), selection);
    assert.deepEqual(loadLearningPlanSelection("other-user"), createEmptyLearningPlanSelection());
    assert.deepEqual(loadLearningPlanSelection(null), createEmptyLearningPlanSelection());
  });

  const [key, serialized] = [...storage.values.entries()][0]!;
  assert.match(key, /^roadmap_learning_plan_v1:/);
  assert.match(key, /user%2F42/);
  assert.equal(JSON.parse(serialized!).version, 1);
});

test("invalid or corrupt stored data recovers to an empty selection", () => {
  const storage = memoryStorage({
    "roadmap_learning_plan_v1:broken-json": "{not-json",
    "roadmap_learning_plan_v1:unknown-id": JSON.stringify({
      version: 1,
      selection: {
        primaryRoleId: "skill-python",
        skillIds: [],
        bestPracticeIds: [],
      },
    }),
    "roadmap_learning_plan_v1:old-version": JSON.stringify({
      version: 0,
      selection: createEmptyLearningPlanSelection(),
    }),
  });

  withWindow(storage, () => {
    assert.deepEqual(loadLearningPlanSelection("broken-json"), createEmptyLearningPlanSelection());
    assert.deepEqual(loadLearningPlanSelection("unknown-id"), createEmptyLearningPlanSelection());
    assert.deepEqual(loadLearningPlanSelection("old-version"), createEmptyLearningPlanSelection());
    assert.equal(
      saveLearningPlanSelection("invalid", {
        primaryRoleId: "frontend",
        skillIds: ["skill-python", "skill-python"],
        bestPracticeIds: [],
      }),
      false
    );
  });
});

test("disabled storage and server rendering fail safely", () => {
  assert.deepEqual(loadLearningPlanSelection(), createEmptyLearningPlanSelection());
  const unavailableStorage = Object.defineProperty({}, "localStorage", {
    get() {
      throw new Error("Storage is disabled");
    },
  });
  withWindow(unavailableStorage, () => {
    assert.deepEqual(loadLearningPlanSelection("user"), createEmptyLearningPlanSelection());
    assert.equal(saveLearningPlanSelection("user", createEmptyLearningPlanSelection()), false);
  });
});
