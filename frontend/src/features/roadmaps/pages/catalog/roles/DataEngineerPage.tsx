import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  DATA_ENGINEER_CONTINUE_LEARNING,
  DATA_ENGINEER_MARKERS,
  DATA_ENGINEER_RELATED_ROADMAPS,
  DATA_ENGINEER_SECTIONS,
} from "./dataEngineerRoadmapData";

export type DataEngineerPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const DataEngineerPage: React.FC<DataEngineerPageProps> = (props) => (
  <RoleRoadmapPage
    title="Data Engineer"
    sections={DATA_ENGINEER_SECTIONS}
    markers={DATA_ENGINEER_MARKERS}
    relatedRoadmaps={DATA_ENGINEER_RELATED_ROADMAPS}
    continueLearning={DATA_ENGINEER_CONTINUE_LEARNING}
    {...props}
  />
);

export default DataEngineerPage;
