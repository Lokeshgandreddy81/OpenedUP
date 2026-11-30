import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  REDIS_SECTIONS,
  REDIS_MARKERS,
  REDIS_RELATED_ROADMAPS,
  REDIS_CONTINUE_LEARNING,
} from "./redisRoadmapData";

export type RedisRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const RedisRoadmapPage: React.FC<RedisRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Redis Roadmap"}
    sections={REDIS_SECTIONS}
    markers={REDIS_MARKERS}
    relatedRoadmaps={REDIS_RELATED_ROADMAPS}
    continueLearning={REDIS_CONTINUE_LEARNING}
  />
);

export default RedisRoadmapPage;
