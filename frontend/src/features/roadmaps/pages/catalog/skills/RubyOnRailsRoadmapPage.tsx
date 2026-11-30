import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  RUBY_ON_RAILS_SECTIONS,
  RUBY_ON_RAILS_MARKERS,
  RUBY_ON_RAILS_RELATED_ROADMAPS,
  RUBY_ON_RAILS_CONTINUE_LEARNING,
} from "./rubyOnRailsRoadmapData";

export type RubyOnRailsRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const RubyOnRailsRoadmapPage: React.FC<RubyOnRailsRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"Ruby on Rails Roadmap"}
    sections={RUBY_ON_RAILS_SECTIONS}
    markers={RUBY_ON_RAILS_MARKERS}
    relatedRoadmaps={RUBY_ON_RAILS_RELATED_ROADMAPS}
    continueLearning={RUBY_ON_RAILS_CONTINUE_LEARNING}
  />
);

export default RubyOnRailsRoadmapPage;
