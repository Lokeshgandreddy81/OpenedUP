import React from "react";
import { SkillRoadmapPage, type SkillRoadmapPageProps } from "./AiAgentsRoadmapPage";
import {
  CPP_SECTIONS,
  CPP_MARKERS,
  CPP_RELATED_ROADMAPS,
  CPP_CONTINUE_LEARNING,
} from "./cppRoadmapData";

export type CppRoadmapPageProps = Pick<SkillRoadmapPageProps, "onBack" | "onSelectRoadmap">;
export const CppRoadmapPage: React.FC<CppRoadmapPageProps> = (props) => (
  <SkillRoadmapPage
    {...props}
    title={"C++ Developer Roadmap"}
    sections={CPP_SECTIONS}
    markers={CPP_MARKERS}
    relatedRoadmaps={CPP_RELATED_ROADMAPS}
    continueLearning={CPP_CONTINUE_LEARNING}
  />
);

export default CppRoadmapPage;
