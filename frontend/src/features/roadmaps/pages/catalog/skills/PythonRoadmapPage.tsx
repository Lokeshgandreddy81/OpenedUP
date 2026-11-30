import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  PYTHON_SECTIONS,
  PYTHON_MARKERS,
  PYTHON_RELATED_ROADMAPS,
  PYTHON_CONTINUE_LEARNING,
} from "./pythonRoadmapData";

export type PythonRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const PythonRoadmapPage: React.FC<PythonRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Python Roadmap"}
    sections={PYTHON_SECTIONS}
    markers={PYTHON_MARKERS}
    relatedRoadmaps={PYTHON_RELATED_ROADMAPS}
    continueLearning={PYTHON_CONTINUE_LEARNING}
  />
);

export default PythonRoadmapPage;
