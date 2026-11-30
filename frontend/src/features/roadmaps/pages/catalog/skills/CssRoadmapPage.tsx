import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  CSS_SECTIONS,
  CSS_MARKERS,
  CSS_RELATED_ROADMAPS,
  CSS_CONTINUE_LEARNING,
} from "./cssRoadmapData";

export type CssRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const CssRoadmapPage: React.FC<CssRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"CSS Roadmap"}
    sections={CSS_SECTIONS}
    markers={CSS_MARKERS}
    relatedRoadmaps={CSS_RELATED_ROADMAPS}
    continueLearning={CSS_CONTINUE_LEARNING}
  />
);

export default CssRoadmapPage;
