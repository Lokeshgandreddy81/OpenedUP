import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  VIBE_CODING_SECTIONS,
  VIBE_CODING_MARKERS,
  VIBE_CODING_RELATED_ROADMAPS,
  VIBE_CODING_CONTINUE_LEARNING,
} from "./vibeCodingRoadmapData";

export type VibeCodingRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const VibeCodingRoadmapPage: React.FC<VibeCodingRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Vibe Coding Roadmap"}
    sections={VIBE_CODING_SECTIONS}
    markers={VIBE_CODING_MARKERS}
    relatedRoadmaps={VIBE_CODING_RELATED_ROADMAPS}
    continueLearning={VIBE_CODING_CONTINUE_LEARNING}
  />
);

export default VibeCodingRoadmapPage;
