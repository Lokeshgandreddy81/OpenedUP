export type RoleRoadmapStatus = "personal" | "alternative" | "optional";

export interface RoleRoadmapNode {
  id: string;
  title: string;
  status?: RoleRoadmapStatus;
  roadmapId?: string;
  projectIdea?: boolean;
}

export interface RoleRoadmapGroup {
  id: string;
  parent?: RoleRoadmapNode;
  items: RoleRoadmapNode[];
}

export interface RoleRoadmapStage {
  id: string;
  node: RoleRoadmapNode;
  left?: RoleRoadmapGroup[];
  right?: RoleRoadmapGroup[];
  noteAfter?: string;
  projectIdea?: string;
}

export interface RoleRoadmapSection {
  id: string;
  title?: string;
  stages: RoleRoadmapStage[];
}

export interface RoleRoadmapLink {
  label: string;
  roadmapId: string;
}

export interface RoleRoadmapMarker {
  status: RoleRoadmapStatus;
  label: string;
}
