import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  ELASTICSEARCH_SECTIONS,
  ELASTICSEARCH_MARKERS,
  ELASTICSEARCH_RELATED_ROADMAPS,
  ELASTICSEARCH_CONTINUE_LEARNING,
} from "./elasticsearchRoadmapData";

export type ElasticsearchRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const ElasticsearchRoadmapPage: React.FC<ElasticsearchRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Elasticsearch Roadmap"}
    sections={ELASTICSEARCH_SECTIONS}
    markers={ELASTICSEARCH_MARKERS}
    relatedRoadmaps={ELASTICSEARCH_RELATED_ROADMAPS}
    continueLearning={ELASTICSEARCH_CONTINUE_LEARNING}
  />
);

export default ElasticsearchRoadmapPage;
