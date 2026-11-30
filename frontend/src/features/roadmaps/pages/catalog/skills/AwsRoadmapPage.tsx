import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  AWS_SECTIONS,
  AWS_MARKERS,
  AWS_RELATED_ROADMAPS,
  AWS_CONTINUE_LEARNING,
} from "./awsRoadmapData";

export type AwsRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const AwsRoadmapPage: React.FC<AwsRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"AWS Roadmap"}
    sections={AWS_SECTIONS}
    markers={AWS_MARKERS}
    relatedRoadmaps={AWS_RELATED_ROADMAPS}
    continueLearning={AWS_CONTINUE_LEARNING}
  />
);

export default AwsRoadmapPage;
