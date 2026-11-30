import React from "react";
import {
  BACKEND_CONTINUE_LEARNING,
  BACKEND_MARKERS,
  BACKEND_RELATED_ROADMAPS,
  BACKEND_SECTIONS,
} from "./backendRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type BackendPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const BackendPage: React.FC<BackendPageProps> = (props) => (
  <RoleRoadmapPage
    title="Backend Roadmap"
    sections={BACKEND_SECTIONS}
    markers={BACKEND_MARKERS}
    relatedRoadmaps={BACKEND_RELATED_ROADMAPS}
    continueLearning={BACKEND_CONTINUE_LEARNING}
    {...props}
  />
);

export default BackendPage;
