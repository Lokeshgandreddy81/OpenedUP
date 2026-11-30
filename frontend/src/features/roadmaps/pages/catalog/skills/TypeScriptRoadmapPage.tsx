import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  TYPESCRIPT_SECTIONS,
  TYPESCRIPT_MARKERS,
  TYPESCRIPT_RELATED_ROADMAPS,
  TYPESCRIPT_CONTINUE_LEARNING,
} from "./typeScriptRoadmapData";

export type TypeScriptRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const TypeScriptRoadmapPage: React.FC<TypeScriptRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"TypeScript Roadmap"}
    sections={TYPESCRIPT_SECTIONS}
    markers={TYPESCRIPT_MARKERS}
    relatedRoadmaps={TYPESCRIPT_RELATED_ROADMAPS}
    continueLearning={TYPESCRIPT_CONTINUE_LEARNING}
  />
);

export default TypeScriptRoadmapPage;
