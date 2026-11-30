import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SPRING_BOOT_SECTIONS,
  SPRING_BOOT_MARKERS,
  SPRING_BOOT_RELATED_ROADMAPS,
  SPRING_BOOT_CONTINUE_LEARNING,
} from "./springBootRoadmapData";

export type SpringBootRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const SpringBootRoadmapPage: React.FC<SpringBootRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Spring Boot Roadmap"}
    sections={SPRING_BOOT_SECTIONS}
    markers={SPRING_BOOT_MARKERS}
    relatedRoadmaps={SPRING_BOOT_RELATED_ROADMAPS}
    continueLearning={SPRING_BOOT_CONTINUE_LEARNING}
  />
);

export default SpringBootRoadmapPage;
