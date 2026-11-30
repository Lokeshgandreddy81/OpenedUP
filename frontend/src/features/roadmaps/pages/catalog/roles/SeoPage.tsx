import React from "react";
import {
  SEO_CONTINUE_LEARNING,
  SEO_MARKERS,
  SEO_RELATED_ROADMAPS,
  SEO_SECTIONS,
} from "./seoRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type SeoPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const SeoPage: React.FC<SeoPageProps> = (props) => (
  <RoleRoadmapPage
    title="SEO"
    sections={SEO_SECTIONS}
    markers={SEO_MARKERS}
    relatedRoadmaps={SEO_RELATED_ROADMAPS}
    continueLearning={SEO_CONTINUE_LEARNING}
    {...props}
  />
);

export default SeoPage;
