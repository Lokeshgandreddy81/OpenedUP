import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  DSA_SECTIONS,
  DSA_MARKERS,
  DSA_RELATED_ROADMAPS,
  DSA_CONTINUE_LEARNING,
} from "./dsaRoadmapData";

export type DsaRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const DsaRoadmapPage: React.FC<DsaRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Data Structures & Algorithms"}
    sections={DSA_SECTIONS}
    markers={DSA_MARKERS}
    relatedRoadmaps={DSA_RELATED_ROADMAPS}
    continueLearning={DSA_CONTINUE_LEARNING}
  />
);

export default DsaRoadmapPage;
