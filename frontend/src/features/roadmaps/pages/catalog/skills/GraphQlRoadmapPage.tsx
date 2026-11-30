import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  GRAPHQL_SECTIONS,
  GRAPHQL_MARKERS,
  GRAPHQL_RELATED_ROADMAPS,
  GRAPHQL_CONTINUE_LEARNING,
} from "./graphQlRoadmapData";

export type GraphQlRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const GraphQlRoadmapPage: React.FC<GraphQlRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"GraphQL Roadmap"}
    sections={GRAPHQL_SECTIONS}
    markers={GRAPHQL_MARKERS}
    relatedRoadmaps={GRAPHQL_RELATED_ROADMAPS}
    continueLearning={GRAPHQL_CONTINUE_LEARNING}
  />
);

export default GraphQlRoadmapPage;
