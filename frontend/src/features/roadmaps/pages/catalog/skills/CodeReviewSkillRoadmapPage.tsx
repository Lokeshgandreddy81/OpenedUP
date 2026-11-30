import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  CODE_REVIEW_SKILL_SECTIONS,
  CODE_REVIEW_SKILL_MARKERS,
  CODE_REVIEW_SKILL_RELATED_ROADMAPS,
  CODE_REVIEW_SKILL_CONTINUE_LEARNING,
  CODE_REVIEW_SKILL_RESOURCES,
} from "./codeReviewSkillRoadmapData";

export type CodeReviewSkillRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const CodeReviewSkillRoadmapPage: React.FC<CodeReviewSkillRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Code Review Pyramid"}
    sections={CODE_REVIEW_SKILL_SECTIONS}
    markers={CODE_REVIEW_SKILL_MARKERS}
    relatedRoadmaps={CODE_REVIEW_SKILL_RELATED_ROADMAPS}
    continueLearning={CODE_REVIEW_SKILL_CONTINUE_LEARNING}
    description={
      "Learn what to focus on when conducting a code review — from automated formatting to foundational API contracts."
    }
    resources={CODE_REVIEW_SKILL_RESOURCES}
    resourcesTitle="Original Pyramid & Best Practices"
  />
);

export default CodeReviewSkillRoadmapPage;
