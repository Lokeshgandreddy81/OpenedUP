import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  API_DESIGN_SECTIONS,
  API_DESIGN_MARKERS,
  API_DESIGN_RELATED_ROADMAPS,
  API_DESIGN_CONTINUE_LEARNING,
} from "./apiDesignRoadmapData";

export type ApiDesignRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ApiDesignRoadmapPage: React.FC<ApiDesignRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"API Design Roadmap"}
    sections={API_DESIGN_SECTIONS}
    markers={API_DESIGN_MARKERS}
    relatedRoadmaps={API_DESIGN_RELATED_ROADMAPS}
    continueLearning={API_DESIGN_CONTINUE_LEARNING}
  />
);

export default ApiDesignRoadmapPage;
