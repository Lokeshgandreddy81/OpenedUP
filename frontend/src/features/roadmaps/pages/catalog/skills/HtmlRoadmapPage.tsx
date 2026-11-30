import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  HTML_SECTIONS,
  HTML_MARKERS,
  HTML_RELATED_ROADMAPS,
  HTML_CONTINUE_LEARNING,
} from "./htmlRoadmapData";

export type HtmlRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const HtmlRoadmapPage: React.FC<HtmlRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"HTML Roadmap"}
    sections={HTML_SECTIONS}
    markers={HTML_MARKERS}
    relatedRoadmaps={HTML_RELATED_ROADMAPS}
    continueLearning={HTML_CONTINUE_LEARNING}
  />
);

export default HtmlRoadmapPage;
