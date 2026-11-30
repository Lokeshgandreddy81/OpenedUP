import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  LINUX_SECTIONS,
  LINUX_MARKERS,
  LINUX_RELATED_ROADMAPS,
  LINUX_CONTINUE_LEARNING,
} from "./linuxRoadmapData";

export type LinuxRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const LinuxRoadmapPage: React.FC<LinuxRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Linux Roadmap"}
    sections={LINUX_SECTIONS}
    markers={LINUX_MARKERS}
    relatedRoadmaps={LINUX_RELATED_ROADMAPS}
    continueLearning={LINUX_CONTINUE_LEARNING}
  />
);

export default LinuxRoadmapPage;
