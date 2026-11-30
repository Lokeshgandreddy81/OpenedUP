import { UX_DESIGN_STAGES, type UxDesignRoadmapBranch } from "./uxDesignRoadmapData";
import type {
  RoleRoadmapGroup,
  RoleRoadmapMarker,
  RoleRoadmapNode,
  RoleRoadmapSection,
} from "./roleRoadmapTypes";

const markerStatus = {
  personal: "personal",
  alternative: "alternative",
} as const;

export const UX_DESIGN_MARKERS: RoleRoadmapMarker[] = [
  { status: markerStatus.personal, label: "Key topics to learn" },
  { status: markerStatus.alternative, label: "Subtopics" },
];

const normalizeBranch = (branch: UxDesignRoadmapBranch): RoleRoadmapGroup => ({
  id: branch.id,
  parent: branch.node
    ? { ...branch.node }
    : branch.label
      ? { id: `${branch.id}-label`, title: branch.label }
      : undefined,
  items: branch.items.map((node) => ({ ...node, status: "alternative" })),
});

const addColumnTitle = (
  groups: RoleRoadmapGroup[] | undefined,
  title: string | undefined,
  side: "left" | "right"
): RoleRoadmapGroup[] | undefined => {
  if (!title) return groups;

  return [
    {
      id: `${side}-column-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      parent: { id: `${side}-column-title`, title },
      items: [],
    },
    ...(groups ?? []),
  ];
};

const normalizeNode = (node: { id: string; title: string }): RoleRoadmapNode => ({
  ...node,
  status: "personal",
});

export const UX_DESIGN_SECTIONS: RoleRoadmapSection[] = [
  {
    id: "user-centered-design",
    title: "User-Centered Design",
    stages: UX_DESIGN_STAGES.map((stage) => ({
      id: stage.id,
      node: normalizeNode(stage.node),
      left: addColumnTitle(stage.left?.map(normalizeBranch), stage.leftTitle, "left"),
      right: addColumnTitle(stage.right?.map(normalizeBranch), stage.rightTitle, "right"),
    })),
  },
];
