import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  AI_PRODUCT_BUILDERS_SECTIONS,
  AI_PRODUCT_BUILDERS_MARKERS,
  AI_PRODUCT_BUILDERS_RELATED_ROADMAPS,
  AI_PRODUCT_BUILDERS_CONTINUE_LEARNING,
} from "./aiProductBuildersRoadmapData";

export type AiProductBuildersRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const AiProductBuildersRoadmapPage: React.FC<AiProductBuildersRoadmapPageProps> = (
  props
) => (
  <SkillRoadmapPage
    {...props}
    title={"AI Product Builder Roadmap"}
    sections={AI_PRODUCT_BUILDERS_SECTIONS}
    markers={AI_PRODUCT_BUILDERS_MARKERS}
    relatedRoadmaps={AI_PRODUCT_BUILDERS_RELATED_ROADMAPS}
    continueLearning={AI_PRODUCT_BUILDERS_CONTINUE_LEARNING}
  />
);

export default AiProductBuildersRoadmapPage;
