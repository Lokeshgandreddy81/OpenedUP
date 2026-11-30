import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  TECHNICAL_WRITER_CONTINUE_LEARNING,
  TECHNICAL_WRITER_MARKERS,
  TECHNICAL_WRITER_RELATED_ROADMAPS,
  TECHNICAL_WRITER_SECTIONS,
} from "./technicalWriterRoadmapData";

export type TechnicalWriterPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const TechnicalWriterPage: React.FC<TechnicalWriterPageProps> = (props) => (
  <RoleRoadmapPage
    title="Technical Writer Expert Roadmap"
    sections={TECHNICAL_WRITER_SECTIONS}
    markers={TECHNICAL_WRITER_MARKERS}
    relatedRoadmaps={TECHNICAL_WRITER_RELATED_ROADMAPS}
    continueLearning={TECHNICAL_WRITER_CONTINUE_LEARNING}
    {...props}
  />
);

export default TechnicalWriterPage;
