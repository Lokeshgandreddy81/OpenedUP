import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  CLOUDFLARE_SECTIONS,
  CLOUDFLARE_MARKERS,
  CLOUDFLARE_RELATED_ROADMAPS,
  CLOUDFLARE_CONTINUE_LEARNING,
} from "./cloudflareRoadmapData";

export type CloudflareRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const CloudflareRoadmapPage: React.FC<CloudflareRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Cloudflare Roadmap"}
    sections={CLOUDFLARE_SECTIONS}
    markers={CLOUDFLARE_MARKERS}
    relatedRoadmaps={CLOUDFLARE_RELATED_ROADMAPS}
    continueLearning={CLOUDFLARE_CONTINUE_LEARNING}
  />
);

export default CloudflareRoadmapPage;
