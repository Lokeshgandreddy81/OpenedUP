import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  RUST_SECTIONS,
  RUST_MARKERS,
  RUST_RELATED_ROADMAPS,
  RUST_CONTINUE_LEARNING,
} from "./rustRoadmapData";

export type RustRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const RustRoadmapPage: React.FC<RustRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Rust Roadmap"}
    sections={RUST_SECTIONS}
    markers={RUST_MARKERS}
    relatedRoadmaps={RUST_RELATED_ROADMAPS}
    continueLearning={RUST_CONTINUE_LEARNING}
  />
);

export default RustRoadmapPage;
