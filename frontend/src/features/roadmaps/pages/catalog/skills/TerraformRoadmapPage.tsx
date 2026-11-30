import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  TERRAFORM_SECTIONS,
  TERRAFORM_MARKERS,
  TERRAFORM_RELATED_ROADMAPS,
  TERRAFORM_CONTINUE_LEARNING,
} from "./terraformRoadmapData";

export type TerraformRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const TerraformRoadmapPage: React.FC<TerraformRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Terraform Roadmap"}
    sections={TERRAFORM_SECTIONS}
    markers={TERRAFORM_MARKERS}
    relatedRoadmaps={TERRAFORM_RELATED_ROADMAPS}
    continueLearning={TERRAFORM_CONTINUE_LEARNING}
  />
);

export default TerraformRoadmapPage;
