import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  RUBY_SECTIONS,
  RUBY_MARKERS,
  RUBY_RELATED_ROADMAPS,
  RUBY_CONTINUE_LEARNING,
} from "./rubyRoadmapData";

export type RubyRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const RubyRoadmapPage: React.FC<RubyRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Ruby Roadmap"}
    sections={RUBY_SECTIONS}
    markers={RUBY_MARKERS}
    relatedRoadmaps={RUBY_RELATED_ROADMAPS}
    continueLearning={RUBY_CONTINUE_LEARNING}
  />
);

export default RubyRoadmapPage;
