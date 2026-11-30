import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  NEXTJS_SECTIONS,
  NEXTJS_MARKERS,
  NEXTJS_RELATED_ROADMAPS,
  NEXTJS_CONTINUE_LEARNING,
} from "./nextjsRoadmapData";

export type NextJsRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const NextJsRoadmapPage: React.FC<NextJsRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Next.js Roadmap"}
    sections={NEXTJS_SECTIONS}
    markers={NEXTJS_MARKERS}
    relatedRoadmaps={NEXTJS_RELATED_ROADMAPS}
    continueLearning={NEXTJS_CONTINUE_LEARNING}
  />
);

export default NextJsRoadmapPage;
