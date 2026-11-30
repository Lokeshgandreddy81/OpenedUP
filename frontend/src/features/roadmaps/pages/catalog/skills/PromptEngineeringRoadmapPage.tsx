import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  PROMPT_ENGINEERING_SECTIONS,
  PROMPT_ENGINEERING_MARKERS,
  PROMPT_ENGINEERING_RELATED_ROADMAPS,
  PROMPT_ENGINEERING_CONTINUE_LEARNING,
} from "./promptEngineeringRoadmapData";

export type PromptEngineeringRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const PromptEngineeringRoadmapPage: React.FC<PromptEngineeringRoadmapPageProps> = (
  props
) => (
  <SkillRoadmapPage
    {...props}
    title={"Prompt Engineering Roadmap"}
    sections={PROMPT_ENGINEERING_SECTIONS}
    markers={PROMPT_ENGINEERING_MARKERS}
    relatedRoadmaps={PROMPT_ENGINEERING_RELATED_ROADMAPS}
    continueLearning={PROMPT_ENGINEERING_CONTINUE_LEARNING}
  />
);

export default PromptEngineeringRoadmapPage;
