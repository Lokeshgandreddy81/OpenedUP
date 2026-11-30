import React from "react";
import {
  INFERENCE_ENGINEERING_CONTINUE_LEARNING,
  INFERENCE_ENGINEERING_MARKERS,
  INFERENCE_ENGINEERING_RELATED_ROADMAPS,
  INFERENCE_ENGINEERING_SECTIONS,
} from "./inferenceEngineeringRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type InferenceEngineeringPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const InferenceEngineeringPage: React.FC<InferenceEngineeringPageProps> = (props) => (
  <RoleRoadmapPage
    title="Inference Engineering Roadmap"
    sections={INFERENCE_ENGINEERING_SECTIONS}
    markers={INFERENCE_ENGINEERING_MARKERS}
    relatedRoadmaps={INFERENCE_ENGINEERING_RELATED_ROADMAPS}
    continueLearning={INFERENCE_ENGINEERING_CONTINUE_LEARNING}
    {...props}
  />
);

export default InferenceEngineeringPage;
