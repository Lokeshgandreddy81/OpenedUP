import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  JAVA_SECTIONS,
  JAVA_MARKERS,
  JAVA_RELATED_ROADMAPS,
  JAVA_CONTINUE_LEARNING,
} from "./javaRoadmapData";

export type JavaRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const JavaRoadmapPage: React.FC<JavaRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Java Roadmap"}
    sections={JAVA_SECTIONS}
    markers={JAVA_MARKERS}
    relatedRoadmaps={JAVA_RELATED_ROADMAPS}
    continueLearning={JAVA_CONTINUE_LEARNING}
  />
);

export default JavaRoadmapPage;
