import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  LARAVEL_SECTIONS,
  LARAVEL_MARKERS,
  LARAVEL_RELATED_ROADMAPS,
  LARAVEL_CONTINUE_LEARNING,
} from "./laravelRoadmapData";

export type LaravelRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const LaravelRoadmapPage: React.FC<LaravelRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Laravel Roadmap"}
    sections={LARAVEL_SECTIONS}
    markers={LARAVEL_MARKERS}
    relatedRoadmaps={LARAVEL_RELATED_ROADMAPS}
    continueLearning={LARAVEL_CONTINUE_LEARNING}
  />
);

export default LaravelRoadmapPage;
