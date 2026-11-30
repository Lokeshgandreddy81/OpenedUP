import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  PHP_SECTIONS,
  PHP_MARKERS,
  PHP_RELATED_ROADMAPS,
  PHP_CONTINUE_LEARNING,
} from "./phpRoadmapData";

export type PhpRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const PhpRoadmapPage: React.FC<PhpRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"PHP Roadmap"}
    sections={PHP_SECTIONS}
    markers={PHP_MARKERS}
    relatedRoadmaps={PHP_RELATED_ROADMAPS}
    continueLearning={PHP_CONTINUE_LEARNING}
  />
);

export default PhpRoadmapPage;
