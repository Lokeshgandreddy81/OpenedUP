import {
  flattenTreeSectionsToTopics,
  summarizeRoadmapProgress,
  type RoadmapProgressMap,
  type RoadmapTreeSection,
} from "./roadmapProgressStore";

export interface RoadmapOutlineEntry {
  anchorId: string;
  label: string;
  completed: number;
  total: number;
  percent: number;
}

/**
 * Produces a jump-navigation outline for a roadmap tree.
 * Prefers named sections when at least two exist; otherwise falls back to stage milestones.
 */
export function buildRoadmapStageOutline(
  sections: readonly RoadmapTreeSection[],
  progress: RoadmapProgressMap
): RoadmapOutlineEntry[] {
  const namedSections = sections.filter((section) => Boolean(section.title?.trim()));

  if (namedSections.length >= 2) {
    return sections
      .filter((section) => Boolean(section.title?.trim()) && section.stages.length > 0)
      .map((section) => {
        const topics = flattenTreeSectionsToTopics([section]);
        const summary = summarizeRoadmapProgress(
          topics.map((topic) => topic.id),
          progress
        );
        const effectiveTotal = Math.max(0, summary.total - summary.skipped);
        return {
          anchorId: `section:${section.id}`,
          label: section.title!.trim(),
          completed: summary.completed,
          total: effectiveTotal,
          percent: summary.percent,
        };
      });
  }

  const stageEntries: RoadmapOutlineEntry[] = [];
  for (const section of sections) {
    for (const stage of section.stages) {
      const stageSection: RoadmapTreeSection = {
        id: section.id,
        title: section.title,
        stages: [stage],
      };
      const topics = flattenTreeSectionsToTopics([stageSection]);
      const summary = summarizeRoadmapProgress(
        topics.map((topic) => topic.id),
        progress
      );
      const effectiveTotal = Math.max(0, summary.total - summary.skipped);
      stageEntries.push({
        anchorId: `stage:${stage.id}`,
        label: stage.node.title,
        completed: summary.completed,
        total: effectiveTotal,
        percent: summary.percent,
      });
    }
  }

  return stageEntries;
}
