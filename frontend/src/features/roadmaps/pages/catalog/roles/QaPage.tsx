import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  QA_CONTINUE_LEARNING,
  QA_MARKERS,
  QA_RELATED_ROADMAPS,
  QA_SECTIONS,
} from "./qaRoadmapData";

export type QaPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const QaPage: React.FC<QaPageProps> = (props) => (
  <RoleRoadmapPage
    title="QA Engineer Roadmap"
    sections={QA_SECTIONS}
    markers={QA_MARKERS}
    relatedRoadmaps={QA_RELATED_ROADMAPS}
    continueLearning={QA_CONTINUE_LEARNING}
    {...props}
  />
);

export default QaPage;
