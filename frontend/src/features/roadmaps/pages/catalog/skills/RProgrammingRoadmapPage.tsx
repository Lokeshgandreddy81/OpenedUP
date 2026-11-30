import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  R_PROGRAMMING_SECTIONS,
  R_PROGRAMMING_MARKERS,
  R_PROGRAMMING_RELATED_ROADMAPS,
  R_PROGRAMMING_CONTINUE_LEARNING,
} from "./rProgrammingRoadmapData";

export type RProgrammingRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const RProgrammingRoadmapPage: React.FC<RProgrammingRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"R Programming Roadmap"}
    sections={R_PROGRAMMING_SECTIONS}
    markers={R_PROGRAMMING_MARKERS}
    relatedRoadmaps={R_PROGRAMMING_RELATED_ROADMAPS}
    continueLearning={R_PROGRAMMING_CONTINUE_LEARNING}
  />
);

export default RProgrammingRoadmapPage;
