import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  DESIGN_SYSTEM_SECTIONS,
  DESIGN_SYSTEM_MARKERS,
  DESIGN_SYSTEM_RELATED_ROADMAPS,
  DESIGN_SYSTEM_CONTINUE_LEARNING,
} from "./designSystemRoadmapData";

export type DesignSystemRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const DesignSystemRoadmapPage: React.FC<DesignSystemRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Design System Roadmap"}
    sections={DESIGN_SYSTEM_SECTIONS}
    markers={DESIGN_SYSTEM_MARKERS}
    relatedRoadmaps={DESIGN_SYSTEM_RELATED_ROADMAPS}
    continueLearning={DESIGN_SYSTEM_CONTINUE_LEARNING}
  />
);

export default DesignSystemRoadmapPage;
