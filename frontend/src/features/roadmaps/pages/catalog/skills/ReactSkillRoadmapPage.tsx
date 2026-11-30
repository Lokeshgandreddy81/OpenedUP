import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  REACT_SECTIONS,
  REACT_MARKERS,
  REACT_RELATED_ROADMAPS,
  REACT_CONTINUE_LEARNING,
} from "./reactSkillRoadmapData";

export type ReactSkillRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ReactSkillRoadmapPage: React.FC<ReactSkillRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"React Roadmap"}
    sections={REACT_SECTIONS}
    markers={REACT_MARKERS}
    relatedRoadmaps={REACT_RELATED_ROADMAPS}
    continueLearning={REACT_CONTINUE_LEARNING}
  />
);

export default ReactSkillRoadmapPage;
