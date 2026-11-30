import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  NODEJS_SECTIONS,
  NODEJS_MARKERS,
  NODEJS_RELATED_ROADMAPS,
  NODEJS_CONTINUE_LEARNING,
} from "./nodejsRoadmapData";

export type NodeJsRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const NodeJsRoadmapPage: React.FC<NodeJsRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Node.js Roadmap"}
    sections={NODEJS_SECTIONS}
    markers={NODEJS_MARKERS}
    relatedRoadmaps={NODEJS_RELATED_ROADMAPS}
    continueLearning={NODEJS_CONTINUE_LEARNING}
  />
);

export default NodeJsRoadmapPage;
