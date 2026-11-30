import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  CLAUDE_CODE_SECTIONS,
  CLAUDE_CODE_MARKERS,
  CLAUDE_CODE_RELATED_ROADMAPS,
  CLAUDE_CODE_CONTINUE_LEARNING,
} from "./claudeCodeRoadmapData";

export type ClaudeCodeRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ClaudeCodeRoadmapPage: React.FC<ClaudeCodeRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Claude Code Roadmap"}
    sections={CLAUDE_CODE_SECTIONS}
    markers={CLAUDE_CODE_MARKERS}
    relatedRoadmaps={CLAUDE_CODE_RELATED_ROADMAPS}
    continueLearning={CLAUDE_CODE_CONTINUE_LEARNING}
  />
);

export default ClaudeCodeRoadmapPage;
