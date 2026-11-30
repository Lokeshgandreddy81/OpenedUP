import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  ANGULAR_SECTIONS,
  ANGULAR_MARKERS,
  ANGULAR_RELATED_ROADMAPS,
  ANGULAR_CONTINUE_LEARNING,
} from "./angularRoadmapData";

export type AngularRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const AngularRoadmapPage: React.FC<AngularRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Angular Roadmap"}
    sections={ANGULAR_SECTIONS}
    markers={ANGULAR_MARKERS}
    relatedRoadmaps={ANGULAR_RELATED_ROADMAPS}
    continueLearning={ANGULAR_CONTINUE_LEARNING}
  />
);

export default AngularRoadmapPage;
