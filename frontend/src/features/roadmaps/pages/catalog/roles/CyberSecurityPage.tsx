import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  CYBER_SECURITY_CONTINUE_LEARNING,
  CYBER_SECURITY_MARKERS,
  CYBER_SECURITY_RELATED_ROADMAPS,
  CYBER_SECURITY_SECTIONS,
} from "./cyberSecurityRoadmapData";

export type CyberSecurityPageProps = Pick<
  RoleRoadmapPageProps,
  "onBack" | "backLabel" | "onSelectRoadmap"
>;

export const CyberSecurityPage: React.FC<CyberSecurityPageProps> = (props) => (
  <RoleRoadmapPage
    title="Cyber Security Expert Roadmap"
    sections={CYBER_SECURITY_SECTIONS}
    markers={CYBER_SECURITY_MARKERS}
    relatedRoadmaps={CYBER_SECURITY_RELATED_ROADMAPS}
    continueLearning={CYBER_SECURITY_CONTINUE_LEARNING}
    {...props}
  />
);

export default CyberSecurityPage;
