import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SHELL_SECTIONS,
  SHELL_MARKERS,
  SHELL_RELATED_ROADMAPS,
  SHELL_CONTINUE_LEARNING,
} from "./shellRoadmapData";

export type ShellRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ShellRoadmapPage: React.FC<ShellRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Shell / Bash Roadmap"}
    sections={SHELL_SECTIONS}
    markers={SHELL_MARKERS}
    relatedRoadmaps={SHELL_RELATED_ROADMAPS}
    continueLearning={SHELL_CONTINUE_LEARNING}
  />
);

export default ShellRoadmapPage;
