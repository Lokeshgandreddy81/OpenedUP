import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  MONGODB_SECTIONS,
  MONGODB_MARKERS,
  MONGODB_RELATED_ROADMAPS,
  MONGODB_CONTINUE_LEARNING,
} from "./mongodbRoadmapData";

export type MongoDbRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const MongoDbRoadmapPage: React.FC<MongoDbRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"MongoDB Roadmap"}
    sections={MONGODB_SECTIONS}
    markers={MONGODB_MARKERS}
    relatedRoadmaps={MONGODB_RELATED_ROADMAPS}
    continueLearning={MONGODB_CONTINUE_LEARNING}
  />
);

export default MongoDbRoadmapPage;
