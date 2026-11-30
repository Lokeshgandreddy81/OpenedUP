import React from "react";
import {
  AI_AND_DATA_SCIENTIST_CONTINUE_LEARNING,
  AI_AND_DATA_SCIENTIST_MARKERS,
  AI_AND_DATA_SCIENTIST_RELATED_ROADMAPS,
  AI_AND_DATA_SCIENTIST_SECTIONS,
} from "./aiAndDataScientistRoadmapData";
import { RoleRoadmapPage, type RoleRoadmapPageProps } from "./RoleRoadmapPage";

type AiAndDataScientistPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const AiAndDataScientistPage: React.FC<AiAndDataScientistPageProps> = (props) => (
  <RoleRoadmapPage
    title="AI and Data Scientist"
    sections={AI_AND_DATA_SCIENTIST_SECTIONS}
    markers={AI_AND_DATA_SCIENTIST_MARKERS}
    relatedRoadmaps={AI_AND_DATA_SCIENTIST_RELATED_ROADMAPS}
    continueLearning={AI_AND_DATA_SCIENTIST_CONTINUE_LEARNING}
    {...props}
  />
);

export default AiAndDataScientistPage;
