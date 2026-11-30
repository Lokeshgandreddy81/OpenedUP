import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  DESIGN_ARCHITECTURE_SECTIONS,
  DESIGN_ARCHITECTURE_MARKERS,
  DESIGN_ARCHITECTURE_RELATED_ROADMAPS,
  DESIGN_ARCHITECTURE_CONTINUE_LEARNING,
} from "./designArchitectureRoadmapData";

export type DesignArchitectureRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const DesignArchitectureRoadmapPage: React.FC<DesignArchitectureRoadmapPageProps> = (
  props
) => (
  <SkillRoadmapPage
    {...props}
    title={"Design and Architecture"}
    sections={DESIGN_ARCHITECTURE_SECTIONS}
    markers={DESIGN_ARCHITECTURE_MARKERS}
    relatedRoadmaps={DESIGN_ARCHITECTURE_RELATED_ROADMAPS}
    continueLearning={DESIGN_ARCHITECTURE_CONTINUE_LEARNING}
  />
);

export default DesignArchitectureRoadmapPage;
