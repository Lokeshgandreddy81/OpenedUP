import React from "react";
import {
  FRONTEND_CONTINUE_LEARNING,
  FRONTEND_MARKERS,
  FRONTEND_RELATED_ROADMAPS,
  FRONTEND_SECTIONS,
} from "./frontendRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type FrontendPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const FrontendPage: React.FC<FrontendPageProps> = (props) => (
  <RoleRoadmapPage
    title="Frontend Roadmap"
    sections={FRONTEND_SECTIONS}
    markers={FRONTEND_MARKERS}
    relatedRoadmaps={FRONTEND_RELATED_ROADMAPS}
    continueLearning={FRONTEND_CONTINUE_LEARNING}
    {...props}
  />
);

export default FrontendPage;
