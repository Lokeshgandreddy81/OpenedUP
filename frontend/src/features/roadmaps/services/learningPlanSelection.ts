import { getRoadmapCatalogEntry, type RoadmapCategory } from "../data/roadmapCatalog";

export interface LearningPlanSelection {
  primaryRoleId: string | null;
  skillIds: string[];
  bestPracticeIds: string[];
}

const STORAGE_KEY_PREFIX = "roadmap_learning_plan_v1:";
const STORAGE_VERSION = 1;

export function createEmptyLearningPlanSelection(): LearningPlanSelection {
  return { primaryRoleId: null, skillIds: [], bestPracticeIds: [] };
}

export function isCatalogRoadmapId(
  roadmapId: unknown,
  category?: RoadmapCategory
): roadmapId is string {
  if (typeof roadmapId !== "string") return false;
  const entry = getRoadmapCatalogEntry(roadmapId);
  return Boolean(entry && (!category || entry.category === category));
}

export function setPrimaryRole(
  selection: LearningPlanSelection,
  roleId: string | null
): LearningPlanSelection {
  if (roleId !== null && !isCatalogRoadmapId(roleId, "role")) return selection;
  return { ...selection, primaryRoleId: roleId };
}

export function addSkill(selection: LearningPlanSelection, skillId: string): LearningPlanSelection {
  if (!isCatalogRoadmapId(skillId, "skill") || selection.skillIds.includes(skillId)) {
    return selection;
  }
  return { ...selection, skillIds: [...selection.skillIds, skillId] };
}

export function removeSkill(
  selection: LearningPlanSelection,
  skillId: string
): LearningPlanSelection {
  if (!selection.skillIds.includes(skillId)) return selection;
  return { ...selection, skillIds: selection.skillIds.filter((id) => id !== skillId) };
}

export function addBestPractice(
  selection: LearningPlanSelection,
  bestPracticeId: string
): LearningPlanSelection {
  if (
    !isCatalogRoadmapId(bestPracticeId, "best-practice") ||
    selection.bestPracticeIds.includes(bestPracticeId)
  ) {
    return selection;
  }
  return { ...selection, bestPracticeIds: [...selection.bestPracticeIds, bestPracticeId] };
}

export function removeBestPractice(
  selection: LearningPlanSelection,
  bestPracticeId: string
): LearningPlanSelection {
  if (!selection.bestPracticeIds.includes(bestPracticeId)) return selection;
  return {
    ...selection,
    bestPracticeIds: selection.bestPracticeIds.filter((id) => id !== bestPracticeId),
  };
}

export function isValidLearningPlanSelection(value: unknown): value is LearningPlanSelection {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LearningPlanSelection>;
  if (
    !(candidate.primaryRoleId === null || isCatalogRoadmapId(candidate.primaryRoleId, "role")) ||
    !Array.isArray(candidate.skillIds) ||
    !Array.isArray(candidate.bestPracticeIds)
  ) {
    return false;
  }

  return (
    candidate.skillIds.every((id) => isCatalogRoadmapId(id, "skill")) &&
    new Set(candidate.skillIds).size === candidate.skillIds.length &&
    candidate.bestPracticeIds.every((id) => isCatalogRoadmapId(id, "best-practice")) &&
    new Set(candidate.bestPracticeIds).size === candidate.bestPracticeIds.length
  );
}

function getStorageKey(userId?: string | null): string {
  const scope = userId?.trim() ? userId.trim() : "anonymous";
  return `${STORAGE_KEY_PREFIX}${encodeURIComponent(scope)}`;
}

export function loadLearningPlanSelection(userId?: string | null): LearningPlanSelection {
  try {
    if (typeof window === "undefined") return createEmptyLearningPlanSelection();
    const serialized = window.localStorage.getItem(getStorageKey(userId));
    if (!serialized) return createEmptyLearningPlanSelection();

    const envelope: unknown = JSON.parse(serialized);
    if (!envelope || typeof envelope !== "object") return createEmptyLearningPlanSelection();
    const record = envelope as { version?: unknown; selection?: unknown };
    if (record.version !== STORAGE_VERSION || !isValidLearningPlanSelection(record.selection)) {
      return createEmptyLearningPlanSelection();
    }

    return {
      primaryRoleId: record.selection.primaryRoleId,
      skillIds: [...record.selection.skillIds],
      bestPracticeIds: [...record.selection.bestPracticeIds],
    };
  } catch {
    return createEmptyLearningPlanSelection();
  }
}

export function saveLearningPlanSelection(
  userId: string | null | undefined,
  selection: LearningPlanSelection
): boolean {
  if (!isValidLearningPlanSelection(selection)) return false;
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(
      getStorageKey(userId),
      JSON.stringify({ version: STORAGE_VERSION, selection })
    );
    return true;
  } catch {
    return false;
  }
}
