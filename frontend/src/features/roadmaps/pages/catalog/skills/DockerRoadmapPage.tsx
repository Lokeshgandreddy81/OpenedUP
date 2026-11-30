import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  DOCKER_SECTIONS,
  DOCKER_MARKERS,
  DOCKER_RELATED_ROADMAPS,
  DOCKER_CONTINUE_LEARNING,
} from "./dockerRoadmapData";

export type DockerRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const DockerRoadmapPage: React.FC<DockerRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Docker Roadmap"}
    sections={DOCKER_SECTIONS}
    markers={DOCKER_MARKERS}
    relatedRoadmaps={DOCKER_RELATED_ROADMAPS}
    continueLearning={DOCKER_CONTINUE_LEARNING}
  />
);

export default DockerRoadmapPage;
