import React from "react";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import { UX_DESIGN_MARKERS, UX_DESIGN_SECTIONS } from "./uxDesignRoadmapAdapter";
import { UX_DESIGN_CONTINUE_LEARNING, UX_DESIGN_RELATED_ROADMAPS } from "./uxDesignRoadmapData";

export type UxDesignPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "onSelectRoadmap" | "backLabel"
>;

export const UxDesignPage: React.FC<UxDesignPageProps> = (props) => (
  <RoleRoadmapPage
    title="UX Design Roadmap"
    sections={UX_DESIGN_SECTIONS}
    markers={UX_DESIGN_MARKERS}
    relatedRoadmaps={UX_DESIGN_RELATED_ROADMAPS}
    continueLearning={UX_DESIGN_CONTINUE_LEARNING}
    {...props}
  />
);

export default UxDesignPage;
