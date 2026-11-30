import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  KUBERNETES_SECTIONS,
  KUBERNETES_MARKERS,
  KUBERNETES_RELATED_ROADMAPS,
  KUBERNETES_CONTINUE_LEARNING,
} from "./kubernetesRoadmapData";

export type KubernetesRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const KubernetesRoadmapPage: React.FC<KubernetesRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Kubernetes Roadmap"}
    sections={KUBERNETES_SECTIONS}
    markers={KUBERNETES_MARKERS}
    relatedRoadmaps={KUBERNETES_RELATED_ROADMAPS}
    continueLearning={KUBERNETES_CONTINUE_LEARNING}
  />
);

export default KubernetesRoadmapPage;
