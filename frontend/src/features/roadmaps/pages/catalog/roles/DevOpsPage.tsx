import React from "react";
import {
  DEVOPS_CONTINUE_LEARNING,
  DEVOPS_MARKERS,
  DEVOPS_RELATED_ROADMAPS,
  DEVOPS_SECTIONS,
} from "./devopsRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type DevOpsPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const DevOpsPage: React.FC<DevOpsPageProps> = (props) => (
  <RoleRoadmapPage
    title="DevOps Roadmap"
    sections={DEVOPS_SECTIONS}
    markers={DEVOPS_MARKERS}
    relatedRoadmaps={DEVOPS_RELATED_ROADMAPS}
    continueLearning={DEVOPS_CONTINUE_LEARNING}
    {...props}
  />
);

export default DevOpsPage;
