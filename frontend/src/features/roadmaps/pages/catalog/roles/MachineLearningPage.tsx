import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  MACHINE_LEARNING_CONTINUE_LEARNING,
  MACHINE_LEARNING_MARKERS,
  MACHINE_LEARNING_RELATED_ROADMAPS,
  MACHINE_LEARNING_SECTIONS,
} from "./machineLearningRoadmapData";

export type MachineLearningPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const MachineLearningPage: React.FC<MachineLearningPageProps> = (props) => (
  <RoleRoadmapPage
    title="Machine Learning Roadmap"
    sections={MACHINE_LEARNING_SECTIONS}
    markers={MACHINE_LEARNING_MARKERS}
    relatedRoadmaps={MACHINE_LEARNING_RELATED_ROADMAPS}
    continueLearning={MACHINE_LEARNING_CONTINUE_LEARNING}
    {...props}
  />
);

export default MachineLearningPage;
