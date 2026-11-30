import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  FLUTTER_SECTIONS,
  FLUTTER_MARKERS,
  FLUTTER_RELATED_ROADMAPS,
  FLUTTER_CONTINUE_LEARNING,
} from "./flutterRoadmapData";

export type FlutterRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const FlutterRoadmapPage: React.FC<FlutterRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Flutter Roadmap"}
    sections={FLUTTER_SECTIONS}
    markers={FLUTTER_MARKERS}
    relatedRoadmaps={FLUTTER_RELATED_ROADMAPS}
    continueLearning={FLUTTER_CONTINUE_LEARNING}
  />
);

export default FlutterRoadmapPage;
