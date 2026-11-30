import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SCALA_SECTIONS,
  SCALA_MARKERS,
  SCALA_RELATED_ROADMAPS,
  SCALA_CONTINUE_LEARNING,
} from "./scalaRoadmapData";

export type ScalaRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const ScalaRoadmapPage: React.FC<ScalaRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Scala Roadmap"}
    sections={SCALA_SECTIONS}
    markers={SCALA_MARKERS}
    relatedRoadmaps={SCALA_RELATED_ROADMAPS}
    continueLearning={SCALA_CONTINUE_LEARNING}
  />
);

export default ScalaRoadmapPage;
