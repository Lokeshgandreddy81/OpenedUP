import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  GO_SECTIONS,
  GO_MARKERS,
  GO_RELATED_ROADMAPS,
  GO_CONTINUE_LEARNING,
} from "./goRoadmapData";

export type GoRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const GoRoadmapPage: React.FC<GoRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Go Roadmap"}
    sections={GO_SECTIONS}
    markers={GO_MARKERS}
    relatedRoadmaps={GO_RELATED_ROADMAPS}
    continueLearning={GO_CONTINUE_LEARNING}
  />
);

export default GoRoadmapPage;
