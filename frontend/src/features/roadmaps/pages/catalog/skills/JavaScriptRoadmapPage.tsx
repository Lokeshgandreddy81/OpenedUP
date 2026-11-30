import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  JAVASCRIPT_SECTIONS,
  JAVASCRIPT_MARKERS,
  JAVASCRIPT_RELATED_ROADMAPS,
  JAVASCRIPT_CONTINUE_LEARNING,
} from "./javascriptRoadmapData";

export type JavaScriptRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const JavaScriptRoadmapPage: React.FC<JavaScriptRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"JavaScript Roadmap"}
    sections={JAVASCRIPT_SECTIONS}
    markers={JAVASCRIPT_MARKERS}
    relatedRoadmaps={JAVASCRIPT_RELATED_ROADMAPS}
    continueLearning={JAVASCRIPT_CONTINUE_LEARNING}
  />
);

export default JavaScriptRoadmapPage;
