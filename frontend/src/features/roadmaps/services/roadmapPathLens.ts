import type {
  RoadmapTopicStatus,
  RoadmapTreeSection,
} from "./roadmapProgressStore";

export type RoadmapPathLensMode = "all" | "essential" | "remaining" | "in_progress" | "completed";

export interface RoadmapLensNodeLike {
  id: string;
  title: string;
  status?: "personal" | "alternative" | "optional";
  impact?: "critical" | "high" | "audit" | "recommended";
}

export function isEssentialLensNode(node: RoadmapLensNodeLike): boolean {
  if (node.status === "personal") return true;
  if (node.impact === "critical" || node.impact === "high") return true;
  return false;
}

export function matchesRoadmapLens(
  node: RoadmapLensNodeLike,
  topicStatus: RoadmapTopicStatus,
  lens: RoadmapPathLensMode,
  treeQuery = ""
): boolean {
  const needle = treeQuery.trim().toLowerCase();
  if (needle && !node.title.toLowerCase().includes(needle)) {
    return false;
  }

  if (lens === "all") return true;
  if (lens === "essential") return isEssentialLensNode(node);
  if (lens === "remaining") return topicStatus === "todo" || topicStatus === "in_progress";
  if (lens === "in_progress") return topicStatus === "in_progress";
  if (lens === "completed") return topicStatus === "completed";
  return true;
}

/**
 * Computes the set of visible (non-dimmed) node IDs for a roadmap tree.
 * Keeps a stage milestone or group parent undimmed whenever any descendant matches
 * so learners preserve structural context along the spine.
 */
export function computeVisibleLensNodeIds(
  sections: readonly RoadmapTreeSection[],
  getStatus: (nodeId: string) => RoadmapTopicStatus,
  lens: RoadmapPathLensMode,
  treeQuery = ""
): {
  isFiltered: boolean;
  visibleIds: Set<string>;
  directMatchCount: number;
  totalCount: number;
} {
  const isFiltered = lens !== "all" || treeQuery.trim().length > 0;
  const visibleIds = new Set<string>();
  let directMatchCount = 0;
  let totalCount = 0;

  for (const section of sections) {
    for (const stage of section.stages) {
      totalCount += 1;
      const stageMatches = matchesRoadmapLens(
        stage.node,
        getStatus(stage.node.id),
        lens,
        treeQuery
      );
      if (stageMatches) directMatchCount += 1;

      let stageHasMatchingDescendant = false;

      for (const side of ["left", "right"] as const) {
        for (const group of stage[side] ?? []) {
          let groupHasMatchingItem = false;

          for (const item of group.items) {
            totalCount += 1;
            const itemMatches = matchesRoadmapLens(item, getStatus(item.id), lens, treeQuery);
            if (itemMatches) {
              directMatchCount += 1;
              visibleIds.add(item.id);
              groupHasMatchingItem = true;
              stageHasMatchingDescendant = true;
            }
          }

          if (group.parent) {
            totalCount += 1;
            const parentMatches = matchesRoadmapLens(
              group.parent,
              getStatus(group.parent.id),
              lens,
              treeQuery
            );
            if (parentMatches) directMatchCount += 1;
            if (parentMatches || groupHasMatchingItem) {
              visibleIds.add(group.parent.id);
              stageHasMatchingDescendant = true;
            }
          }
        }
      }

      if (stageMatches || stageHasMatchingDescendant) {
        visibleIds.add(stage.node.id);
      }
    }
  }

  return { isFiltered, visibleIds, directMatchCount, totalCount };
}
