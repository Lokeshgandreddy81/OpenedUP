import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  SOFTWARE_ARCHITECT_CONTINUE_LEARNING,
  SOFTWARE_ARCHITECT_MARKERS,
  SOFTWARE_ARCHITECT_RELATED_ROADMAPS,
  SOFTWARE_ARCHITECT_SECTIONS,
} from "./softwareArchitectRoadmapData";

export type SoftwareArchitectPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const SoftwareArchitectPage: React.FC<SoftwareArchitectPageProps> = (props) => (
  <RoleRoadmapPage
    title="Software Architect Roadmap"
    sections={SOFTWARE_ARCHITECT_SECTIONS}
    markers={SOFTWARE_ARCHITECT_MARKERS}
    relatedRoadmaps={SOFTWARE_ARCHITECT_RELATED_ROADMAPS}
    continueLearning={SOFTWARE_ARCHITECT_CONTINUE_LEARNING}
    {...props}
  />
);

export default SoftwareArchitectPage;
