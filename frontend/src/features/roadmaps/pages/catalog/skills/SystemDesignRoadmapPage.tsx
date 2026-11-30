import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SYSTEM_DESIGN_SECTIONS,
  SYSTEM_DESIGN_MARKERS,
  SYSTEM_DESIGN_RELATED_ROADMAPS,
  SYSTEM_DESIGN_CONTINUE_LEARNING,
} from "./systemDesignRoadmapData";

export type SystemDesignRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const SystemDesignRoadmapPage: React.FC<SystemDesignRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"System Design Roadmap"}
    sections={SYSTEM_DESIGN_SECTIONS}
    markers={SYSTEM_DESIGN_MARKERS}
    relatedRoadmaps={SYSTEM_DESIGN_RELATED_ROADMAPS}
    continueLearning={SYSTEM_DESIGN_CONTINUE_LEARNING}
  />
);

export default SystemDesignRoadmapPage;
