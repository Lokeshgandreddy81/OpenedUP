import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  C_PROGRAMMING_SECTIONS,
  C_PROGRAMMING_MARKERS,
  C_PROGRAMMING_RELATED_ROADMAPS,
  C_PROGRAMMING_CONTINUE_LEARNING,
} from "./cProgrammingRoadmapData";

export type CProgrammingRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const CProgrammingRoadmapPage: React.FC<CProgrammingRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"C Programming"}
    sections={C_PROGRAMMING_SECTIONS}
    markers={C_PROGRAMMING_MARKERS}
    relatedRoadmaps={C_PROGRAMMING_RELATED_ROADMAPS}
    continueLearning={C_PROGRAMMING_CONTINUE_LEARNING}
  />
);

export default CProgrammingRoadmapPage;
