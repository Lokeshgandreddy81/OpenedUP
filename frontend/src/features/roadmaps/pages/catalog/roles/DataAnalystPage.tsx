import React from "react";
import {
  DATA_ANALYST_CONTINUE_LEARNING,
  DATA_ANALYST_MARKERS,
  DATA_ANALYST_RELATED_ROADMAPS,
  DATA_ANALYST_SECTIONS,
} from "./dataAnalystRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type DataAnalystPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const DataAnalystPage: React.FC<DataAnalystPageProps> = (props) => (
  <RoleRoadmapPage
    title="Data Analyst"
    sections={DATA_ANALYST_SECTIONS}
    markers={DATA_ANALYST_MARKERS}
    relatedRoadmaps={DATA_ANALYST_RELATED_ROADMAPS}
    continueLearning={DATA_ANALYST_CONTINUE_LEARNING}
    {...props}
  />
);

export default DataAnalystPage;
