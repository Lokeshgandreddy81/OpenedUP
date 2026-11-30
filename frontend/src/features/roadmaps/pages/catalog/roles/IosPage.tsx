import React from "react";
import RoleRoadmapPage, { type RoleRoadmapPageProps } from "./RoleRoadmapPage";
import {
  IOS_CONTINUE_LEARNING,
  IOS_MARKERS,
  IOS_RELATED_ROADMAPS,
  IOS_SECTIONS,
} from "./iosRoadmapData";

export type IosPageProps = Pick<RoleRoadmapPageProps, "onBack" | "backLabel" | "onSelectRoadmap">;

export const IosPage: React.FC<IosPageProps> = (props) => (
  <RoleRoadmapPage
    title="iOS Developer Roadmap"
    sections={IOS_SECTIONS}
    markers={IOS_MARKERS}
    relatedRoadmaps={IOS_RELATED_ROADMAPS}
    continueLearning={IOS_CONTINUE_LEARNING}
    {...props}
  />
);

export default IosPage;
