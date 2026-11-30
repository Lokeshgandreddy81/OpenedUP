import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  POWER_BI_SECTIONS,
  POWER_BI_MARKERS,
  POWER_BI_RELATED_ROADMAPS,
  POWER_BI_CONTINUE_LEARNING,
} from "./powerBiRoadmapData";

export type PowerBiRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const PowerBiRoadmapPage: React.FC<PowerBiRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Power BI Roadmap"}
    sections={POWER_BI_SECTIONS}
    markers={POWER_BI_MARKERS}
    relatedRoadmaps={POWER_BI_RELATED_ROADMAPS}
    continueLearning={POWER_BI_CONTINUE_LEARNING}
  />
);

export default PowerBiRoadmapPage;
