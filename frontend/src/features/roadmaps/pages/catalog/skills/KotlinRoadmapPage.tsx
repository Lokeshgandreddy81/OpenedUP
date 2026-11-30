import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  KOTLIN_SECTIONS,
  KOTLIN_MARKERS,
  KOTLIN_RELATED_ROADMAPS,
  KOTLIN_CONTINUE_LEARNING,
} from "./kotlinRoadmapData";

export type KotlinRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const KotlinRoadmapPage: React.FC<KotlinRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Kotlin Roadmap"}
    sections={KOTLIN_SECTIONS}
    markers={KOTLIN_MARKERS}
    relatedRoadmaps={KOTLIN_RELATED_ROADMAPS}
    continueLearning={KOTLIN_CONTINUE_LEARNING}
  />
);

export default KotlinRoadmapPage;
