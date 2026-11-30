import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  ASPNET_CORE_SECTIONS,
  ASPNET_CORE_MARKERS,
  ASPNET_CORE_RELATED_ROADMAPS,
  ASPNET_CORE_CONTINUE_LEARNING,
} from "./aspnetCoreRoadmapData";

export type AspNetCoreRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const AspNetCoreRoadmapPage: React.FC<AspNetCoreRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"ASP.NET Core Roadmap"}
    sections={ASPNET_CORE_SECTIONS}
    markers={ASPNET_CORE_MARKERS}
    relatedRoadmaps={ASPNET_CORE_RELATED_ROADMAPS}
    continueLearning={ASPNET_CORE_CONTINUE_LEARNING}
  />
);

export default AspNetCoreRoadmapPage;
