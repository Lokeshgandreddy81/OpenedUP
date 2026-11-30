import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  AI_RED_TEAMING_SECTIONS,
  AI_RED_TEAMING_MARKERS,
  AI_RED_TEAMING_RELATED_ROADMAPS,
  AI_RED_TEAMING_CONTINUE_LEARNING,
} from "./aiRedTeamingRoadmapData";

export type AiRedTeamingRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const AiRedTeamingRoadmapPage: React.FC<AiRedTeamingRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"AI Red Teaming Roadmap"}
    sections={AI_RED_TEAMING_SECTIONS}
    markers={AI_RED_TEAMING_MARKERS}
    relatedRoadmaps={AI_RED_TEAMING_RELATED_ROADMAPS}
    continueLearning={AI_RED_TEAMING_CONTINUE_LEARNING}
  />
);

export default AiRedTeamingRoadmapPage;
