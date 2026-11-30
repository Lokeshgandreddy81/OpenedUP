import React from "react";
import {
  DEVSECOPS_CONTINUE_LEARNING,
  DEVSECOPS_MARKERS,
  DEVSECOPS_RELATED_ROADMAPS,
  DEVSECOPS_SECTIONS,
} from "./devsecopsRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

export type DevSecOpsPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "onSelectRoadmap" | "backLabel"
>;

export const DevSecOpsPage: React.FC<DevSecOpsPageProps> = (props) => (
  <RoleRoadmapPage
    title="DevSecOps Roadmap"
    sections={DEVSECOPS_SECTIONS}
    markers={DEVSECOPS_MARKERS}
    relatedRoadmaps={DEVSECOPS_RELATED_ROADMAPS}
    continueLearning={DEVSECOPS_CONTINUE_LEARNING}
    {...props}
  />
);

export default DevSecOpsPage;
