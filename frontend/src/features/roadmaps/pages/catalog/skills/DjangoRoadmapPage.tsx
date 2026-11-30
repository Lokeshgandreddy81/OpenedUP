import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  DJANGO_SECTIONS,
  DJANGO_MARKERS,
  DJANGO_RELATED_ROADMAPS,
  DJANGO_CONTINUE_LEARNING,
} from "./djangoRoadmapData";

export type DjangoRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const DjangoRoadmapPage: React.FC<DjangoRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Django Roadmap"}
    sections={DJANGO_SECTIONS}
    markers={DJANGO_MARKERS}
    relatedRoadmaps={DJANGO_RELATED_ROADMAPS}
    continueLearning={DJANGO_CONTINUE_LEARNING}
  />
);

export default DjangoRoadmapPage;
