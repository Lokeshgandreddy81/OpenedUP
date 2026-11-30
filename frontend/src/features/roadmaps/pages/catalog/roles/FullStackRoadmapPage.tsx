import React from "react";
import {
  FULLSTACK_CONTINUE_LEARNING,
  FULLSTACK_MARKERS,
  FULLSTACK_RELATED_ROADMAPS,
  FULLSTACK_SECTIONS,
} from "./fullStackRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

export type FullStackRoadmapPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "onSelectRoadmap" | "backLabel"
>;

export const FullStackRoadmapPage: React.FC<FullStackRoadmapPageProps> = (props) => (
  <RoleRoadmapPage
    title="Full Stack Developer"
    sections={FULLSTACK_SECTIONS}
    markers={FULLSTACK_MARKERS}
    relatedRoadmaps={FULLSTACK_RELATED_ROADMAPS}
    continueLearning={FULLSTACK_CONTINUE_LEARNING}
    {...props}
  />
);

export default FullStackRoadmapPage;
