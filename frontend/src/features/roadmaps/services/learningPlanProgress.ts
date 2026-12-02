import {
  ROADMAP_CATALOG,
  type RoadmapCatalogEntry,
  type RoadmapCategory,
} from "../data/roadmapCatalog";
import type { LearningPlanSelection } from "./learningPlanSelection";
import type { RawConceptIndexMap } from "./roadmapConceptSearch";
import {
  loadCatalogRoadmapProgress,
  summarizeRoadmapProgress,
  type RoadmapProgressMap,
  type RoadmapTopicStatus,
} from "./roadmapProgressStore";

export interface NextUpTopic {
  roadmapId: string;
  roadmapTitle: string;
  category: RoadmapCategory;
  nodeId: string;
  title: string;
  context: string;
  status: Extract<RoadmapTopicStatus, "todo" | "in_progress">;
}

export interface TrackProgressSummary {
  roadmapId: string;
  title: string;
  category: RoadmapCategory;
  total: number;
  completed: number;
  inProgress: number;
  skipped: number;
  todo: number;
  percent: number;
  nextTopic: NextUpTopic | null;
}

export interface LearningPlanProgressOverview {
  tracks: TrackProgressSummary[];
  tracksById: Record<string, TrackProgressSummary>;
  totalTracks: number;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  skippedTopics: number;
  percent: number;
  nextUpQueue: NextUpTopic[];
}

export type ProgressLoader = (roadmapId: string) => RoadmapProgressMap;

export function computeLearningPlanProgress(
  selection: LearningPlanSelection,
  rawConceptIndex: RawConceptIndexMap,
  loadProgress: ProgressLoader,
  catalog: readonly RoadmapCatalogEntry[] = ROADMAP_CATALOG,
  maxQueueItems = 4
): LearningPlanProgressOverview {
  const catalogById = new Map(catalog.map((entry) => [entry.id, entry]));
  const orderedIds = [
    ...(selection.primaryRoleId ? [selection.primaryRoleId] : []),
    ...selection.skillIds,
    ...selection.bestPracticeIds,
  ];

  const tracks: TrackProgressSummary[] = [];
  const tracksById: Record<string, TrackProgressSummary> = {};

  let totalTopics = 0;
  let completedTopics = 0;
  let inProgressTopics = 0;
  let skippedTopics = 0;

  for (const roadmapId of orderedIds) {
    const meta = catalogById.get(roadmapId);
    if (!meta) continue;

    const tuples = rawConceptIndex[roadmapId] ?? [];
    const nodeIds = tuples.map((tuple) => tuple[0]).filter(Boolean);
    const progress = loadProgress(roadmapId);
    const summary = summarizeRoadmapProgress(nodeIds, progress);

    let firstInProgress: NextUpTopic | null = null;
    let firstTodo: NextUpTopic | null = null;

    for (const tuple of tuples) {
      const [nodeId, title, context = ""] = tuple;
      if (!nodeId || !title) continue;
      const status = progress[nodeId]?.status ?? "todo";
      if (status === "in_progress" && !firstInProgress) {
        firstInProgress = {
          roadmapId,
          roadmapTitle: meta.title,
          category: meta.category,
          nodeId,
          title,
          context,
          status: "in_progress",
        };
        break;
      }
      if (status === "todo" && !firstTodo) {
        firstTodo = {
          roadmapId,
          roadmapTitle: meta.title,
          category: meta.category,
          nodeId,
          title,
          context,
          status: "todo",
        };
      }
    }

    const trackSummary: TrackProgressSummary = {
      roadmapId,
      title: meta.title,
      category: meta.category,
      total: summary.total,
      completed: summary.completed,
      inProgress: summary.inProgress,
      skipped: summary.skipped,
      todo: summary.todo,
      percent: summary.percent,
      nextTopic: firstInProgress ?? firstTodo,
    };

    tracks.push(trackSummary);
    tracksById[roadmapId] = trackSummary;

    totalTopics += summary.total;
    completedTopics += summary.completed;
    inProgressTopics += summary.inProgress;
    skippedTopics += summary.skipped;
  }

  const effectiveTopics = Math.max(0, totalTopics - skippedTopics);
  const percent = effectiveTopics > 0 ? Math.round((completedTopics / effectiveTopics) * 100) : 0;

  const nextUpQueue = tracks
    .map((track) => track.nextTopic)
    .filter((topic): topic is NextUpTopic => Boolean(topic))
    .sort((left, right) => {
      if (left.status !== right.status) {
        return left.status === "in_progress" ? -1 : 1;
      }
      return 0;
    })
    .slice(0, maxQueueItems);

  return {
    tracks,
    tracksById,
    totalTracks: tracks.length,
    totalTopics,
    completedTopics,
    inProgressTopics,
    skippedTopics,
    percent,
    nextUpQueue,
  };
}

export function loadLearningPlanProgressOverview(
  selection: LearningPlanSelection,
  rawConceptIndex: RawConceptIndexMap,
  userId?: string | null
): LearningPlanProgressOverview {
  return computeLearningPlanProgress(selection, rawConceptIndex, (roadmapId) =>
    loadCatalogRoadmapProgress(roadmapId, userId)
  );
}
