import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  LEETCODE_SECTIONS,
  LEETCODE_MARKERS,
  LEETCODE_RELATED_ROADMAPS,
  LEETCODE_CONTINUE_LEARNING,
} from "./leetcodeRoadmapData";

export type LeetCodeRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const LeetCodeRoadmapPage: React.FC<LeetCodeRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"LeetCode Roadmap"}
    sections={LEETCODE_SECTIONS}
    markers={LEETCODE_MARKERS}
    relatedRoadmaps={LEETCODE_RELATED_ROADMAPS}
    continueLearning={LEETCODE_CONTINUE_LEARNING}
  />
);

export default LeetCodeRoadmapPage;
