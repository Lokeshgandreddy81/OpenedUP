import React from "react";
import {
  AI_ENGINEER_CONTINUE_LEARNING,
  AI_ENGINEER_MARKERS,
  AI_ENGINEER_RELATED_ROADMAPS,
  AI_ENGINEER_SECTIONS,
} from "./aiEngineerRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type AiEngineerPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const AiEngineerPage: React.FC<AiEngineerPageProps> = (props) => (
  <RoleRoadmapPage
    title="AI Engineer Roadmap"
    sections={AI_ENGINEER_SECTIONS}
    markers={AI_ENGINEER_MARKERS}
    relatedRoadmaps={AI_ENGINEER_RELATED_ROADMAPS}
    continueLearning={AI_ENGINEER_CONTINUE_LEARNING}
    {...props}
  />
);

export default AiEngineerPage;
