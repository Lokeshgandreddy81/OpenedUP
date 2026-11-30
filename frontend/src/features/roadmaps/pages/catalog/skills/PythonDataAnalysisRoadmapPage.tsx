import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  PYTHON_DATA_ANALYSIS_SECTIONS,
  PYTHON_DATA_ANALYSIS_MARKERS,
  PYTHON_DATA_ANALYSIS_RELATED_ROADMAPS,
  PYTHON_DATA_ANALYSIS_CONTINUE_LEARNING,
} from "./pythonDataAnalysisRoadmapData";

export type PythonDataAnalysisRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const PythonDataAnalysisRoadmapPage: React.FC<PythonDataAnalysisRoadmapPageProps> = (
  props
) => (
  <SkillRoadmapPage
    {...props}
    title={"Python for Data Analysis"}
    sections={PYTHON_DATA_ANALYSIS_SECTIONS}
    markers={PYTHON_DATA_ANALYSIS_MARKERS}
    relatedRoadmaps={PYTHON_DATA_ANALYSIS_RELATED_ROADMAPS}
    continueLearning={PYTHON_DATA_ANALYSIS_CONTINUE_LEARNING}
  />
);

export default PythonDataAnalysisRoadmapPage;
