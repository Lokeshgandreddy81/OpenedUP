import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  REACT_NATIVE_SECTIONS,
  REACT_NATIVE_MARKERS,
  REACT_NATIVE_RELATED_ROADMAPS,
  REACT_NATIVE_CONTINUE_LEARNING,
} from "./reactNativeRoadmapData";

export type ReactNativeRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ReactNativeRoadmapPage: React.FC<ReactNativeRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"React Native Roadmap"}
    sections={REACT_NATIVE_SECTIONS}
    markers={REACT_NATIVE_MARKERS}
    relatedRoadmaps={REACT_NATIVE_RELATED_ROADMAPS}
    continueLearning={REACT_NATIVE_CONTINUE_LEARNING}
  />
);

export default ReactNativeRoadmapPage;
