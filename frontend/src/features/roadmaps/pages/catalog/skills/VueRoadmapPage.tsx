import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  VUE_SECTIONS,
  VUE_MARKERS,
  VUE_RELATED_ROADMAPS,
  VUE_CONTINUE_LEARNING,
} from "./vueRoadmapData";

export type VueRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const VueRoadmapPage: React.FC<VueRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Vue Roadmap"}
    sections={VUE_SECTIONS}
    markers={VUE_MARKERS}
    relatedRoadmaps={VUE_RELATED_ROADMAPS}
    continueLearning={VUE_CONTINUE_LEARNING}
  />
);

export default VueRoadmapPage;
