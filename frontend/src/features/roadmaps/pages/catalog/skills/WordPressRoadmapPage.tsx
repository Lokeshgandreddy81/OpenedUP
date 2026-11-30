import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  WORDPRESS_SECTIONS,
  WORDPRESS_MARKERS,
  WORDPRESS_RELATED_ROADMAPS,
  WORDPRESS_CONTINUE_LEARNING,
} from "./wordPressRoadmapData";

export type WordPressRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const WordPressRoadmapPage: React.FC<WordPressRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"WordPress Roadmap"}
    sections={WORDPRESS_SECTIONS}
    markers={WORDPRESS_MARKERS}
    relatedRoadmaps={WORDPRESS_RELATED_ROADMAPS}
    continueLearning={WORDPRESS_CONTINUE_LEARNING}
  />
);

export default WordPressRoadmapPage;
