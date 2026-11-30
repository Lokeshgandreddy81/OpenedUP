import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  SWIFT_SECTIONS,
  SWIFT_MARKERS,
  SWIFT_RELATED_ROADMAPS,
  SWIFT_CONTINUE_LEARNING,
} from "./swiftRoadmapData";

export type SwiftRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const SwiftRoadmapPage: React.FC<SwiftRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Swift & SwiftUI Roadmap"}
    sections={SWIFT_SECTIONS}
    markers={SWIFT_MARKERS}
    relatedRoadmaps={SWIFT_RELATED_ROADMAPS}
    continueLearning={SWIFT_CONTINUE_LEARNING}
  />
);

export default SwiftRoadmapPage;
