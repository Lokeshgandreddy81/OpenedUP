import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  POSTGRESQL_CONTINUE_LEARNING,
  POSTGRESQL_MARKERS,
  POSTGRESQL_RELATED_ROADMAPS,
  POSTGRESQL_SECTIONS,
} from "./postgreSqlRoadmapData";

export type PostgreSqlPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const PostgreSqlPage: React.FC<PostgreSqlPageProps> = (props) => (
  <RoleRoadmapPage
    title="PostgreSQL DBA Roadmap"
    sections={POSTGRESQL_SECTIONS}
    markers={POSTGRESQL_MARKERS}
    relatedRoadmaps={POSTGRESQL_RELATED_ROADMAPS}
    continueLearning={POSTGRESQL_CONTINUE_LEARNING}
    {...props}
  />
);

export default PostgreSqlPage;
