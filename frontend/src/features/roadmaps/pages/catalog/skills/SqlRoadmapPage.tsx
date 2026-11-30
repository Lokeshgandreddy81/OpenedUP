import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SQL_SECTIONS,
  SQL_MARKERS,
  SQL_RELATED_ROADMAPS,
  SQL_CONTINUE_LEARNING,
} from "./sqlRoadmapData";

export type SqlRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const SqlRoadmapPage: React.FC<SqlRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"SQL Roadmap"}
    sections={SQL_SECTIONS}
    markers={SQL_MARKERS}
    relatedRoadmaps={SQL_RELATED_ROADMAPS}
    continueLearning={SQL_CONTINUE_LEARNING}
  />
);

export default SqlRoadmapPage;
