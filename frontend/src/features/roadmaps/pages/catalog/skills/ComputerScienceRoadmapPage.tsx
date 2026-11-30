import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  COMPUTER_SCIENCE_SECTIONS,
  COMPUTER_SCIENCE_MARKERS,
  COMPUTER_SCIENCE_RELATED_ROADMAPS,
  COMPUTER_SCIENCE_CONTINUE_LEARNING,
} from "./computerScienceRoadmapData";

export type ComputerScienceRoadmapPageProps = Pick<
  SkillRoadmapPageProps,
  "onBack" | "onSelectRoadmap"
>;
export const ComputerScienceRoadmapPage: React.FC<ComputerScienceRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Computer Science Roadmap"}
    sections={COMPUTER_SCIENCE_SECTIONS}
    markers={COMPUTER_SCIENCE_MARKERS}
    relatedRoadmaps={COMPUTER_SCIENCE_RELATED_ROADMAPS}
    continueLearning={COMPUTER_SCIENCE_CONTINUE_LEARNING}
  />
);

export default ComputerScienceRoadmapPage;
