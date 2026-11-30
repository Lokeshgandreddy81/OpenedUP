import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  OPENCLAW_SECTIONS,
  OPENCLAW_MARKERS,
  OPENCLAW_RELATED_ROADMAPS,
  OPENCLAW_CONTINUE_LEARNING,
} from "./openclawRoadmapData";

export type OpenClawRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const OpenClawRoadmapPage: React.FC<OpenClawRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"OpenClaw Roadmap"}
    sections={OPENCLAW_SECTIONS}
    markers={OPENCLAW_MARKERS}
    relatedRoadmaps={OPENCLAW_RELATED_ROADMAPS}
    continueLearning={OPENCLAW_CONTINUE_LEARNING}
  />
);

export default OpenClawRoadmapPage;
